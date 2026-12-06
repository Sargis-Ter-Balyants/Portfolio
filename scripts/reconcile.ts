import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import mongoose from "mongoose";
import { readExport } from "./migration";
import {
  reconcile,
  type ReconciliationTarget,
  type RawRecord,
} from "./reconciliation";
import { Category, Media, Project, Technology } from "../lib/models";
import { getMedia } from "../lib/media";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const args = process.argv.slice(2);
const withLegacy = args.includes("--with-legacy-db");
const withDestination = args.includes("--with-destination");
const verifyStorage = args.includes("--check-storage");
const output = args
  .find((arg) => arg.startsWith("--output="))
  ?.slice("--output=".length);
const sourceProjection = {
  name: 1,
  creationTime: 1,
  technologies: 1,
  category: 1,
  link: 1,
  active: 1,
  previewImage: 1,
};

async function readOnly<T>(
  uri: string | undefined,
  fn: (connection: mongoose.Connection) => Promise<T>,
) {
  if (!uri) throw new Error("Read-only connection is required");
  const connection = await mongoose
    .createConnection(uri, {
      serverSelectionTimeoutMS: 3500,
      autoIndex: false,
      autoCreate: false,
    })
    .asPromise();
  try {
    return await fn(connection);
  } finally {
    await connection.close();
  }
}

type ProjectRow = {
  _id: unknown;
  legacyId?: string;
  slug: string;
  title: { en?: string };
  duration?: string;
  category?: string;
  technologies?: string[];
  links?: { url: string }[];
  cover?: string;
  gallery?: string[];
};

async function destination(
  connection: mongoose.Connection,
): Promise<ReconciliationTarget[]> {
  const [records, categories, technologies, media] = await Promise.all([
    connection
      .collection<ProjectRow>(Project.collection.name)
      .find(
        {},
        {
          projection: {
            legacyId: 1,
            slug: 1,
            title: 1,
            duration: 1,
            category: 1,
            technologies: 1,
            links: 1,
            cover: 1,
            gallery: 1,
          },
        },
      )
      .toArray(),
    connection
      .collection(Category.collection.name)
      .find({}, { projection: { slug: 1 } })
      .toArray(),
    connection
      .collection(Technology.collection.name)
      .find({}, { projection: { slug: 1 } })
      .toArray(),
    connection
      .collection(Media.collection.name)
      .find({}, { projection: { mime: 1, retired: 1, key: 1, bytes: 1 } })
      .toArray(),
  ]);
  const category = new Map(
    categories.map((document) => [String(document._id), String(document.slug)]),
  );
  const technology = new Map(
    technologies.map((document) => [
      String(document._id),
      String(document.slug),
    ]),
  );
  const assets = new Map(
    media.map((document) => [String(document._id), document]),
  );
  const failures = new Map<string, string>();
  for (const id of new Set(
    records
      .flatMap((record) => [record.cover, ...(record.gallery ?? [])])
      .filter((id): id is string => Boolean(id)),
  )) {
    const asset = assets.get(id);
    if (!asset || asset.retired || asset.mime !== "image/webp")
      failures.set(id, id + ":missing-or-invalid-record");
    else if (verifyStorage) {
      try {
        const data = await getMedia(asset.key);
        if (
          data.length !== asset.bytes ||
          data.toString("ascii", 8, 12) !== "WEBP"
        )
          failures.set(id, id + ":invalid-object");
      } catch {
        failures.set(id, id + ":object-unavailable");
      }
    }
  }
  return records.map((record) => ({
    projectId: String(record._id),
    legacyId: record.legacyId,
    slug: record.slug,
    title: record.title?.en ?? "",
    duration: record.duration ?? "",
    category: category.get(record.category ?? "") ?? "",
    technologies: (record.technologies ?? []).flatMap(
      (id) => technology.get(id) ?? [],
    ),
    links: (record.links ?? []).map(({ url }) => url),
    mediaIssues: [record.cover, ...(record.gallery ?? [])].flatMap((id) =>
      id ? (failures.get(id) ?? []) : [],
    ),
  }));
}

try {
  if (
    args.some(
      (arg) =>
        !["--with-legacy-db", "--with-destination", "--check-storage"].includes(
          arg,
        ) && !arg.startsWith("--output="),
    ) ||
    (verifyStorage && !withDestination)
  )
    throw new Error("Invalid flags");
  const [source, legacy, target] = await Promise.all([
    readExport(),
    withLegacy
      ? readOnly(process.env.LEGACY_MONGODB_URI, (db) =>
          db
            .collection<RawRecord>("projects")
            .find({}, { projection: sourceProjection })
            .toArray(),
        )
      : undefined,
    withDestination
      ? readOnly(process.env.RECONCILIATION_MONGODB_URI, destination)
      : undefined,
  ]);
  const report =
    JSON.stringify(
      {
        ...(await reconcile(source, legacy, target)),
        storageObjectsChecked: verifyStorage,
      },
      null,
      2,
    ) + "\n";
  if (output) await writeFile(output, report, { flag: "wx" });
  else process.stdout.write(report);
} catch {
  console.error(
    "Reconciliation failed. Check the flags, explicit read-only connections, and the new report filename.",
  );
  process.exitCode = 1;
}

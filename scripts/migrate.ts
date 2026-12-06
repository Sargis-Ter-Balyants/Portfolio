import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import { z } from "zod";
import { idType } from "../lib/content";
import { Project } from "../lib/models";
import { assertWriteTarget } from "./database-target";
import { migrate, readExport } from "./migration";
import { reconcile } from "./reconciliation";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const args = process.argv.slice(2);
const apply = args.includes("--apply");
const allowRemote = args.includes("--allow-remote-write");
const reviewedFile = args
  .find((arg) => arg.startsWith("--reviewed="))
  ?.slice("--reviewed=".length);
try {
  if (
    args.some(
      (arg) =>
        ![
          "--apply",
          "--dry-run",
          "--with-legacy-db",
          "--allow-remote-write",
        ].includes(arg) && !arg.startsWith("--reviewed="),
    ) ||
    (apply && args.includes("--dry-run")) ||
    (allowRemote && !apply) ||
    (reviewedFile && (!apply || !args.includes("--with-legacy-db")))
  ) {
    throw new Error("Invalid arguments");
  }
  const rows = await readExport();
  const targetUri = apply
    ? assertWriteTarget(
        process.env.MONGODB_URI,
        process.env.MIGRATION_TARGET,
        allowRemote,
      )
    : undefined;
  let extras: Record<string, unknown>[] = [];
  if (args.includes("--with-legacy-db")) {
    const uri = process.env.LEGACY_MONGODB_URI;
    if (!uri) throw new Error("Configure a read-only legacy connection");
    const source = await mongoose
      .createConnection(uri, {
        serverSelectionTimeoutMS: 3500,
        autoIndex: false,
        autoCreate: false,
      })
      .asPromise();
    try {
      extras = await source.collection("projects").find().toArray();
    } finally {
      await source.close();
    }
  }
  if (targetUri) {
    const db = await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: 3500,
      autoCreate: false,
      autoIndex: false,
    });
    if (db.connection.name !== process.env.MIGRATION_TARGET)
      throw new Error("Destination name does not match MIGRATION_TARGET");
    if (args.includes("--with-legacy-db")) {
      if (!reviewedFile)
        throw new Error("A reviewed candidate manifest is required");
      const review = z
        .strictObject({
          sourceRevision: z.string().regex(/^[a-f0-9]{64}$/),
          approvedIds: z.array(idType).min(1).max(200),
        })
        .parse(JSON.parse(await readFile(reviewedFile, "utf8")));
      const existing = await Project.find()
        .select("legacyId slug links title duration")
        .lean();
      const report = await reconcile(
        rows,
        extras,
        existing.map((record) => ({
          projectId: String(record._id),
          legacyId: record.legacyId,
          slug: record.slug,
          links: record.links.map(({ url }) => url),
          title: record.title.en,
          duration: record.duration,
          category: "",
          technologies: [],
          mediaIssues: [],
        })),
      );
      if (
        report.sourceRevision !== review.sourceRevision ||
        review.approvedIds.some(
          (id) =>
            !report.candidateDraftIds.includes(id) &&
            !existing.some((record) => record.legacyId === id),
        )
      )
        throw new Error("Source or destination changed after review");
      const approved = new Set(review.approvedIds);
      extras = extras.filter((row) => approved.has(String(row._id)));
      if (extras.length < approved.size)
        throw new Error("Approved projects are missing");
    }
    await mongoose.disconnect();
  }
  const report = await migrate(rows, extras, apply);
  console.log(
    JSON.stringify({ mode: apply ? "apply" : "dry-run", ...report }, null, 2),
  );
  if (report.issues.length) process.exitCode = 1;
} catch (error) {
  console.error(
    JSON.stringify({
      event: "migration_failed",
      kind: error instanceof Error ? error.name : "Error",
      guidance:
        "Check the arguments, destination name, fresh credentials, and database availability.",
    }),
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

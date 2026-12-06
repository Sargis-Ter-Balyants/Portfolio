import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { connect } from "../lib/db";
import { Project, Technology } from "../lib/models";
import { migrate, readExport } from "../scripts/migration";

const root = process.argv[2] || "test-results/phase2/data";
await mkdir(root, { recursive: true });
const mongo = await MongoMemoryReplSet.create({
  replSet: { count: 1 },
  binary: { version: "7.0.31" },
});
const media = await mkdtemp(join(tmpdir(), "portfolio-audit-media-"));
const dbName = "portfolio_review_target";
const candidate = "200400000000000000000002";
const env = {
  ...process.env,
  PORTFOLIO_ENV: "local",
  VERCEL_ENV: "",
  VERCEL: "",
  MONGODB_URI: mongo.getUri(dbName),
  MIGRATION_TARGET: dbName,
  RECONCILIATION_MONGODB_URI: mongo.getUri(dbName),
  LEGACY_MONGODB_URI: mongo.getUri("portfolio_review_legacy"),
  MEDIA_DRIVER: "local",
  MEDIA_LOCAL_DIRECTORY: media,
};
Object.assign(process.env, env);

function execute(script: string, args: string[], filename: string) {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", script, ...args],
    { env, encoding: "utf8" },
  );
  if (result.status || typeof result.stdout !== "string")
    throw new Error("Fixture command failed: " + script);
  return writeFile(join(root, filename), result.stdout);
}

try {
  await connect();
  const source = await readExport();
  const seeded = await migrate(source, [], true);
  assert.equal(seeded.imported, 21);
  const legacy = await mongoose
    .createConnection(env.LEGACY_MONGODB_URI)
    .asPromise();
  try {
    await legacy.collection("projects").insertMany([
      {
        _id: new mongoose.Types.ObjectId("200400000000000000000001"),
        name: "Duplicate name",
        link: source[0].link,
      },
      {
        _id: new mongoose.Types.ObjectId(candidate),
        name: "Fixture only in legacy database",
        creationTime: "a week",
        link: "https://example.com/fixture",
      },
      {
        _id: new mongoose.Types.ObjectId("200400000000000000000003"),
        name: "Fixture with broken media",
        previewImage: "data:image/png;base64,AAAA",
      },
    ]);
  } finally {
    await legacy.close();
  }
  await Project.updateOne(
    { slug: "hi-find" },
    {
      $set: { "title.en": "Owner maintained fixture" },
      $push: { gallery: "200400000000000000000004" },
    },
  );
  const reconciledFile = "local-reconciliation.json";
  await execute(
    "scripts/reconcile.ts",
    ["--with-legacy-db", "--with-destination", "--check-storage"],
    reconciledFile,
  );
  const report = JSON.parse(await readFile(join(root, reconciledFile), "utf8"));
  assert.deepEqual(report.inputs, {
    static: 21,
    legacyDatabase: 3,
    destination: 21,
  });
  assert.deepEqual(report.candidateDraftIds, [candidate]);
  for (const issue of [
    "duplicate-or-conflicting-source",
    "destination-values-differ",
    "broken-destination-media",
    "invalid-source-media",
  ]) {
    assert(
      report.issues.some((item: { issue: string }) => item.issue === issue),
    );
  }
  assert.equal(await Project.countDocuments(), 21);
  const planFile = join(media, "reviewed.json");
  await writeFile(
    planFile,
    JSON.stringify({
      approvedIds: [candidate],
      sourceRevision: report.sourceRevision,
    }),
  );
  await execute(
    "scripts/migrate.ts",
    ["--apply", "--with-legacy-db", "--reviewed=" + planFile],
    "local-import.json",
  );
  assert.equal(await Project.countDocuments(), 22);
  assert.equal(
    (await Project.findOne({ legacyId: candidate }).lean())?.status,
    "draft",
  );
  await execute(
    "scripts/migrate.ts",
    ["--apply", "--with-legacy-db", "--reviewed=" + planFile],
    "local-rerun.json",
  );
  assert.equal(await Project.countDocuments(), 22);
  assert.equal(
    (await Project.findOne({ slug: "hi-find" }).lean())?.title.en,
    "Owner maintained fixture",
  );

  const explain = async (query: ReturnType<typeof Project.find>) => {
    const result = (await query.explain("executionStats")) as unknown as {
      queryPlanner: { winningPlan: unknown };
      executionStats: {
        nReturned: number;
        totalKeysExamined: number;
        totalDocsExamined: number;
        executionTimeMillis: number;
      };
    };
    const stages = new Set<string>();
    const indexes = new Set<string>();
    function visit(value: unknown) {
      if (typeof value !== "object" || value === null) return;
      if ("stage" in value && typeof value.stage === "string")
        stages.add(value.stage);
      if ("indexName" in value && typeof value.indexName === "string")
        indexes.add(value.indexName);
      Object.values(value).forEach(visit);
    }
    visit(result.queryPlanner.winningPlan);
    const {
      nReturned,
      totalKeysExamined,
      totalDocsExamined,
      executionTimeMillis,
    } = result.executionStats;
    return {
      stages: [...stages],
      indexes: [...indexes],
      nReturned,
      totalKeysExamined,
      totalDocsExamined,
      executionTimeMillis,
    };
  };
  const canvas = await Technology.findOne({ slug: "canvas" })
    .select("_id")
    .orFail()
    .lean();
  const queries = {
    featured: await explain(
      Project.find({ status: "published", featured: true })
        .sort({ order: 1, _id: 1 })
        .limit(4),
    ),
    catalog: await explain(
      Project.find({ status: "published" })
        .sort({ publishedAt: -1, _id: -1 })
        .limit(12),
    ),
    detail: await explain(
      Project.find({ status: "published", slug: "hi-find" }).limit(1),
    ),
    substringSearch: await explain(
      Project.find({
        status: "published",
        $or: [
          { "title.en": /canvas/iu },
          { "title.am": /canvas/iu },
          { "summary.en": /canvas/iu },
          { "summary.am": /canvas/iu },
          { "description.en": /canvas/iu },
          { "description.am": /canvas/iu },
          { technologies: { $in: [String(canvas._id)] } },
        ],
      })
        .sort({ publishedAt: -1, _id: -1 })
        .limit(12),
    ),
  };
  await writeFile(
    join(root, "query-plans.json"),
    JSON.stringify(queries, null, 2) + "\n",
  );
  console.log(
    "Verified reconciliation, approved draft import, idempotent rerun, and local query plans.",
  );
} finally {
  await mongoose.disconnect();
  await mongo.stop();
  await rm(media, { recursive: true, force: true });
}

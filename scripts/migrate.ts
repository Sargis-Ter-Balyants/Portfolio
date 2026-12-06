import { existsSync } from "node:fs";
import mongoose from "mongoose";
import { migrate, readExport } from "./migration";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const args = process.argv.slice(2);
const apply = args.includes("--apply");
try {
  if (
    args.some(
      (arg) => !["--apply", "--dry-run", "--with-legacy-db"].includes(arg),
    ) ||
    (apply && args.includes("--dry-run"))
  ) {
    throw new Error("Invalid arguments");
  }
  const rows = await readExport();
  let extras: Record<string, unknown>[] = [];
  if (args.includes("--with-legacy-db")) {
    const uri = process.env.LEGACY_MONGODB_URI;
    if (!uri) throw new Error("Configure a read-only legacy connection");
    const source = await mongoose
      .createConnection(uri, { serverSelectionTimeoutMS: 3500 })
      .asPromise();
    try {
      extras = await source.collection("projects").find().toArray();
    } finally {
      await source.close();
    }
  }
  if (apply && (!process.env.MONGODB_URI || !process.env.MIGRATION_TARGET))
    throw new Error("Set MONGODB_URI and MIGRATION_TARGET explicitly");
  if (apply) {
    const db = await mongoose.connect(process.env.MONGODB_URI!, {
      serverSelectionTimeoutMS: 3500,
    });
    if (db.connection.name !== process.env.MIGRATION_TARGET)
      throw new Error("Destination name does not match MIGRATION_TARGET");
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

import { existsSync } from "node:fs";
import mongoose from "mongoose";
import { assertWriteTarget } from "./database-target";
import { initIndexes } from "../lib/models";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
try {
  if (process.argv.slice(2).some((arg) => arg !== "--allow-remote-write"))
    throw new Error("Unknown argument");
  const uri = assertWriteTarget(
    process.env.MONGODB_URI,
    process.env.MIGRATION_TARGET,
    process.argv.includes("--allow-remote-write"),
  );
  await mongoose.connect(uri, {
    autoIndex: false,
    autoCreate: false,
    serverSelectionTimeoutMS: 3500,
  });
  if (mongoose.connection.name !== process.env.MIGRATION_TARGET)
    throw new Error("Wrong database name");
  await initIndexes();
  console.log("Portfolio collections and indexes verified.");
} catch {
  console.error(
    "Index setup failed. Check the database name, authorization, and connection settings.",
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

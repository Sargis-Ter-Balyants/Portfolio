import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { connect } from "../lib/db";
import { AdminSession, initIndexes } from "../lib/models";
import { migrate, readExport } from "../scripts/migration";
import { hashSession, testOwner, testSession } from "./e2e-fixtures";

const mongo = await MongoMemoryReplSet.create({
  replSet: { count: 1 },
  binary: { version: "7.0.31" },
});
const directory = await mkdtemp(join(tmpdir(), "portfolio-e2e-media-"));
const site = "http://localhost:3317";
process.env.MONGODB_URI = mongo.getUri("portfolio_browser_tests");
process.env.MEDIA_DRIVER = "local";
process.env.MEDIA_LOCAL_DIRECTORY = directory;
process.env.SITE_URL = site;
await connect();
await initIndexes();
const result = await migrate(await readExport(), [], true);
if (result.imported !== 21 || result.issues.length)
  throw new Error("Local browser fixture migration failed");
for (const key of [
  "desktop",
  "mobile",
  "desktop-retry",
  "mobile-retry",
  "expired",
]) {
  await AdminSession.create({
    _id: hashSession(testSession(key)),
    owner: testOwner,
    version: "e2e",
    expiresAt: new Date(Date.now() + (key === "expired" ? -60000 : 3600000)),
  });
}
await mongoose.disconnect();

const next = spawn(
  process.execPath,
  [
    resolve("node_modules/next/dist/bin/next"),
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3317",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      ADMIN_GITHUB_ID: testOwner,
      GITHUB_ID: "fixture",
      GITHUB_SECRET: "fixture",
      ADMIN_SESSION_VERSION: "e2e",
      NEXT_TELEMETRY_DISABLED: "1",
      TRUSTED_CLIENT_IP_HEADER: "",
      SMTP_HOST: "",
      CONTACT_RECIPIENT: "",
      VERCEL: "",
    },
  },
);
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  next.kill();
  await mongo.stop();
  await rm(directory, { recursive: true, force: true });
}
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    void stop();
  });
next.on("exit", (code) => {
  if (code) process.exitCode = code;
  void stop();
});

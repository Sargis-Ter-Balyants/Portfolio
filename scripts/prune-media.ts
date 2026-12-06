import { existsSync } from "node:fs";
import mongoose from "mongoose";
import { connect } from "../lib/db";
import { deleteMedia } from "../lib/media";
import { Media, MediaCleanup } from "../lib/models";
import { reportError } from "../lib/log";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
try {
  await connect();
  const cutoff = new Date(Date.now() - 86_400_000);
  const [retired, pending] = await Promise.all([
    Media.find({ retired: true, updatedAt: { $lt: cutoff } })
      .select("key")
      .lean(),
    MediaCleanup.find({ createdAt: { $lt: cutoff } })
      .select("key")
      .lean(),
  ]);
  let removed = 0;
  if (process.argv.includes("--apply")) {
    for (const asset of retired) {
      await deleteMedia(asset.key);
      await Media.deleteOne({ _id: asset._id, retired: true, key: asset.key });
      removed++;
    }
    for (const asset of pending) {
      if (await Media.exists({ key: asset.key, retired: false })) continue;
      await deleteMedia(asset.key);
      await MediaCleanup.deleteOne({ _id: asset._id, key: asset.key });
      removed++;
    }
  }
  console.log(
    JSON.stringify({ eligible: retired.length + pending.length, removed }),
  );
} catch (error) {
  reportError("media_prune_failed", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

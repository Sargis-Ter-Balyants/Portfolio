import mongoose from "mongoose";
import { deploymentStage } from "./environment";

const globalDb = globalThis as typeof globalThis & {
  portfolioConnection?: Promise<typeof mongoose>;
};

export function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required");
  const stage = deploymentStage();
  const local = stage !== "production" && stage !== "preview";
  globalDb.portfolioConnection ??= mongoose
    .connect(uri, {
      bufferCommands: false,
      autoCreate: local,
      autoIndex: local,
      maxPoolSize: 10,
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 3500,
    })
    .catch((error: unknown) => {
      globalDb.portfolioConnection = undefined;
      throw error;
    });
  return globalDb.portfolioConnection;
}

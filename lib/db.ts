import mongoose from "mongoose";

const globalDb = globalThis as typeof globalThis & {
  portfolioConnection?: Promise<typeof mongoose>;
};

export function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required");
  globalDb.portfolioConnection ??= mongoose
    .connect(uri, {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 3500,
    })
    .catch((error: unknown) => {
      globalDb.portfolioConnection = undefined;
      throw error;
    });
  return globalDb.portfolioConnection;
}

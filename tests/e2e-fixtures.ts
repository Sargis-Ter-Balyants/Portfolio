import { createHash } from "node:crypto";
export const testOwner = "123";
export const testSession = (key: string) =>
  createHash("sha256")
    .update("portfolio-e2e-fixture-" + key)
    .digest("base64url");
export const hashSession = (token: string) =>
  createHash("sha256").update(token).digest("hex");

import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connect } from "./db";
import { AdminSession } from "./models";
import { ownerAllowed } from "./owner";
import { reportError } from "./log";
import { origin } from "./seo";

export const sessionSeconds = 8 * 60 * 60;
export const sessionVersion = () => process.env.ADMIN_SESSION_VERSION || "1";
export const randomToken = () => randomBytes(32).toString("base64url");
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const secure = () => origin()?.startsWith("https://") ?? false;
export const sessionCookie = () =>
  secure() ? "__Host-portfolio-admin" : "portfolio-admin";
export const flowCookie = () =>
  secure() ? "__Host-portfolio-oauth" : "portfolio-oauth";
export const cookieOptions = () => ({
  httpOnly: true,
  secure: secure(),
  sameSite: "lax" as const,
  path: "/",
});

export function authConfigured() {
  const base = origin();
  return Boolean(
    base &&
    (base.startsWith("https://") ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) &&
    process.env.MONGODB_URI &&
    process.env.GITHUB_ID &&
    process.env.GITHUB_SECRET &&
    /^[1-9]\d*$/.test(process.env.ADMIN_GITHUB_ID ?? ""),
  );
}

export const adminIdentity = cache(async function adminIdentity(
  requireDatabase = false,
) {
  if (!authConfigured()) return null;
  const token = (await cookies()).get(sessionCookie())?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  try {
    await connect();
    const session = await AdminSession.findOne({
      _id: tokenHash(token),
      expiresAt: { $gt: new Date() },
      version: sessionVersion(),
    })
      .select("owner")
      .lean();
    return ownerAllowed("github", session?.owner, process.env.ADMIN_GITHUB_ID)
      ? session.owner
      : null;
  } catch (error) {
    if (requireDatabase) throw error;
    reportError("session_lookup_failed", error);
    return null;
  }
});
export async function requireAdmin() {
  const owner = await adminIdentity();
  if (!owner) redirect("/admin/login");
  return owner;
}

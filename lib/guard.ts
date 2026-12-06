import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { connect } from "./db";
import { RateLimit } from "./models";
import { siteOrigin } from "./environment";

export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

export function duplicateKey(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return (
      origin ===
      (process.env.SITE_URL ? siteOrigin() : new URL(request.url).origin)
    );
  } catch {
    return false;
  }
}

export async function allowRequest(
  request: Request,
  scope: string,
  max: number,
  windowSeconds: number,
) {
  const header = process.env.TRUSTED_CLIENT_IP_HEADER;
  const candidate = header
    ? request.headers.get(header)?.split(",")[0]?.trim()
    : "";
  const identity = candidate && isIP(candidate) ? candidate : "shared";
  const now = Date.now();
  const period = windowSeconds * 1000;
  const bucket = Math.floor(now / period);
  const hash = createHash("sha256")
    .update(`${scope}:${bucket}:${identity}`)
    .digest("hex");
  await connect();
  try {
    const counter = await RateLimit.findOneAndUpdate(
      { _id: hash },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date((bucket + 2) * period) },
      },
      { upsert: true, new: true, setDefaultsOnInsert: false },
    ).lean();
    return counter.count <= max;
  } catch (error) {
    if (!duplicateKey(error)) throw error;
    const counter = await RateLimit.findOneAndUpdate(
      { _id: hash },
      { $inc: { count: 1 } },
      { new: true },
    ).lean();
    return Boolean(counter && counter.count <= max);
  }
}

export function errorResponse(
  status: number,
  code: string,
  headers?: Record<string, string>,
) {
  return NextResponse.json(
    { error: code },
    { status, headers: { ...privateHeaders, ...headers } },
  );
}

export async function readBody(request: Request, max: number) {
  const declared = request.headers.get("content-length");
  if (declared && Number(declared) > max)
    throw new RangeError("Payload too large");
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > max) {
      await reader.cancel();
      throw new RangeError("Payload too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, bytes);
}

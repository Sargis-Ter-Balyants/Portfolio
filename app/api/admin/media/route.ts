import { NextResponse } from "next/server";
import { adminIdentity } from "@/lib/auth";
import { uploadAsset } from "@/lib/admin-media";
import { CmsError } from "@/lib/admin-service";
import {
  errorResponse,
  privateHeaders,
  readBody,
  sameOrigin,
} from "@/lib/guard";
import { reportError } from "@/lib/log";
import { maxMediaBytes } from "@/lib/media";
import { ZodError } from "zod";

export async function POST(request: Request) {
  const actor = await adminIdentity();
  if (!actor) return errorResponse(401, "unauthorized");
  if (!sameOrigin(request)) return errorResponse(403, "forbidden");
  const media = request.headers.get("content-type") ?? "";
  if (!media.startsWith("multipart/form-data;"))
    return errorResponse(415, "invalid_file");
  let form: FormData;
  try {
    const body = await readBody(request, maxMediaBytes + 32_000);
    form = await new Response(Uint8Array.from(body), {
      headers: { "Content-Type": media },
    }).formData();
  } catch (error) {
    return errorResponse(
      error instanceof RangeError ? 413 : 400,
      "invalid_upload",
    );
  }
  const file = form.get("file");
  if (!(file instanceof File)) return errorResponse(422, "invalid_file");
  try {
    const id = await uploadAsset(
      actor,
      Buffer.from(await file.arrayBuffer()),
      file.name,
      file.type,
      {
        label: form.get("label"),
        alt: { en: form.get("altEn"), am: form.get("altAm") },
        replace: form.get("replace") || "",
      },
    );
    return NextResponse.json({ id }, { status: 201, headers: privateHeaders });
  } catch (error) {
    if (error instanceof CmsError || error instanceof ZodError) {
      return errorResponse(
        422,
        error instanceof CmsError ? error.message : "invalid_metadata",
      );
    }
    reportError("media_upload_failed", error);
    return errorResponse(503, "storage_unavailable");
  }
}

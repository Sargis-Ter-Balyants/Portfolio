import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { fileTypeFromBuffer } from "file-type";
import { PDFArray, PDFDict, PDFDocument, PDFName } from "pdf-lib";
import sharp from "sharp";

export const maxMediaBytes = 3_900_000;
const allowed = new Map([
  ["image/png", [".png"]],
  ["image/jpeg", [".jpeg", ".jpg"]],
  ["image/webp", [".webp"]],
  ["application/pdf", [".pdf"]],
]);
const forbiddenPdf = new Set([
  "/JavaScript",
  "/JS",
  "/OpenAction",
  "/AA",
  "/Launch",
  "/EmbeddedFiles",
  "/EmbeddedFile",
  "/Filespec",
  "/RichMedia",
  "/Screen",
  "/Movie",
  "/Sound",
  "/3D",
  "/XFA",
  "/AcroForm",
  "/GoToR",
  "/GoToE",
  "/SubmitForm",
  "/ImportData",
  "/Rendition",
]);

function inspectPdf(value: unknown, seen: Set<unknown>) {
  if (seen.has(value)) return;
  seen.add(value);
  if (
    value instanceof PDFName &&
    forbiddenPdf.has(value.decodeText().replace(/^\/?/, "/"))
  ) {
    throw new Error("Active PDF content");
  }
  if (value instanceof PDFDict) {
    for (const [key, child] of value.entries()) {
      inspectPdf(key, seen);
      inspectPdf(child, seen);
    }
  } else if (value instanceof PDFArray) {
    for (let index = 0; index < value.size(); index++)
      inspectPdf(value.get(index), seen);
  } else if (typeof value === "object" && value && "dict" in value) {
    inspectPdf(value.dict, seen);
  }
}

export async function prepareMedia(
  bytes: Buffer,
  filename: string,
  declared: string,
) {
  if (!bytes.length || bytes.length > maxMediaBytes)
    throw new Error("File size out of range");
  const detected = await fileTypeFromBuffer(bytes);
  if (
    !detected ||
    detected.mime !== declared ||
    !allowed.get(declared)?.includes(extname(filename).toLowerCase())
  ) {
    throw new Error("File signature, extension or content type is invalid");
  }
  if (declared === "application/pdf") {
    const original = await PDFDocument.load(bytes, {
      throwOnInvalidObject: true,
      updateMetadata: false,
    });
    if (!original.getPageCount() || original.getPageCount() > 50)
      throw new Error("Invalid PDF page count");
    const seen = new Set();
    for (const [, object] of original.context.enumerateIndirectObjects())
      inspectPdf(object, seen);
    const output = await PDFDocument.create();
    for (const page of await output.copyPages(
      original,
      original.getPageIndices(),
    ))
      output.addPage(page);
    const normalized = Buffer.from(await output.save());
    if (normalized.length > maxMediaBytes)
      throw new Error("Processed PDF is too large");
    return {
      bytes: normalized,
      mime: "application/pdf" as const,
      width: undefined,
      height: undefined,
    };
  }
  const { data, info } = await sharp(bytes, {
    limitInputPixels: 30_000_000,
    failOn: "warning",
  })
    .rotate()
    .resize({
      width: 1800,
      height: 1800,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  if (data.length > maxMediaBytes)
    throw new Error("Processed image is too large");
  return {
    bytes: data,
    mime: "image/webp" as const,
    width: info.width,
    height: info.height,
  };
}

let s3: S3Client | undefined;
function remote() {
  const driver = process.env.MEDIA_DRIVER ?? "local";
  if (driver === "local" && !process.env.VERCEL) return null;
  const Bucket = process.env.S3_BUCKET;
  if (driver !== "s3" || !Bucket || !process.env.AWS_REGION)
    throw new Error("Configure private S3 storage");
  const endpoint = process.env.S3_ENDPOINT || undefined;
  s3 ??= new S3Client({
    endpoint,
    forcePathStyle: Boolean(endpoint),
    region: process.env.AWS_REGION,
  });
  return { client: s3, Bucket };
}

const storageKey = /^[a-z0-9-]+\.(webp|pdf)$/;
const directory = () =>
  resolve(process.env.MEDIA_LOCAL_DIRECTORY || ".portfolio-media");

export function newMediaKey(mime: string) {
  return `${randomUUID()}.${mime === "application/pdf" ? "pdf" : "webp"}`;
}

export async function putMedia(key: string, bytes: Buffer, mime: string) {
  if (!storageKey.test(key)) throw new Error("Invalid media key");
  const storage = remote();
  if (storage) {
    await storage.client.send(
      new PutObjectCommand({
        Bucket: storage.Bucket,
        Key: key,
        Body: bytes,
        ContentType: mime,
      }),
    );
  } else {
    await mkdir(directory(), { recursive: true });
    await writeFile(resolve(directory(), key), bytes, { mode: 0o600 });
  }
}

export async function getMedia(key: string) {
  if (!storageKey.test(key)) throw new Error("Invalid media key");
  const storage = remote();
  if (!storage) return readFile(resolve(directory(), key));
  const result = await storage.client.send(
    new GetObjectCommand({ Bucket: storage.Bucket, Key: key }),
  );
  if (!result.Body) throw new Error("Missing storage object");
  return Buffer.from(await result.Body.transformToByteArray());
}

export async function deleteMedia(key: string) {
  if (!storageKey.test(key)) throw new Error("Invalid media key");
  const storage = remote();
  if (storage) {
    await storage.client.send(
      new DeleteObjectCommand({ Bucket: storage.Bucket, Key: key }),
    );
  } else {
    await unlink(resolve(directory(), key)).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
      },
    );
  }
}

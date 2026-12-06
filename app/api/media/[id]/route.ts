import { adminIdentity } from "@/lib/auth";
import { idType } from "@/lib/content";
import { connect } from "@/lib/db";
import { errorResponse, privateHeaders } from "@/lib/guard";
import { reportError } from "@/lib/log";
import { getMedia } from "@/lib/media";
import { mediaWidths } from "@/lib/media-sizes";
import sharp from "sharp";
import { Media, Profile, Project, Settings } from "@/lib/models";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!idType.safeParse(id).success || !process.env.MONGODB_URI)
    return errorResponse(404, "not_found");
  try {
    await connect();
    const query = new URL(request.url).searchParams;
    const preview = query.get("preview") === "1";
    const width = mediaWidths.find((value) => String(value) === query.get("w"));
    const admin = preview && (await adminIdentity());
    if (preview && !admin) return errorResponse(401, "unauthorized");
    const [asset, project, profile, settings] = await Promise.all([
      Media.findOne({ _id: id, retired: false }).lean(),
      preview
        ? null
        : Project.exists({
            status: "published",
            $or: [{ cover: id }, { gallery: id }],
          }),
      preview
        ? null
        : Profile.exists({
            singleton: "site",
            $or: [{ photo: id }, { cv: id }],
          }),
      preview ? null : Settings.exists({ singleton: "site", og: id }),
    ]);
    if (!asset || !(admin || project || profile || settings))
      return errorResponse(404, "not_found");
    const original = await getMedia(asset.key);
    const bytes =
      asset.mime === "image/webp" && width && asset.width && width < asset.width
        ? await sharp(original)
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: 80 })
            .toBuffer()
        : original;
    return new Response(Uint8Array.from(bytes), {
      headers: {
        ...(admin ? privateHeaders : { "Cache-Control": "no-store" }),
        "Content-Type": asset.mime,
        "Content-Length": String(bytes.length),
        "Content-Disposition":
          asset.mime === "application/pdf"
            ? 'attachment; filename="Resume.pdf"'
            : "inline",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    reportError("media_read_failed", error);
    return errorResponse(503, "unavailable");
  }
}

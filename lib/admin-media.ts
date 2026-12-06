import { z } from "zod";
import { connect } from "./db";
import { idType, localized } from "./content";
import { deleteMedia, newMediaKey, prepareMedia, putMedia } from "./media";
import { Media, MediaCleanup } from "./models";
import { CmsError, mediaReferenced, transaction } from "./admin-service";
import { reportError } from "./log";

const meta = z.strictObject({
  label: z.string().trim().min(1).max(180),
  alt: localized(),
  replace: idType.or(z.literal("")),
});

export async function uploadAsset(
  actor: string,
  bytes: Buffer,
  filename: string,
  mime: string,
  input: unknown,
) {
  const { label, alt, replace } = meta.parse(input);
  let processed;
  try {
    processed = await prepareMedia(bytes, filename, mime);
  } catch {
    throw new CmsError(
      "Upload a supported, valid image or PDF within the size limit.",
    );
  }
  if (processed.mime === "image/webp" && !alt.en && !alt.am)
    throw new CmsError("Enter alternative text in at least one language.");
  await connect();
  const key = newMediaKey(processed.mime);
  const pending = await MediaCleanup.create({ key, createdAt: new Date() });
  await putMedia(key, processed.bytes, processed.mime);
  return transaction(
    actor,
    replace ? "replace" : "upload",
    "media",
    async (session) => {
      const data = {
        key,
        mime: processed.mime,
        width: processed.width,
        height: processed.height,
        bytes: processed.bytes.length,
        label,
        alt,
      };
      await MediaCleanup.deleteOne({ _id: pending._id }, { session });
      if (!replace) {
        const [candidate] = await Media.create([data], { session });
        return { target: String(candidate._id), value: String(candidate._id) };
      }
      const old = await Media.findOneAndUpdate(
        { _id: replace, retired: false, mime: processed.mime },
        { $set: data },
        { session },
      ).lean();
      if (!old)
        throw new CmsError("Select an existing asset with the same file type.");
      // The retired entry tracks the displaced object for retryable cleanup.
      await MediaCleanup.create([{ key: old.key, createdAt: new Date() }], {
        session,
      });
      return { target: replace, value: replace };
    },
  );
}

export async function retireAsset(actor: string, rawId: string) {
  const id = idType.parse(rawId);
  const record = await transaction(
    actor,
    "delete",
    "media",
    async (session) => {
      const asset = await Media.findOneAndUpdate(
        { _id: id },
        { $set: { retired: true } },
        { session },
      ).lean();
      if (!asset) throw new CmsError("Asset not found.");
      if (await mediaReferenced(id, session))
        throw new CmsError(
          "Remove the asset from every project and site setting before deleting it.",
        );
      return { target: id, value: asset };
    },
  );
  try {
    await deleteMedia(record.key);
    await Media.deleteOne({ _id: id, retired: true, key: record.key });
  } catch (error) {
    reportError("media_cleanup_pending", error);
  }
}

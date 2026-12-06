"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { retireAsset } from "@/lib/admin-media";
import {
  CmsError,
  editors,
  operate,
  storeEditor,
  type EditorKey,
  type MutationEntity,
  type Operation,
} from "@/lib/admin-service";
import { duplicateKey } from "@/lib/guard";
import { reportError } from "@/lib/log";
import type { FormState } from "@/lib/admin-types";

export async function saveEditor(
  key: EditorKey,
  id: string,
  revision: string,
  previous: FormState,
  data: FormData,
): Promise<FormState> {
  const owner = await requireAdmin();
  const raw = data.get("data");
  let content: unknown;
  try {
    content = JSON.parse(typeof raw === "string" ? raw : "");
  } catch {
    return { message: "Invalid form submission." };
  }
  const parsed = editors[key].safeParse(content);
  if (!parsed.success)
    return {
      message: "Check the fields below.",
      errors: Object.fromEntries(
        parsed.error.issues.map((item) => [item.path.join("."), item.message]),
      ),
    };
  let saved: string;
  try {
    saved = await storeEditor(owner, key, id, parsed.data, revision);
  } catch (error) {
    if (error instanceof CmsError) return { message: error.message };
    if (duplicateKey(error))
      return {
        message: "This slug is already in use.",
        errors: { slug: "Enter a unique slug." },
      };
    reportError("cms_save_failed", error);
    return { message: "Could not save. Try again." };
  }
  revalidatePath("/", "layout");
  if (!id && key !== "profile" && key !== "settings")
    redirect(`/admin/${key}/${saved}`);
  return { message: "Saved.", ok: true, saved: (previous.saved ?? 0) + 1 };
}

export async function runOperation(
  entity: MutationEntity | "media",
  id: string,
  operation: Operation,
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const owner = await requireAdmin();
  if (operation === "delete" && form.get("confirmed") !== "yes")
    return { message: "Confirm deletion." };
  let target: string | undefined;
  try {
    if (entity === "media") await retireAsset(owner, id);
    else target = await operate(owner, entity, id, operation);
  } catch (error) {
    if (error instanceof CmsError) return { message: error.message };
    reportError("cms_action_failed", error);
    return { message: "Could not complete the action. Try again." };
  }
  revalidatePath("/", "layout");
  if (entity === "projects" && operation === "duplicate" && target)
    redirect(`/admin/projects/${target}`);
  if (entity === "projects" && operation === "delete")
    redirect("/admin/projects");
  if (entity === "inbox" && operation === "delete") redirect("/admin/inbox");
  return { message: "Saved.", ok: true };
}

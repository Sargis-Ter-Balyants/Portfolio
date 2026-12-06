import type { ClientSession } from "mongoose";
import { z } from "zod";
import { connect } from "./db";
import {
  Audit,
  Category,
  Contact,
  Experience,
  Media,
  Profile,
  Project,
  Settings,
  Skill,
  SkillGroup,
  Technology,
} from "./models";
import {
  categoryType,
  experienceType,
  idType,
  profileType,
  projectType,
  publicationGaps,
  settingsType,
  skillGroupType,
  skillType,
  technologyType,
  type ProjectInput,
} from "./content";

export class CmsError extends Error {}
export class PublicationError extends CmsError {
  constructor(project: Pick<ProjectInput, "title" | "summary">) {
    super(
      "Before publishing, add " +
        publicationGaps(project)
          .map(({ label }) => label)
          .join(", ") +
        ".",
    );
  }
}
export const editors = {
  projects: projectType,
  categories: categoryType,
  technologies: technologyType,
  experience: experienceType,
  "skill-groups": skillGroupType,
  skills: skillType,
  profile: profileType,
  settings: settingsType,
};
export type EditorKey = keyof typeof editors;

export async function transaction<T>(
  actor: string,
  action: string,
  entity: string,
  work: (session: ClientSession) => Promise<{ value: T; target: string }>,
) {
  const db = await connect();
  return db.connection.transaction(async (session) => {
    const { value, target } = await work(session);
    await Audit.create([{ actor, action, entity, target, at: new Date() }], {
      session,
    });
    return value;
  });
}

type ReferenceKind = "image/webp" | "application/pdf";
async function reserveMedia(
  ids: string[],
  mime: ReferenceKind,
  session: ClientSession,
) {
  const distinct = [...new Set(ids.filter(Boolean))];
  if (!distinct.length) return;
  const result = await Media.updateMany(
    { _id: { $in: distinct }, mime, retired: false },
    { $inc: { version: 1 } },
    { session, timestamps: false },
  );
  if (result.matchedCount !== distinct.length)
    throw new CmsError(
      "One or more selected media assets are unavailable or have the wrong file type.",
    );
}

async function reserveTechnologies(ids: string[], session: ClientSession) {
  if (!ids.length) return;
  const { matchedCount } = await Technology.updateMany(
    { _id: { $in: ids } },
    { $currentDate: { updatedAt: true } },
    { session },
  );
  if (matchedCount !== ids.length)
    throw new CmsError("A selected technology is unavailable.");
}
async function reserveCategory(id: string, session: ClientSession) {
  if (
    id &&
    !(
      await Category.updateOne(
        { _id: id },
        { $currentDate: { updatedAt: true } },
        { session },
      )
    ).matchedCount
  ) {
    throw new CmsError("The selected category is unavailable.");
  }
}

async function projectReferences(
  project: ProjectInput,
  session: ClientSession,
) {
  await reserveCategory(project.category, session);
  await reserveTechnologies(project.technologies, session);
  await reserveMedia(
    [project.cover, ...project.gallery],
    "image/webp",
    session,
  );
}

export async function storeEditor(
  actor: string,
  key: EditorKey,
  id: string,
  data: unknown,
  revision?: number,
  autosave = false,
) {
  return transaction(actor, id ? "update" : "create", key, async (session) => {
    const form = { runValidators: true, session };
    const target = id ? { _id: idType.parse(id) } : null;
    if (key === "projects") {
      const project = projectType.parse(data);
      const current = target
        ? await Project.findOne(target).session(session).lean()
        : null;
      if (target && !current) throw new CmsError("Project not found.");
      if (current && (current.revision ?? 0) !== revision)
        throw new CmsError(
          "This project changed after the editor loaded. Refresh before saving.",
        );
      if (current?.publishedAt && current.slug !== project.slug)
        throw new CmsError("The slug is fixed after first publication.");
      if (current?.status === "archived" && project.status === "published")
        throw new CmsError("Restore the project as a draft before publishing.");
      if (
        autosave &&
        (current?.status !== "draft" || project.status !== "draft")
      )
        throw new CmsError("Autosave is available for existing drafts.");
      if (
        project.status === "published" &&
        !(current?.legacyId && current.status === "published") &&
        publicationGaps(project).length
      )
        throw new PublicationError(project);
      await projectReferences(project, session);
      const publishedAt =
        current?.publishedAt ??
        (project.status === "published" ? new Date() : undefined);
      const record = { ...project, publishedAt };
      if (target && current) {
        await Project.updateOne(
          target,
          { $set: record, $inc: { revision: 1 } },
          form,
        );
        return { target: id, value: id };
      }
      const [created] = await Project.create([record], { session });
      return { target: String(created._id), value: String(created._id) };
    }
    if (key === "profile" || key === "settings") {
      if (key === "profile") {
        const profile = profileType.parse(data);
        await reserveMedia([profile.photo], "image/webp", session);
        await reserveMedia([profile.cv], "application/pdf", session);
        await Profile.updateOne(
          { singleton: "site" },
          { $set: profile },
          { ...form, upsert: true },
        );
      } else {
        const settings = settingsType.parse(data);
        await reserveMedia([settings.og], "image/webp", session);
        await Settings.updateOne(
          { singleton: "site" },
          { $set: settings },
          { ...form, upsert: true },
        );
      }
      return { target: "site", value: "site" };
    }
    let saved: { _id: unknown } | null;
    switch (key) {
      case "categories": {
        const doc = categoryType.parse(data);
        saved = target
          ? await Category.findOneAndUpdate(target, { $set: doc }, form)
          : (await Category.create([doc], { session }))[0];
        break;
      }
      case "technologies": {
        const doc = technologyType.parse(data);
        saved = target
          ? await Technology.findOneAndUpdate(target, { $set: doc }, form)
          : (await Technology.create([doc], { session }))[0];
        break;
      }
      case "experience": {
        const doc = experienceType.parse(data);
        await reserveTechnologies(doc.technologies, session);
        saved = target
          ? await Experience.findOneAndUpdate(target, { $set: doc }, form)
          : (await Experience.create([doc], { session }))[0];
        break;
      }
      case "skill-groups": {
        const doc = skillGroupType.parse(data);
        saved = target
          ? await SkillGroup.findOneAndUpdate(target, { $set: doc }, form)
          : (await SkillGroup.create([doc], { session }))[0];
        break;
      }
      case "skills": {
        const doc = skillType.parse(data);
        const group = await SkillGroup.updateOne(
          { _id: doc.group },
          { $currentDate: { updatedAt: true } },
          { session },
        );
        if (!group.matchedCount)
          throw new CmsError("The selected skill category is unavailable.");
        await reserveTechnologies(
          doc.technology ? [doc.technology] : [],
          session,
        );
        saved = target
          ? await Skill.findOneAndUpdate(target, { $set: doc }, form)
          : (await Skill.create([doc], { session }))[0];
        break;
      }
    }
    if (!saved) throw new CmsError("The record no longer exists.");
    return { target: String(saved._id), value: String(saved._id) };
  });
}

const operations = z.enum([
  "publish",
  "unpublish",
  "archive",
  "restore",
  "feature",
  "duplicate",
  "delete",
  "read",
  "unread",
  "move-up",
  "move-down",
]);
export type Operation = z.infer<typeof operations>;
export type MutationEntity =
  Exclude<EditorKey, "profile" | "settings"> | "inbox";

export async function operate(
  actor: string,
  entity: MutationEntity,
  id: string,
  operation: Operation,
) {
  idType.parse(id);
  operations.parse(operation);
  return transaction(actor, operation, entity, async (session) => {
    const filter = { _id: id };
    if (entity === "inbox") {
      if (operation === "delete") await Contact.deleteOne(filter, { session });
      else if (
        operation === "read" ||
        operation === "unread" ||
        operation === "archive"
      ) {
        await Contact.updateOne(
          filter,
          {
            $set: { status: operation === "archive" ? "archived" : operation },
          },
          { session, runValidators: true },
        );
      } else throw new CmsError("Invalid inbox action.");
      return { target: id, value: id };
    }
    if (entity === "projects") {
      const current = await Project.findById(id).session(session).lean();
      if (!current) throw new CmsError("Project not found.");
      switch (operation) {
        case "delete":
          await Project.deleteOne(filter, { session });
          break;
        case "duplicate": {
          const input = projectType.parse(
            Object.fromEntries(
              Object.keys(projectType.shape).map((k) => [
                k,
                current[k as keyof ProjectInput],
              ]),
            ),
          );
          await projectReferences(input, session);
          const copyId = new (await connect()).Types.ObjectId();
          await Project.create(
            [
              {
                ...input,
                _id: copyId,
                status: "draft",
                featured: false,
                slug: `${input.slug.slice(0, 70).replace(/-$/, "")}-copy-${String(copyId).slice(-8)}`,
              },
            ],
            { session },
          );
          return { target: String(copyId), value: String(copyId) };
        }
        case "feature":
          await Project.updateOne(
            filter,
            { $set: { featured: !current.featured }, $inc: { revision: 1 } },
            { session },
          );
          break;
        case "move-up":
        case "move-down": {
          const rows = await Project.find({ featured: true })
            .sort({ order: 1, _id: 1 })
            .select("_id order")
            .limit(1000)
            .session(session)
            .lean();
          const index = rows.findIndex((row) => String(row._id) === id);
          if (index < 0)
            throw new CmsError("Feature the project before reordering it.");
          const next = index + (operation === "move-up" ? -1 : 1);
          if (next >= 0 && next < rows.length) {
            [rows[index], rows[next]] = [rows[next], rows[index]];
            await Project.bulkWrite(
              rows.flatMap((row, order) =>
                row.order === order
                  ? []
                  : [
                      {
                        updateOne: {
                          filter: { _id: row._id },
                          update: { $set: { order }, $inc: { revision: 1 } },
                        },
                      },
                    ],
              ),
              { session },
            );
          }
          break;
        }
        case "publish":
          if (current.status !== "draft")
            throw new CmsError(
              "Restore the project as a draft before publishing.",
            );
          if (publicationGaps(current).length)
            throw new PublicationError(current);
          await projectReferences(current, session);
          await Project.updateOne(
            filter,
            {
              $set: {
                status: "published",
                publishedAt: current.publishedAt ?? new Date(),
              },
              $inc: { revision: 1 },
            },
            { session },
          );
          break;
        case "unpublish":
        case "restore":
          if (
            current.status !==
            (operation === "restore" ? "archived" : "published")
          )
            throw new CmsError(
              "The publication state changed. Refresh the project.",
            );
          await Project.updateOne(
            filter,
            { $set: { status: "draft" }, $inc: { revision: 1 } },
            { session },
          );
          break;
        case "archive":
          await Project.updateOne(
            filter,
            { $set: { status: "archived" }, $inc: { revision: 1 } },
            { session },
          );
          break;
        default:
          throw new CmsError("Invalid project action.");
      }
      return { target: id, value: id };
    }
    if (operation !== "delete") throw new CmsError("Invalid content action.");
    if (entity === "categories") {
      await Category.deleteOne(filter, { session });
      if (await Project.exists({ category: id }).session(session))
        throw new CmsError(
          "Remove this category from its projects before deleting it.",
        );
    } else if (entity === "technologies") {
      await Technology.deleteOne(filter, { session });
      if (
        (await Project.exists({ technologies: id }).session(session)) ||
        (await Experience.exists({ technologies: id }).session(session)) ||
        (await Skill.exists({ technology: id }).session(session))
      )
        throw new CmsError(
          "Remove references to this technology before deleting it.",
        );
    } else if (entity === "experience") {
      await Experience.deleteOne(filter, { session });
    } else if (entity === "skills") {
      await Skill.deleteOne(filter, { session });
    } else if (entity === "skill-groups") {
      await SkillGroup.deleteOne(filter, { session });
      if (await Skill.exists({ group: id }).session(session))
        throw new CmsError(
          "Move or delete the skills in this category before deleting it.",
        );
    }
    return { target: id, value: id };
  });
}

export async function bulkProjects(
  actor: string,
  input: unknown,
  action: unknown,
) {
  const selected = z.array(idType).min(1).max(20).safeParse(input);
  if (
    !selected.success ||
    new Set(selected.data).size !== selected.data.length ||
    (action !== "archive" && action !== "unpublish")
  )
    throw new CmsError("Select up to 20 projects and a supported action.");
  const ids = selected.data;
  return transaction(actor, "bulk-" + action, "projects", async (session) => {
    const result = await Project.updateMany(
      {
        _id: { $in: ids },
        status: action === "archive" ? { $ne: "archived" } : "published",
      },
      {
        $set: { status: action === "archive" ? "archived" : "draft" },
        $inc: { revision: 1 },
      },
      { session },
    );
    if (result.matchedCount !== ids.length)
      throw new CmsError(
        "A selected project changed or is ineligible. Refresh and select again.",
      );
    return { value: result.modifiedCount, target: ids.join(",") };
  });
}

export async function mediaReferenced(id: string, session: ClientSession) {
  return Boolean(
    (await Project.exists({ $or: [{ cover: id }, { gallery: id }] }).session(
      session,
    )) ||
    (await Profile.exists({ $or: [{ photo: id }, { cv: id }] }).session(
      session,
    )) ||
    (await Settings.exists({ og: id }).session(session)),
  );
}

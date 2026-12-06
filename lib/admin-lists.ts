import "server-only";
import { z } from "zod";
import { local, states } from "./content";
import {
  Category,
  Contact,
  Experience,
  Project,
  Skill,
  SkillGroup,
  Technology,
} from "./models";
import { escapeRegex } from "./public-data";

export type ListedEntity =
  | "projects"
  | "categories"
  | "technologies"
  | "experience"
  | "skill-groups"
  | "skills";
const queryType = z.object({
  q: z.string().trim().max(100).catch(""),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
const size = 20;
function queryOptions(input: unknown) {
  const { q, page } = queryType.parse(input);
  return {
    q,
    page,
    phrase: q ? new RegExp(escapeRegex(q), "iu") : null,
    skip: (page - 1) * size,
  };
}
export async function projectList(input: unknown) {
  const { q, page, phrase, skip } = queryOptions(input);
  const { status, featured } = z
    .object({
      status: z.enum([...states, ""]).catch(""),
      featured: z.enum(["1", ""]).catch(""),
    })
    .parse(input);
  const query = {
    ...(phrase
      ? {
          $or: [
            { "title.en": phrase },
            { "title.am": phrase },
            { slug: phrase },
          ],
        }
      : {}),
    ...(status ? { status } : {}),
    ...(featured ? { featured: true } : {}),
  };
  const sort: Record<string, 1 | -1> = featured
    ? { order: 1, _id: 1 }
    : { updatedAt: -1, _id: -1 };
  const [items, total] = await Promise.all([
    Project.find(query)
      .sort(sort)
      .select("title status order featured updatedAt")
      .skip(skip)
      .limit(size)
      .lean(),
    Project.countDocuments(query),
  ]);
  return {
    q,
    page,
    status,
    featured,
    pages: Math.max(1, Math.ceil(total / size)),
    rows: items.map((x) => ({
      name: local(x.title, "en"),
      id: String(x._id),
      status: x.status,
      order: x.featured ? x.order + 1 : null,
      updated: x.updatedAt.toISOString().slice(0, 10),
    })),
  };
}
export async function categoriesList(key: ListedEntity, input: unknown) {
  const { q, page, phrase, skip } = queryOptions(input);
  const pairs = phrase
    ? { $or: [{ "name.en": phrase }, { "name.am": phrase }] }
    : {};
  const ordered = { order: 1 as const, _id: 1 as const };
  const result = (rows: { id: string; name: string }[], total: number) => ({
    q,
    page,
    status: "",
    featured: "",
    rows,
    pages: Math.max(1, Math.ceil(total / size)),
  });
  switch (key) {
    case "categories": {
      const [rows, total] = await Promise.all([
        Category.find(pairs)
          .sort(ordered)
          .select("name")
          .skip(skip)
          .limit(size)
          .lean(),
        Category.countDocuments(pairs),
      ]);
      return result(
        rows.map((x) => ({ id: String(x._id), name: local(x.name, "en") })),
        total,
      );
    }
    case "technologies": {
      const query = phrase ? { name: phrase } : {};
      const [rows, total] = await Promise.all([
        Technology.find(query)
          .sort({ name: 1, _id: 1 })
          .select("name")
          .skip(skip)
          .limit(size)
          .lean(),
        Technology.countDocuments(query),
      ]);
      return result(
        rows.map((x) => ({ id: String(x._id), name: x.name })),
        total,
      );
    }
    case "experience": {
      const query = phrase
        ? {
            $or: [
              { company: phrase },
              { "role.en": phrase },
              { "role.am": phrase },
            ],
          }
        : {};
      const [rows, total] = await Promise.all([
        Experience.find(query)
          .sort(ordered)
          .select("company role")
          .skip(skip)
          .limit(size)
          .lean(),
        Experience.countDocuments(query),
      ]);
      return result(
        rows.map((x) => ({
          id: String(x._id),
          name: x.company + " · " + local(x.role, "en"),
        })),
        total,
      );
    }
    case "skill-groups": {
      const [rows, total] = await Promise.all([
        SkillGroup.find(pairs)
          .sort(ordered)
          .select("name")
          .skip(skip)
          .limit(size)
          .lean(),
        SkillGroup.countDocuments(pairs),
      ]);
      return result(
        rows.map((x) => ({ id: String(x._id), name: local(x.name, "en") })),
        total,
      );
    }
    case "skills": {
      const [rows, total] = await Promise.all([
        Skill.find(pairs)
          .sort(ordered)
          .select("name technology")
          .skip(skip)
          .limit(size)
          .lean(),
        Skill.countDocuments(pairs),
      ]);
      const tech = await Technology.find({
        _id: { $in: rows.map((x) => x.technology).filter(Boolean) },
      })
        .select("name")
        .lean();
      const names = new Map(tech.map((x) => [String(x._id), x.name]));
      return result(
        rows.map((x) => ({
          id: String(x._id),
          name:
            local(x.name, "en") || names.get(x.technology) || "Unnamed skill",
        })),
        total,
      );
    }
    default:
      return result([], 0);
  }
}
export async function inboxList(input: unknown) {
  const { q, phrase, page, skip } = queryOptions(input);
  const status = z
    .object({ status: z.enum(["unread", "read", "archived", ""]).catch("") })
    .parse(input).status;
  const query = {
    ...(status ? { status } : {}),
    ...(phrase
      ? {
          $or: [
            { name: phrase },
            { email: phrase },
            { subject: phrase },
            { message: phrase },
          ],
        }
      : {}),
  };
  const [messages, total] = await Promise.all([
    Contact.find(query)
      .select("name subject status createdAt")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(size)
      .lean(),
    Contact.countDocuments(query),
  ]);
  return {
    q,
    status,
    page,
    pages: Math.max(1, Math.ceil(total / size)),
    messages,
  };
}

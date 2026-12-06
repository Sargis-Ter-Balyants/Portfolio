import "server-only";
import { cache } from "react";
import { connect } from "./db";
import {
  Category,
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
  defaultProfile,
  defaultSettings,
  experienceSeed,
  skillsSeed,
} from "./default-content";
import {
  local,
  slugType,
  type Filters,
  type Locale,
  type ProjectInput,
} from "./content";

export const pageSize = 12;
export const escapeRegex = (s: string) =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const siteContent = cache(async () => {
  if (!process.env.MONGODB_URI)
    return { profile: defaultProfile, settings: defaultSettings };
  await connect();
  const [profile, settings] = await Promise.all([
    Profile.findOne({ singleton: "site" }).lean(),
    Settings.findOne({ singleton: "site" }).lean(),
  ]);
  return {
    profile: profile ?? defaultProfile,
    settings: settings ?? defaultSettings,
  };
});

type CardRow = Pick<
  ProjectInput,
  | "slug"
  | "title"
  | "summary"
  | "cover"
  | "category"
  | "technologies"
  | "phase"
  | "kind"
  | "formats"
> & { legacyId?: string };
export async function cards(rows: CardRow[], locale: Locale) {
  if (!rows.length) return [];
  const [categories, technologies, media] = await Promise.all([
    Category.find({
      _id: { $in: rows.map((row) => row.category).filter(Boolean) },
    }).lean(),
    Technology.find({
      _id: { $in: rows.flatMap((row) => row.technologies) },
    }).lean(),
    Media.find({
      _id: { $in: rows.map((row) => row.cover).filter(Boolean) },
      retired: false,
      mime: "image/webp",
    }).lean(),
  ]);
  const categoryMap = new Map(
    categories.map((x) => [String(x._id), local(x.name, locale)]),
  );
  const technologyMap = new Map(
    technologies.map((x) => [String(x._id), x.name]),
  );
  const mediaMap = new Map(
    media.map((x) => [
      String(x._id),
      {
        id: String(x._id),
        width: x.width,
        height: x.height,
        alt: local(x.alt, locale),
      },
    ]),
  );
  return rows.map((row) => ({
    slug: row.slug,
    title: local(row.title, locale),
    summary: local(row.summary, locale),
    cover: mediaMap.get(row.cover),
    category: categoryMap.get(row.category),
    technologies: row.technologies.flatMap((id) => technologyMap.get(id) ?? []),
    phase: row.phase,
    kind: row.kind,
    formats: row.formats ?? [],
    legacy: Boolean(row.legacyId),
  }));
}
export type ProjectCard = Awaited<ReturnType<typeof cards>>[number];
const cardFields =
  "slug title summary cover category technologies phase kind formats legacyId";

export async function featuredProjects(locale: Locale) {
  if (!process.env.MONGODB_URI) return [];
  await connect();
  const rows = await Project.find({ status: "published", featured: true })
    .select(cardFields)
    .sort({ order: 1, _id: 1 })
    .limit(4)
    .lean();
  return cards(rows, locale);
}

export async function catalog(locale: Locale, filters: Filters) {
  if (!process.env.MONGODB_URI)
    return { projects: [], total: 0, categories: [], technologies: [] };
  await connect();
  const [categoryIds, techIds] = await Promise.all([
    Project.distinct("category", { status: "published" }),
    Project.distinct("technologies", { status: "published" }),
  ]);
  const [categories, technologies] = await Promise.all([
    Category.find({ _id: { $in: categoryIds.filter(Boolean) } })
      .select("slug name")
      .sort({ order: 1, slug: 1 })
      .lean(),
    Technology.find({ _id: { $in: techIds } })
      .select("slug name")
      .sort({ name: 1 })
      .lean(),
  ]);
  const phrase = filters.q ? new RegExp(escapeRegex(filters.q), "iu") : null;
  const selectedCategory = categories.find((x) => x.slug === filters.category);
  const selectedTech = technologies.find((x) => x.slug === filters.tech);
  const query = {
    status: "published",
    ...(filters.category
      ? {
          category: selectedCategory
            ? String(selectedCategory._id)
            : "__missing",
        }
      : {}),
    ...(filters.tech
      ? { technologies: selectedTech ? String(selectedTech._id) : "__missing" }
      : {}),
    ...(filters.phase ? { phase: filters.phase } : {}),
    ...(filters.kind ? { kind: filters.kind } : {}),
    ...(filters.format ? { formats: filters.format } : {}),
    ...(filters.source
      ? { legacyId: { $exists: filters.source === "legacy" } }
      : {}),
    ...(phrase
      ? {
          $or: [
            ...[
              "title.en",
              "title.am",
              "summary.en",
              "summary.am",
              "description.en",
              "description.am",
            ].map((field) => ({ [field]: phrase })),
            {
              technologies: {
                $in: technologies
                  .filter((x) => phrase.test(x.name))
                  .map((x) => String(x._id)),
              },
            },
          ],
        }
      : {}),
  };
  const sort: Record<string, 1 | -1> =
    filters.sort === "name"
      ? {
          [`title.${locale}`]: 1,
          [`title.${locale === "en" ? "am" : "en"}`]: 1,
          _id: 1,
        }
      : filters.sort === "featured"
        ? { featured: -1 as const, order: 1 as const, _id: 1 as const }
        : { publishedAt: -1 as const, _id: -1 as const };
  const [rows, total] = await Promise.all([
    Project.find(query)
      .select(cardFields)
      .sort(sort)
      .skip((filters.page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Project.countDocuments(query),
  ]);
  return {
    projects: await cards(rows, locale),
    total,
    categories: categories.map((x) => ({
      slug: x.slug,
      label: local(x.name, locale),
    })),
    technologies: technologies.map((x) => ({ slug: x.slug, label: x.name })),
  };
}

export const publicProject = cache(async (slug: string) => {
  if (!slugType.safeParse(slug).success || !process.env.MONGODB_URI)
    return null;
  await connect();
  return Project.findOne({ slug, status: "published" }).lean();
});

export async function projectMedia(ids: string[], locale: Locale) {
  const rows = await Media.find({
    _id: { $in: ids.filter(Boolean) },
    retired: false,
    mime: "image/webp",
  })
    .select("width height alt")
    .lean();
  return ids.flatMap((id) => {
    const item = rows.find((x) => String(x._id) === id);
    return item
      ? [
          {
            id,
            width: item.width,
            height: item.height,
            alt: local(item.alt, locale),
          },
        ]
      : [];
  });
}

export async function relatedProjects(
  id: unknown,
  category: string,
  locale: Locale,
) {
  if (!category) return [];
  return cards(
    await Project.find({ _id: { $ne: id }, status: "published", category })
      .select(cardFields)
      .sort({ publishedAt: -1, _id: -1 })
      .limit(3)
      .lean(),
    locale,
  );
}

export async function publicExperience() {
  if (!process.env.MONGODB_URI)
    return experienceSeed.map((x) => ({ ...x, id: x.company }));
  await connect();
  const rows = await Experience.find({ visible: true })
    .sort({ order: 1, _id: 1 })
    .lean();
  const terms = await Technology.find({
    _id: { $in: rows.flatMap((x) => x.technologies) },
  })
    .select("name")
    .lean();
  const names = new Map(terms.map((term) => [String(term._id), term.name]));
  return rows.map((x) => ({
    id: String(x._id),
    company: x.company,
    role: x.role,
    start: x.start,
    end: x.end,
    description: x.description,
    responsibilities: x.responsibilities,
    achievements: x.achievements,
    tech: x.technologies.flatMap((id) => names.get(id) ?? []),
  }));
}

export async function publicSkills(locale: Locale) {
  if (!process.env.MONGODB_URI)
    return skillsSeed.map((x) => ({
      name: local(x.name, locale),
      skills: x.skills.map((label) => ({ label, icon: "" })),
    }));
  await connect();
  const groups = await SkillGroup.find({ visible: true })
    .sort({ order: 1, _id: 1 })
    .lean();
  const skills = await Skill.find({
    visible: true,
    group: { $in: groups.map((x) => String(x._id)) },
  })
    .sort({ order: 1, _id: 1 })
    .lean();
  const terms = await Technology.find({
    _id: { $in: skills.map((x) => x.technology).filter(Boolean) },
  }).lean();
  const byId = new Map(terms.map((x) => [String(x._id), x]));
  return groups
    .map((x) => ({
      name: local(x.name, locale),
      skills: skills
        .filter((s) => s.group === String(x._id))
        .map((s) => ({
          label: local(s.name, locale) || byId.get(s.technology)?.name || "",
          icon: s.icon || byId.get(s.technology)?.icon || "",
        }))
        .filter((s) => s.label),
    }))
    .filter((x) => x.skills.length);
}

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { connect } from "../lib/db";
import {
  blank,
  emptyProject,
  idType,
  isHttpUrl,
  projectType,
  slugify,
} from "../lib/content";
import {
  defaultProfile,
  defaultSettings,
  experienceSeed,
  pair,
  skillsSeed,
} from "../lib/default-content";
import { getMedia, prepareMedia, putMedia } from "../lib/media";
import {
  Category,
  Experience,
  initIndexes,
  Media,
  Profile,
  Project,
  Settings,
  Skill,
  SkillGroup,
  Technology,
} from "../lib/models";

const sourceSchema = z.object({
  name: z.string().trim().min(1).max(180),
  creationTime: z.string().max(180).optional(),
  previewImage: z.string().optional(),
  technologies: z.string().max(2500).optional(),
  category: z.string().max(180).optional(),
  link: z.string().optional(),
  active: z.union([z.boolean(), z.enum(["true", "false"])]).optional(),
});
const categories = new Map([
  ["Catalog", "Կատալոգ"],
  ["Entertainment", "Ժամանց"],
  ["Shop/Catalog", "Խանութ և կատալոգ"],
  ["Blog", "Բլոգ"],
  ["Tool", "Գործիք"],
]);
const featured = [
  "Hi Find",
  "Pathfinding Visualization",
  "Sorting Visualization",
  "Book App Demo",
];
const currentProjects = new Map([
  [
    "https://pathfinding-visualization-react.netlify.app",
    {
      url: "https://pathfinding.allmighties.com/",
      preview: "pathfinding-playground.webp",
    },
  ],
  [
    "https://mrrabotnik.github.io/Sort-Visualizer",
    { url: "https://sort.allmighties.com/", preview: "visual-sort.webp" },
  ],
  [
    "https://canvas-drawing-app.netlify.app",
    { url: "https://canvas.allmighties.com/", preview: "canvas-studio.webp" },
  ],
  [
    "https://space-chill.netlify.app",
    { url: "https://space.allmighties.com/", preview: "asterism-studio.webp" },
  ],
  [
    "https://lightnings-chill.netlify.app",
    {
      url: "https://lightnings.allmighties.com/",
      preview: "lightnings-energy-orb.webp",
    },
  ],
  [
    "https://mari-kotviks.netlify.app",
    {
      url: "https://kotvik.allmighties.com/",
      preview: "mari-kotviks-adventures.webp",
    },
  ],
  [
    "https://arcade-machine.netlify.app",
    { url: "https://arcade.allmighties.com/", preview: "fathom-circuit.webp" },
  ],
]);
const canonicalTech: Record<string, string> = {
  js: "JavaScript",
  "react-js": "React",
  "vue-js": "Vue.js",
};

export async function readExport(path = "My-Portfolio.projects.js") {
  const source = await readFile(path, "utf8");
  const exported =
    /^\s*const\s+projectsJSON\s*=\s*(\[[\s\S]*\])\s*;?\s*export\s+default\s+projectsJSON;?\s*$/.exec(
      source,
    );
  if (!exported) throw new Error("Unrecognized legacy export wrapper");
  return z
    .array(z.record(z.string(), z.unknown()))
    .parse(JSON.parse(exported[1]));
}

export function normalize(raw: Record<string, unknown>, fromDatabase: boolean) {
  const {
    name,
    creationTime,
    technologies,
    category,
    link,
    active,
    previewImage,
  } = sourceSchema.parse(raw);
  const rawId =
    typeof raw._id === "object" && raw._id !== null && "$oid" in raw._id
      ? raw._id.$oid
      : String(raw._id);
  const legacyId = idType.parse(rawId);
  const slug = slugify(name) || `project-${legacyId.slice(-8)}`;
  const tech = [
    ...new Set(
      (technologies || "")
        .split("/")
        .map((item) => item.trim())
        .filter(Boolean)
        .map((name) => canonicalTech[slugify(name)] ?? name),
    ),
  ];
  if (link && !isHttpUrl(link)) throw new Error("Invalid source link");
  const input = emptyProject();
  input.slug = slug;
  input.title = pair(name);
  input.duration = creationTime || "";
  input.links = link ? [{ kind: "live", label: blank(), url: link }] : [];
  input.phase =
    creationTime?.toLowerCase() === "ongoing"
      ? "in-development"
      : "unspecified";
  // The static catalog showed every export row. Database-only content has no verified public history.
  input.status = fromDatabase ? "draft" : "published";
  input.featured = !fromDatabase && featured.includes(name);
  input.order = input.featured ? featured.indexOf(name) : 0;
  return {
    legacyId,
    input,
    active,
    tech,
    category: category || "",
    previewImage,
  };
}

export async function migrationImage(data: string | undefined) {
  if (!data) return null;
  const match =
    /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if (!match) throw new Error("Invalid base64 image");
  const [, mime, encoded] = match;
  const source = Buffer.from(encoded, "base64");
  if (source.toString("base64") !== encoded)
    throw new Error("Non-canonical base64 image");
  return prepareMedia(source, "import." + mime.split("/")[1], mime);
}

async function findTechnology(name: string) {
  const slug = slugify(name);
  if (!slug) throw new Error("Invalid technology name");
  return Technology.findOneAndUpdate(
    { slug },
    { $setOnInsert: { name, icon: "", category: "" } },
    { upsert: true, new: true, timestamps: false },
  ).lean();
}

async function seedProfile() {
  await Profile.updateOne(
    { singleton: "site" },
    { $setOnInsert: defaultProfile },
    { upsert: true, timestamps: false },
  );
  await Settings.updateOne(
    { singleton: "site" },
    { $setOnInsert: defaultSettings },
    { upsert: true, timestamps: false },
  );
  for (const [order, { tech, ...content }] of experienceSeed.entries()) {
    const technologies = [];
    for (const name of tech)
      technologies.push(String((await findTechnology(name))._id));
    await Experience.updateOne(
      { seedId: slugify(content.company) },
      { $setOnInsert: { ...content, technologies, visible: true, order } },
      { upsert: true, timestamps: false },
    );
  }
  for (const [order, { name, skills }] of skillsSeed.entries()) {
    const seedId = slugify(name.en);
    const group = await SkillGroup.findOneAndUpdate(
      { seedId },
      { $setOnInsert: { name, visible: true, order } },
      { upsert: true, new: true, timestamps: false },
    );
    for (const [position, label] of skills.entries()) {
      const technology = String((await findTechnology(label))._id);
      await Skill.updateOne(
        { seedId: `${seedId}-${slugify(label)}` },
        {
          $setOnInsert: {
            group: String(group._id),
            technology,
            name: blank(),
            icon: "",
            visible: true,
            order: position,
          },
        },
        { upsert: true, timestamps: false },
      );
    }
  }
}
export type MigrationReport = {
  source: number;
  databaseSource: number;
  validated: number;
  duplicates: number;
  imported: number;
  existing: number;
  conflicts: number;
  assets: number;
  before: number | null;
  after: number | null;
  active: { true: number; false: number; absent: number };
  issues: { row: number; reason: string }[];
};

export async function migrate(
  rows: Record<string, unknown>[],
  extras: Record<string, unknown>[],
  apply: boolean,
) {
  const report: MigrationReport = {
    source: rows.length,
    databaseSource: extras.length,
    validated: 0,
    duplicates: 0,
    imported: 0,
    existing: 0,
    conflicts: 0,
    assets: 0,
    before: null,
    after: null,
    active: { true: 0, false: 0, absent: 0 },
    issues: [],
  };
  const prepared = new Map<string, Awaited<ReturnType<typeof validate>>>();
  const usedSlugs = new Set<string>();
  const seenLinks = new Set<string>();
  const combined = [...rows, ...extras];
  for (const [index, row] of combined.entries()) {
    try {
      const fromDatabase = index >= rows.length;
      const basic = normalize(row, fromDatabase);
      const label =
        basic.active === undefined
          ? "absent"
          : (String(basic.active) as "true" | "false");
      report.active[label]++;
      const liveLink = basic.input.links[0];
      const link = liveLink?.url.replace(/\/$/, "");
      if (
        prepared.has(basic.legacyId) ||
        (fromDatabase && link && seenLinks.has(link))
      ) {
        report.duplicates++;
        continue;
      }
      if (link && seenLinks.has(link)) report.duplicates++;
      const originalSlug = basic.input.slug;
      if (usedSlugs.has(originalSlug))
        basic.input.slug = `${originalSlug}-${basic.legacyId.slice(-8)}`;
      if (usedSlugs.has(basic.input.slug)) throw new Error("Duplicate slug");
      const current =
        link && !fromDatabase ? currentProjects.get(link) : undefined;
      if (liveLink && current) liveLink.url = current.url;
      const item = await validate(basic, current?.preview);
      prepared.set(item.legacyId, item);
      usedSlugs.add(item.input.slug);
      if (link) seenLinks.add(link);
      if (current) seenLinks.add(current.url.replace(/\/$/, ""));
      report.validated++;
    } catch {
      report.issues.push({
        row: index + 1,
        reason: "Record or media validation failed",
      });
    }
  }
  if (!apply || report.issues.length) return report;

  await connect();
  await initIndexes();
  report.before = await Project.countDocuments();
  for (const [index, entry] of [...prepared.values()].entries()) {
    try {
      const current = await Project.findOne({ legacyId: entry.legacyId })
        .select("cover")
        .lean();
      if (current) {
        report.existing++;
        continue;
      }
      if (await Project.exists({ slug: entry.input.slug })) {
        report.conflicts++;
        report.issues.push({
          row: index + 1,
          reason:
            "Slug belongs to an existing record; use the admin editor to reconcile",
        });
        continue;
      }
      const identifiers = [];
      for (const name of entry.tech)
        identifiers.push(String((await findTechnology(name))._id));
      entry.input.technologies = identifiers;
      if (entry.category) {
        const doc = await Category.findOneAndUpdate(
          { slug: slugify(entry.category) },
          {
            $setOnInsert: {
              name: pair(entry.category, categories.get(entry.category)),
              order: 0,
            },
          },
          { upsert: true, new: true, timestamps: false },
        ).lean();
        entry.input.category = String(doc._id);
      }
      if (entry.image) {
        const { bytes, mime, width, height } = entry.image;
        const digest = createHash("sha256").update(bytes).digest("hex");
        const key = `legacy-${entry.legacyId}-${digest}.webp`;
        await putMedia(key, bytes, mime);
        if (!(await getMedia(key)).equals(bytes))
          throw new Error("Storage round trip failed");
        const asset = await Media.findOneAndUpdate(
          { key },
          {
            $setOnInsert: {
              mime,
              bytes: bytes.length,
              width,
              height,
              alt: pair(`${entry.input.title.en} screenshot`),
              label: entry.input.title.en,
              retired: false,
            },
          },
          { new: true, upsert: true },
        ).lean();
        entry.input.cover = String(asset._id);
        report.assets++;
      }
      const data = projectType.parse(entry.input);
      const document = new Project({
        ...data,
        legacyId: entry.legacyId,
        publishedAt: data.status === "published" ? new Date() : undefined,
      });
      await document.save();
      const check = await Project.findById(document._id)
        .select("title slug status cover")
        .lean();
      if (
        !check ||
        check.title.en !== data.title.en ||
        check.slug !== data.slug ||
        check.status !== data.status ||
        check.cover !== data.cover
      ) {
        throw new Error("Destination verification failed");
      }
      report.imported++;
    } catch {
      report.issues.push({
        row: index + 1,
        reason: "Destination write or verification failed",
      });
    }
  }
  await seedProfile();
  report.after = await Project.countDocuments();
  return report;
}

async function validate(entry: ReturnType<typeof normalize>, preview?: string) {
  projectType.parse(entry.input);
  const image = preview
    ? await prepareMedia(
        await readFile(
          new URL(`../assets/Projects Preview/${preview}`, import.meta.url),
        ),
        preview,
        "image/webp",
      )
    : await migrationImage(entry.previewImage);
  return { ...entry, image };
}

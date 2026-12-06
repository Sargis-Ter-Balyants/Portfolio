import { z } from "zod";

export const locales = ["en", "am"] as const;
export type Locale = (typeof locales)[number];
export const localeType = z.enum(locales);
export const language = { en: "en", am: "hy" } as const;
export const states = ["draft", "published", "archived"] as const;
export const phases = [
  "unspecified",
  "in-development",
  "live",
  "completed",
  "retired",
] as const;
export const kinds = [
  "unspecified",
  "professional",
  "independent",
  "experiment",
] as const;
export const formats = [
  "web",
  "mobile",
  "saas",
  "ai",
  "game",
  "developer-tool",
] as const;
export const caseKeys = [
  "problem",
  "role",
  "challenges",
  "architecture",
  "implementation",
  "features",
  "outcomes",
] as const;
export const sections = [
  "projects",
  "experience",
  "skills",
  "about",
  "contact",
] as const;
export const linkKinds = [
  "live",
  "repository",
  "demo",
  "google-play",
  "app-store",
  "website",
] as const;
export const slugType = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const idType = z.string().regex(/^[a-f0-9]{24}$/);
const short = z.string().trim().max(180);
const paragraph = z.string().trim().max(1800);
const long = z.string().trim().max(30000);
const order = z.number().int().min(0).max(99999);
const month = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .or(z.literal(""));

export const localized = (schema: z.ZodString = short) =>
  z.strictObject({ en: schema, am: schema });
export type Localized = { en: string; am: string };

export function local(value: Localized | undefined, locale: Locale) {
  return value?.[locale] || value?.en || value?.am || "";
}

export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 85)
    .replace(/^-+|-+$/g, "");
}

export function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      value === value.trim() &&
      /^https?:\/\//i.test(value) &&
      !/[\\\p{Cc}\p{Cf}]/u.test(value)
    );
  } catch {
    return false;
  }
}
export const urlType = z
  .string()
  .max(2048)
  .refine(isHttpUrl, "Enter a valid HTTP or HTTPS URL.");
const link = z.strictObject({
  kind: z.enum(linkKinds),
  label: localized(),
  url: urlType,
});
const seo = z.strictObject({
  title: localized(),
  description: localized(paragraph),
});
const caseStudy = z.strictObject(
  Object.fromEntries(caseKeys.map((key) => [key, localized(long)])) as Record<
    (typeof caseKeys)[number],
    ReturnType<typeof localized>
  >,
);
const mediaId = idType.or(z.literal(""));
const termIds = z
  .array(idType)
  .max(30)
  .refine(
    (values) => new Set(values).size === values.length,
    "Remove duplicate selections.",
  );

export const projectType = z
  .strictObject({
    slug: slugType,
    title: localized(),
    summary: localized(paragraph),
    description: localized(long),
    caseStudy,
    category: mediaId,
    technologies: termIds,
    cover: mediaId,
    gallery: termIds,
    links: z.array(link).max(20),
    start: month,
    end: month,
    duration: short,
    phase: z.enum(phases),
    kind: z.enum(kinds),
    formats: z.array(z.enum(formats)).max(formats.length).default([]),
    status: z.enum(states),
    featured: z.boolean(),
    order,
    seo,
  })
  .superRefine((value, ctx) => {
    if (!local(value.title, "en"))
      ctx.addIssue({
        code: "custom",
        path: ["title", "en"],
        message: "Enter a title in at least one language.",
      });
    if (value.start && value.end && value.end < value.start)
      ctx.addIssue({
        code: "custom",
        path: ["end"],
        message: "End must follow start.",
      });
  });
export type ProjectInput = z.infer<typeof projectType>;

export function publicationGaps(
  project: Pick<ProjectInput, "title" | "summary">,
) {
  return (["title", "summary"] as const).flatMap((field) =>
    locales
      .filter((locale) => !project[field][locale].trim())
      .map((locale) => ({
        path: field + "." + locale,
        label: (locale === "en" ? "English" : "Armenian") + " " + field,
      })),
  );
}

export const categoryType = z
  .strictObject({ slug: slugType, name: localized(), order })
  .refine((v) => local(v.name, "en"), {
    path: ["name"],
    message: "Enter a category name.",
  });
export const technologyType = z.strictObject({
  slug: slugType,
  name: short.min(1),
  icon: short,
  category: short,
});
export const experienceType = z
  .strictObject({
    company: short.min(1),
    role: localized(),
    description: localized(paragraph),
    responsibilities: localized(long),
    achievements: localized(long),
    start: month,
    end: month,
    technologies: termIds,
    visible: z.boolean(),
    order,
  })
  .refine((v) => local(v.role, "en"), {
    path: ["role"],
    message: "Enter a role.",
  })
  .refine((v) => !v.start || !v.end || v.start <= v.end, {
    path: ["end"],
    message: "End must follow start.",
  });
export const skillGroupType = z
  .strictObject({ name: localized(), order, visible: z.boolean() })
  .refine((v) => local(v.name, "en"), {
    path: ["name"],
    message: "Enter a name.",
  });
export const skillType = z
  .strictObject({
    name: localized(),
    group: idType,
    technology: mediaId,
    icon: short,
    order,
    visible: z.boolean(),
  })
  .refine((v) => Boolean(v.technology || local(v.name, "en")), {
    path: ["name"],
    message: "Enter a name or select a technology.",
  });
export const profileType = z
  .strictObject({
    name: localized(),
    title: localized(),
    headline: localized(),
    intro: localized(paragraph),
    biography: localized(paragraph),
    location: localized(),
    availability: localized(),
    cta: localized(paragraph),
    publicEmail: z.email().max(254).or(z.literal("")),
    photo: mediaId,
    cv: mediaId,
    social: z.array(link).max(12),
  })
  .refine((v) => local(v.name, "en"), {
    path: ["name"],
    message: "Enter a name.",
  });
export const settingsType = z.strictObject({
  siteName: localized(),
  defaultLocale: localeType,
  defaultTheme: z.enum(["dark", "light"]),
  seo,
  og: mediaId,
  sections: z.array(z.enum(sections)).max(sections.length),
  contactEnabled: z.boolean(),
  analytics: z.enum(["disabled", "vercel"]),
});
export type ProfileInput = z.infer<typeof profileType>;
export type SettingsInput = z.infer<typeof settingsType>;

const header = z
  .string()
  .trim()
  .max(180)
  .refine((v) => !/[\r\n\u0000]/.test(v), "Use a single line.");
export const contactType = z.strictObject({
  name: header.refine((v) => v.length >= 2, "Enter your name."),
  email: z
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  subject: header.refine((v) => v.length >= 3, "Enter a subject."),
  message: z.string().trim().min(10).max(5000),
  website: z.string().max(300).default(""),
  requestId: z.uuid(),
});
export const filtersType = z.object({
  q: z.string().trim().max(100).catch(""),
  category: slugType.catch(""),
  tech: slugType.catch(""),
  phase: z.enum(phases).or(z.literal("")).catch(""),
  kind: z.enum(kinds).or(z.literal("")).catch(""),
  format: z.enum(formats).or(z.literal("")).catch(""),
  source: z.enum(["legacy", "current", ""]).catch(""),
  sort: z.enum(["recent", "name", "featured"]).catch("recent"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
export type Filters = z.infer<typeof filtersType>;
export const blank = (): Localized => ({ en: "", am: "" });
export const emptyProject = (): ProjectInput => ({
  slug: "",
  title: blank(),
  summary: blank(),
  description: blank(),
  caseStudy: Object.fromEntries(
    caseKeys.map((key) => [key, blank()]),
  ) as ProjectInput["caseStudy"],
  category: "",
  technologies: [],
  cover: "",
  gallery: [],
  links: [],
  start: "",
  end: "",
  duration: "",
  phase: "unspecified",
  formats: [],
  kind: "unspecified",
  status: "draft",
  featured: false,
  order: 0,
  seo: { title: blank(), description: blank() },
});

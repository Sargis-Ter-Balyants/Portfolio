import "server-only";
import {
  blank,
  caseKeys,
  emptyProject,
  formats,
  kinds,
  phases,
  sections,
  states,
  type Localized,
} from "./content";
import { defaultProfile, defaultSettings } from "./default-content";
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
import type { EditorKey } from "./admin-service";
import type { EditSection, EditorValue, Field, Option } from "./admin-types";

export const labels: Record<EditorKey, string> = {
  projects: "Projects",
  categories: "Categories",
  technologies: "Technologies",
  experience: "Experience",
  "skill-groups": "Skill categories",
  skills: "Skills",
  profile: "Profile",
  settings: "Settings",
};
const titles: Record<string, string> = {
  ai: "AI",
  saas: "SaaS",
  "developer-tool": "Developer tool",
  "in-development": "In development",
  "google-play": "Google Play",
  "app-store": "App Store",
};
const readable = (value: string) =>
  titles[value] ?? value.charAt(0).toUpperCase() + value.slice(1);
const options = (items: readonly string[]) =>
  items.map((value) => ({ value, label: readable(value) }));
const rowOptions = (rows: { _id: unknown; name: string | Localized }[]) =>
  rows.map((x) => ({
    value: String(x._id),
    label: typeof x.name === "string" ? x.name : x.name.en || x.name.am,
  }));
const field = (
  name: string,
  label: string,
  type?: Field["type"],
  extra?: Partial<Field>,
): Field => ({ name, label, type, ...extra });
const ordered = field("order", "Display order", "number");
const visible = field("visible", "Published on the public website", "check");
const slug = field("slug", "URL slug", "text", {
  required: true,
  note: "Use lowercase letters, digits, and hyphens.",
});
const seo = [
  field("seo.title", "SEO title", "localized"),
  field("seo.description", "SEO description", "localized-long"),
];

export async function makeForm(key: EditorKey, id: string) {
  const [categories, technologies, groups, assets] = await Promise.all([
    key === "projects"
      ? Category.find().select("name").sort({ order: 1, slug: 1 }).lean()
      : [],
    ["projects", "experience", "skills"].includes(key)
      ? Technology.find().select("name").sort({ name: 1 }).lean()
      : [],
    key === "skills"
      ? SkillGroup.find().select("name").sort({ order: 1 }).lean()
      : [],
    ["projects", "profile", "settings"].includes(key)
      ? Media.find({ retired: false })
          .select("label mime")
          .sort({ createdAt: -1 })
          .lean()
      : [],
  ]);
  const choices = (mime: string): Option[] =>
    assets
      .filter((x) => x.mime === mime)
      .map((x) => ({ value: String(x._id), label: x.label }));
  const images = choices("image/webp");
  const tech = field("technologies", "Technologies", "many", {
    options: rowOptions(technologies),
  });
  let form: EditSection[];
  let record: object | null;
  if (key === "projects") {
    record = id ? await Project.findById(id).lean() : emptyProject();
    form = [
      {
        title: "General information",
        fields: [
          slug,
          field("title", "Title", "localized"),
          field("summary", "Summary", "localized-long"),
          field("description", "Detailed description", "localized-long", {
            note: "Markdown is supported.",
          }),
          field("kind", "Type of work", "select", {
            required: true,
            options: options(kinds),
          }),
          field("formats", "Project formats", "many", {
            options: options(formats),
          }),
          field("phase", "Project lifecycle", "select", {
            required: true,
            options: options(phases),
          }),
          field("start", "Development start", "month"),
          field("end", "Development end", "month"),
          field("duration", "Development duration"),
        ],
      },
      {
        title: "Technical case study",
        fields: caseKeys.map((key) =>
          field(`caseStudy.${key}`, readable(key), "localized-long", {
            note: "Markdown is supported.",
          }),
        ),
      },
      {
        title: "Category and technologies",
        fields: [
          field("category", "Category", "select", {
            options: rowOptions(categories),
          }),
          tech,
        ],
      },
      {
        title: "Media and gallery",
        fields: [
          field("cover", "Cover image", "select", { options: images }),
          field("gallery", "Gallery images", "gallery", {
            options: images,
            note: "Drag to reorder or use the up and down buttons. Upload new files in Media.",
          }),
        ],
      },
      {
        title: "External links",
        fields: [field("links", "Project links", "links")],
      },
      {
        title: "Publication settings",
        fields: [
          field("status", "Publication status", "select", {
            options: options(states),
            required: true,
          }),
          field("featured", "Show on homepage when published", "check"),
          ordered,
        ],
      },
      { title: "Search and sharing", fields: seo },
    ];
  } else if (key === "profile") {
    record =
      (await Profile.findOne({ singleton: "site" }).lean()) ?? defaultProfile;
    form = [
      {
        title: "Profile and homepage",
        fields: [
          field("name", "Name", "localized"),
          field("title", "Professional title", "localized"),
          field("headline", "Homepage headline", "localized"),
          field("intro", "Introduction", "localized-long"),
          field("biography", "Biography", "localized-long"),
          field("location", "Location", "localized"),
          field("availability", "Availability", "localized"),
          field("cta", "Contact invitation", "localized-long"),
        ],
      },
      {
        title: "Media and contact",
        fields: [
          field("photo", "Profile photo", "select", { options: images }),
          field("cv", "Public CV", "select", {
            options: choices("application/pdf"),
          }),
          field("publicEmail", "Public email address", "email"),
          field("social", "Social profiles", "links"),
        ],
      },
    ];
  } else if (key === "settings") {
    record =
      (await Settings.findOne({ singleton: "site" }).lean()) ?? defaultSettings;
    form = [
      {
        title: "Public preferences",
        fields: [
          field("siteName", "Site name", "localized"),
          field("defaultLocale", "Default language", "select", {
            required: true,
            options: [
              { value: "en", label: "English" },
              { value: "am", label: "Armenian" },
            ],
          }),
          field("defaultTheme", "Default theme", "select", {
            required: true,
            options: options(["dark", "light"]),
          }),
          field("sections", "Homepage sections", "many", {
            options: options(sections),
          }),
          field("contactEnabled", "Accept contact messages", "check"),
          field("analytics", "Analytics provider", "select", {
            required: true,
            options: options(["disabled", "vercel"]),
          }),
        ],
      },
      {
        title: "Search and sharing",
        fields: [
          ...seo,
          field("og", "Default social preview image", "select", {
            options: images,
          }),
        ],
      },
    ];
  } else if (key === "categories") {
    record = id
      ? await Category.findById(id).lean()
      : { slug: "", name: blank(), order: 0 };
    form = [
      {
        title: "Category",
        fields: [slug, field("name", "Name", "localized"), ordered],
      },
    ];
  } else if (key === "technologies") {
    record = id
      ? await Technology.findById(id).lean()
      : { slug: "", name: "", icon: "", category: "" };
    form = [
      {
        title: "Technology",
        fields: [
          slug,
          field("name", "Name", "text", { required: true }),
          field("category", "Technology category"),
          field("icon", "Icon", "select", {
            options: options([
              "code",
              "braces",
              "cloud",
              "database",
              "binary",
              "shield",
            ]),
          }),
        ],
      },
    ];
  } else if (key === "experience") {
    record = id
      ? await Experience.findById(id).lean()
      : {
          company: "",
          role: blank(),
          description: blank(),
          responsibilities: blank(),
          achievements: blank(),
          start: "",
          end: "",
          technologies: [],
          visible: false,
          order: 0,
        };
    form = [
      {
        title: "Employment entry",
        fields: [
          field("company", "Company", "text", { required: true }),
          field("role", "Position", "localized"),
          field("description", "Description", "localized-long"),
          field("responsibilities", "Responsibilities", "localized-long"),
          field("achievements", "Verified achievements", "localized-long"),
          field("start", "Start month", "month"),
          field("end", "End month", "month"),
          tech,
          ordered,
          visible,
        ],
      },
    ];
  } else if (key === "skill-groups") {
    record = id
      ? await SkillGroup.findById(id).lean()
      : { name: blank(), order: 0, visible: true };
    form = [
      {
        title: "Skill category",
        fields: [field("name", "Name", "localized"), ordered, visible],
      },
    ];
  } else {
    record = id
      ? await Skill.findById(id).lean()
      : {
          name: blank(),
          group: "",
          technology: "",
          icon: "",
          order: 0,
          visible: true,
        };
    form = [
      {
        title: "Skill",
        fields: [
          field("name", "Name", "localized"),
          field("group", "Skill category", "select", {
            required: true,
            options: rowOptions(groups),
          }),
          field("technology", "Related technology", "select", {
            options: rowOptions(technologies),
          }),
          field("icon", "Icon", "select", {
            options: options([
              "code",
              "braces",
              "cloud",
              "database",
              "binary",
              "shield",
            ]),
          }),
          ordered,
          visible,
        ],
      },
    ];
  }
  if (!record) return null;
  const data = record as Record<
    string,
    EditorValue | Record<string, EditorValue>
  >;
  const initial = Object.fromEntries(
    form
      .flatMap((section) => section.fields)
      .map(({ name }) => {
        const [root, item] = name.split(".");
        const value = item
          ? (data[root] as Record<string, EditorValue>)?.[item]
          : data[root];
        return [
          name,
          (name === "formats" ? (value ?? []) : value) as EditorValue,
        ];
      }),
  );
  return {
    initial,
    form,
    project:
      key === "projects" && id
        ? (record as {
            slug: string;
            status: string;
            featured: boolean;
            revision?: number;
          })
        : null,
  };
}

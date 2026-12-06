import mongoose, { Schema, type Model } from "mongoose";
import type { z } from "zod";
import {
  categoryType,
  technologyType,
  experienceType,
  skillGroupType,
  skillType,
  type ProjectInput,
  type ProfileInput,
  type SettingsInput,
  phases,
  states,
  kinds,
  formats,
  linkKinds,
} from "./content";

export const mediaTypes = ["image/webp", "application/pdf"] as const;
export type MediaRecord = {
  key: string;
  mime: (typeof mediaTypes)[number];
  bytes: number;
  width?: number;
  height?: number;
  alt: { en: string; am: string };
  label: string;
  retired: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};
type Stamped<T> = T & { createdAt: Date; updatedAt: Date };
type ProjectRecord = Stamped<ProjectInput> & {
  publishedAt?: Date;
  legacyId?: string;
  revision?: number;
};
type Inquiry = Stamped<{
  name: string;
  email: string;
  subject: string;
  message: string;
  requestId: string;
  status: "unread" | "read" | "archived";
  mail: "pending" | "sent" | "skipped" | "failed";
  expiresAt: Date;
}>;
const model = <T>(name: string, schema: Schema<T>) =>
  (mongoose.models[name] as Model<T> | undefined) ??
  mongoose.model<T>(name, schema);
const options = { timestamps: true, strict: "throw" } as const;
const pair = new Schema(
  { en: { type: String, default: "" }, am: { type: String, default: "" } },
  { _id: false, strict: "throw" },
);
const seo = new Schema({ title: pair, description: pair }, { _id: false });
const links = new Schema(
  {
    kind: { type: String, enum: linkKinds, required: true },
    label: pair,
    url: { type: String, required: true },
  },
  { _id: false },
);
const order = { type: Number, min: 0, max: 99999, default: 0 };
const string = { type: String, default: "" };
const slug = {
  type: String,
  required: true,
  unique: true,
  match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  maxlength: 100,
};
const caseStudy = new Schema(
  {
    problem: pair,
    role: pair,
    challenges: pair,
    architecture: pair,
    implementation: pair,
    features: pair,
    outcomes: pair,
  },
  { _id: false, strict: "throw" },
);
const project = new Schema<ProjectRecord>(
  {
    slug,
    title: { type: pair, required: true },
    summary: pair,
    description: pair,
    caseStudy,
    category: string,
    technologies: [String],
    cover: string,
    gallery: [String],
    links: [links],
    start: string,
    end: string,
    duration: string,
    phase: { type: String, enum: phases, default: "unspecified" },
    kind: { type: String, enum: kinds, default: "unspecified" },
    formats: [{ type: String, enum: formats }],
    status: { type: String, enum: states, required: true, default: "draft" },
    featured: { type: Boolean, default: false },
    order,
    seo,
    publishedAt: Date,
    legacyId: String,
    revision: { type: Number, default: 0 },
  },
  { ...options, collection: "portfolio_projects" },
);
project.index({ legacyId: 1 }, { unique: true, sparse: true });
project.index({ status: 1, featured: -1, order: 1, _id: 1 });
project.index({ status: 1, publishedAt: -1, _id: -1 });
project.index({ status: 1, category: 1, publishedAt: -1 });
project.index({ status: 1, technologies: 1, publishedAt: -1 });
project.index({ updatedAt: -1, _id: -1 });
project.index({ cover: 1, status: 1 });
project.index({ gallery: 1, status: 1 });
export const Project = model("PortfolioProject", project);
export const Category = model(
  "PortfolioCategory",
  new Schema<Stamped<z.infer<typeof categoryType>>>(
    {
      slug,
      name: { type: pair, required: true },
      order,
    },
    options,
  ),
);
export const Technology = model(
  "PortfolioTechnology",
  new Schema<Stamped<z.infer<typeof technologyType>>>(
    {
      slug,
      name: { type: String, required: true, maxlength: 180 },
      icon: string,
      category: string,
    },
    options,
  ),
);
export const Profile = model(
  "PortfolioProfile",
  new Schema<Stamped<ProfileInput> & { singleton: string }>(
    {
      singleton: { type: String, required: true, unique: true },
      name: { type: pair, required: true },
      title: pair,
      headline: pair,
      intro: pair,
      biography: pair,
      location: pair,
      availability: pair,
      cta: pair,
      publicEmail: string,
      photo: string,
      cv: string,
      social: [links],
    },
    options,
  ),
);
export const Settings = model(
  "PortfolioSettings",
  new Schema<Stamped<SettingsInput> & { singleton: string }>(
    {
      singleton: { type: String, required: true, unique: true },
      siteName: pair,
      defaultLocale: { type: String, enum: ["en", "am"], default: "en" },
      defaultTheme: { type: String, enum: ["light", "dark"], default: "dark" },
      seo,
      og: string,
      sections: [String],
      contactEnabled: { type: Boolean, default: true },
      analytics: {
        type: String,
        enum: ["disabled", "vercel"],
        default: "disabled",
      },
    },
    options,
  ),
);
const experience = new Schema<
  Stamped<z.infer<typeof experienceType>> & { seedId?: string }
>(
  {
    seedId: String,
    company: { type: String, required: true },
    role: { type: pair, required: true },
    description: pair,
    responsibilities: pair,
    achievements: pair,
    start: string,
    end: string,
    technologies: [String],
    visible: Boolean,
    order,
  },
  options,
);
experience.index({ visible: 1, order: 1, _id: 1 });
experience.index({ seedId: 1 }, { unique: true, sparse: true });
export const Experience = model("PortfolioExperience", experience);
const groups = new Schema<
  Stamped<z.infer<typeof skillGroupType>> & { seedId?: string }
>(
  {
    seedId: String,
    name: { type: pair, required: true },
    visible: Boolean,
    order,
  },
  options,
);
groups.index({ seedId: 1 }, { unique: true, sparse: true });
export const SkillGroup = model("PortfolioSkillGroup", groups);
const skills = new Schema<
  Stamped<z.infer<typeof skillType>> & { seedId?: string }
>(
  {
    seedId: String,
    name: pair,
    group: { type: String, required: true },
    technology: string,
    icon: string,
    visible: Boolean,
    order,
  },
  options,
);
skills.index({ group: 1, visible: 1, order: 1 });
skills.index({ seedId: 1 }, { unique: true, sparse: true });
export const Skill = model("PortfolioSkill", skills);
export const Media = model(
  "PortfolioMedia",
  new Schema<MediaRecord>(
    {
      key: { type: String, required: true, unique: true },
      mime: { type: String, enum: mediaTypes, required: true },
      label: { type: String, required: true },
      bytes: { type: Number, required: true, min: 1, max: 4000000 },
      width: Number,
      height: Number,
      alt: pair,
      version: { type: Number, default: 0 },
      retired: { type: Boolean, default: false },
    },
    options,
  ),
);
export const MediaCleanup = model(
  "PortfolioMediaCleanup",
  new Schema<{ key: string; createdAt: Date }>({
    key: { type: String, unique: true, required: true },
    createdAt: { type: Date, required: true, index: true },
  }),
);
const inbox = new Schema<Inquiry>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    subject: { type: String, required: true },
    message: { type: String, required: true, maxlength: 5000 },
    requestId: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ["unread", "read", "archived"],
      default: "unread",
    },
    mail: {
      type: String,
      enum: ["pending", "sent", "skipped", "failed"],
      default: "pending",
    },
    expiresAt: { type: Date, required: true },
  },
  options,
);
inbox.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
inbox.index({ status: 1, createdAt: -1, _id: -1 });
export const Contact = model("PortfolioContact", inbox);
export const Audit = model(
  "PortfolioAudit",
  new Schema<{
    actor: string;
    action: string;
    entity: string;
    target: string;
    at: Date;
  }>(
    {
      actor: { type: String, required: true },
      action: { type: String, required: true },
      entity: { type: String, required: true },
      target: { type: String, required: true },
      at: { type: Date, required: true, index: true },
    },
    { strict: "throw" },
  ),
);
const rate = new Schema<{ _id: string; count: number; expiresAt: Date }>({
  _id: String,
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true },
});
rate.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RateLimit = model("PortfolioRateLimit", rate);
const sessions = new Schema<{
  _id: string;
  owner: string;
  version: string;
  expiresAt: Date;
}>({
  _id: String,
  owner: { type: String, required: true },
  version: { type: String, required: true },
  expiresAt: { type: Date, required: true },
});
sessions.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AdminSession = model("PortfolioAdminSession", sessions);
const oauthStates = new Schema<{ _id: string; expiresAt: Date }>({
  _id: String,
  expiresAt: { type: Date, required: true },
});
oauthStates.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const OAuthState = model("PortfolioOAuthState", oauthStates);

export async function initIndexes() {
  await Promise.all(
    [
      Project,
      Category,
      Technology,
      Profile,
      Settings,
      Experience,
      SkillGroup,
      Skill,
      Media,
      MediaCleanup,
      Contact,
      Audit,
      RateLimit,
      AdminSession,
      OAuthState,
    ].map(async (collection) => {
      await collection.createCollection();
      await collection.createIndexes();
    }),
  );
}

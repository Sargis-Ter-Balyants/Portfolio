import type { MetadataRoute } from "next";
import { connect } from "@/lib/db";
import { Project } from "@/lib/models";
import { origin } from "@/lib/seo";
import { indexableSite } from "@/lib/environment";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = origin();
  if (!base || !indexableSite()) return [];
  const pages = [
    "",
    "/projects",
    "/experience",
    "/about",
    "/contact",
    "/privacy",
  ].map((path) => ({ path, updatedAt: undefined as Date | undefined }));
  if (process.env.MONGODB_URI) {
    await connect();
    const projects = await Project.find({ status: "published" })
      .select("slug updatedAt")
      .lean();
    pages.push(
      ...projects.map((p) => ({
        path: `/projects/${p.slug}`,
        updatedAt: p.updatedAt,
      })),
    );
  }
  return pages.flatMap(({ path, updatedAt }) => {
    const en = `${base}/en${path}`,
      hy = `${base}/am${path}`;
    return [en, hy].map((url) => ({
      url,
      lastModified: updatedAt,
      alternates: { languages: { en, hy, "x-default": en } },
    }));
  });
}

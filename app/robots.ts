import type { MetadataRoute } from "next";
import { origin } from "@/lib/seo";
export default function robots(): MetadataRoute.Robots {
  const base = origin();
  return {
    rules: {
      userAgent: "*",
      disallow: ["/admin", "/api/auth", "/api/admin", "/*?*preview=1"],
    },
    ...(base ? { sitemap: `${base}/sitemap.xml` } : {}),
  };
}

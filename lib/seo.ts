import type { Metadata } from "next";
import {
  language,
  local,
  type Locale,
  type ProfileInput,
  type SettingsInput,
} from "./content";
export function origin() {
  try {
    const url = new URL(process.env.SITE_URL || "");
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      return url.origin;
  } catch {
    return undefined;
  }
}
export function metadata(
  locale: Locale,
  path: string,
  title: string,
  description: string,
  image?: string,
): Metadata {
  const base = origin();
  const href = (loc: Locale) => `${base}/${loc}${path}`;
  const images = base && image ? [new URL(image, base).href] : undefined;
  return {
    title,
    description,
    ...(base
      ? {
          metadataBase: new URL(base),
          alternates: {
            canonical: href(locale),
            languages: {
              en: href("en"),
              hy: href("am"),
              "x-default": href("en"),
            },
          },
        }
      : { robots: { index: false, follow: true } }),
    openGraph: {
      title,
      description,
      type: "website",
      locale: language[locale],
      url: base ? href(locale) : undefined,
      images,
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title,
      description,
      images,
    },
  };
}
export function siteMetadata(
  locale: Locale,
  path: string,
  profile: ProfileInput,
  settings: SettingsInput,
  title?: string,
  description?: string,
) {
  const name = local(settings.siteName, locale) || local(profile.name, locale);
  return metadata(
    locale,
    path,
    [title ?? local(settings.seo.title, locale), name]
      .filter(Boolean)
      .join(" | "),
    description ??
      (local(settings.seo.description, locale) || local(profile.intro, locale)),
    settings.og ? `/api/media/${settings.og}` : undefined,
  );
}
export const jsonLd = (data: unknown) =>
  JSON.stringify(data).replace(/</g, "\\u003c");

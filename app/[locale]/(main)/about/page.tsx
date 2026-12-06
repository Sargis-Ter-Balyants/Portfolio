import { getTranslations } from "next-intl/server";
import { pageLocale, type LocaleProps } from "@/lib/page-context";
import { siteContent } from "@/lib/public-data";
import { siteMetadata } from "@/lib/seo";
import { Expertise, Socials } from "@/components/site/sections";
import { local } from "@/lib/content";
async function pageData(params: LocaleProps["params"]) {
  const locale = await pageLocale(params);
  const [site, text] = await Promise.all([
    siteContent(),
    getTranslations({ locale, namespace: "home" }),
  ]);
  return {
    locale,
    site,
    text,
    title: text("about"),
    description: local(site.profile.biography, locale),
  };
}
export async function generateMetadata({ params }: LocaleProps) {
  const { locale, site, title, description } = await pageData(params);
  return siteMetadata(
    locale,
    "/about",
    site.profile,
    site.settings,
    title,
    description,
  );
}
export default async function Page({ params }: LocaleProps) {
  const { locale, site, text, title } = await pageData(params);

  return (
    <div className="wrap content-page">
      <header className="page-heading">
        <h1>{title}</h1>
      </header>
      <div className="about-layout">
        <div>
          <p className="about-lead">{local(site.profile.biography, locale)}</p>
          <p className="muted">{local(site.profile.location, locale)}</p>
          <p>{local(site.profile.availability, locale)}</p>
          <Socials profile={site.profile} locale={locale} />
        </div>
      </div>
      <section className="detail-section">
        <h2>{text("skills")}</h2>
        <Expertise locale={locale} />
      </section>
    </div>
  );
}

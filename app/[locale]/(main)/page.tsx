import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import {
  Expertise,
  Hero,
  ProjectGrid,
  SectionHeading,
  Timeline,
} from "@/components/site/sections";
import { local } from "@/lib/content";
import { featuredProjects, siteContent } from "@/lib/public-data";
import { pageLocale, type LocaleProps } from "@/lib/page-context";
import { jsonLd, origin, siteMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: LocaleProps) {
  const [locale, { profile, settings }] = await Promise.all([
    pageLocale(params),
    siteContent(),
  ]);
  return siteMetadata(locale, "", profile, settings);
}
export default async function Home({ params }: LocaleProps) {
  const locale = await pageLocale(params);
  const [site, home, projectText, nav, head] = await Promise.all([
    siteContent(),
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "project" }),
    getTranslations({ locale, namespace: "nav" }),
    headers(),
  ]);
  const { profile, settings } = site;
  const enabled = (key: (typeof settings.sections)[number]) =>
    settings.sections.includes(key);
  const projects = enabled("projects") ? await featuredProjects(locale) : [];
  const base = origin();
  const href = `${base}/${locale}`;
  return (
    <>
      {base && (
        <script
          type="application/ld+json"
          nonce={head.get("x-nonce") ?? undefined}
          dangerouslySetInnerHTML={{
            __html: jsonLd([
              {
                "@context": "https://schema.org",
                "@type": "Person",
                name: local(profile.name, locale),
                jobTitle: local(profile.title, locale),
                url: href,
                sameAs: profile.social.map((link) => link.url),
              },
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: local(settings.siteName, locale),
                url: href,
              },
            ]),
          }}
        />
      )}
      <Hero profile={profile} locale={locale} />
      {enabled("projects") && (
        <section className="wrap page-section">
          <SectionHeading
            title={home("selected")}
            link={
              <Link className="text-link" href="/projects" locale={locale}>
                {home("all")}
                <ArrowRight size={17} aria-hidden />
              </Link>
            }
          />
          {projects.length ? (
            <ProjectGrid projects={projects} locale={locale} />
          ) : (
            <p className="muted">{projectText("none")}</p>
          )}
        </section>
      )}
      {enabled("experience") && (
        <section className="wrap page-section">
          <SectionHeading
            title={home("experience")}
            link={
              <Link href="/experience" locale={locale} className="text-link">
                {home("viewExperience")}
                <ArrowRight size={17} aria-hidden />
              </Link>
            }
          />
          <Timeline locale={locale} compact />
        </section>
      )}
      {enabled("skills") && (
        <section className="wrap page-section">
          <SectionHeading title={home("skills")} />
          <Expertise locale={locale} />
        </section>
      )}
      {enabled("about") && local(profile.biography, locale) && (
        <section className="wrap page-section about-preview">
          <SectionHeading title={home("about")} />
          <p>{local(profile.biography, locale)}</p>
        </section>
      )}
      {enabled("contact") && (
        <section className="wrap page-section">
          <div className="contact-cta">
            <div>
              <h2>{home("contact")}</h2>
              <p>{local(profile.cta, locale)}</p>
            </div>
            <Link className="button primary" href="/contact" locale={locale}>
              {nav("contact")}
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </section>
      )}
    </>
  );
}

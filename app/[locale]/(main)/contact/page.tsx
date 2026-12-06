import { getTranslations } from "next-intl/server";
import { pageLocale, type LocaleProps } from "@/lib/page-context";
import { siteContent } from "@/lib/public-data";
import { siteMetadata } from "@/lib/seo";
import { ContactForm } from "@/components/site/contact-form";
import { Socials } from "@/components/site/sections";
import { local } from "@/lib/content";
import en from "@/messages/en.json";
import am from "@/messages/am.json";
async function pageData(params: LocaleProps["params"]) {
  const locale = await pageLocale(params);
  const [site, text] = await Promise.all([
    siteContent(),
    getTranslations({ locale, namespace: "contact" }),
  ]);
  return {
    locale,
    site,
    text,
    title: (await getTranslations({ locale, namespace: "nav" }))("contact"),
    description: text("intro"),
  };
}
export async function generateMetadata({ params }: LocaleProps) {
  const { locale, site, title, description } = await pageData(params);
  return siteMetadata(
    locale,
    "/contact",
    site.profile,
    site.settings,
    title,
    description,
  );
}
export default async function Page({ params }: LocaleProps) {
  const { locale, site, text, title, description } = await pageData(params);
  const labels = locale === "am" ? am.contact : en.contact;
  return (
    <div className="wrap content-page">
      <header className="page-heading">
        <h1>{title}</h1>
        <p>{description}</p>
      </header>
      <div className="contact-layout">
        {site.settings.contactEnabled ? (
          <ContactForm labels={labels} />
        ) : (
          <p className="empty-state">{text("disabled")}</p>
        )}
        <aside className="panel contact-profile">
          <h2>{local(site.profile.name, locale)}</h2>
          <p>{local(site.profile.title, locale)}</p>
          <p>{local(site.profile.location, locale)}</p>
          {site.profile.publicEmail && (
            <a
              className="text-link"
              href={`mailto:${site.profile.publicEmail}`}
            >
              {site.profile.publicEmail}
            </a>
          )}
          <Socials profile={site.profile} locale={locale} />
        </aside>
      </div>
    </div>
  );
}

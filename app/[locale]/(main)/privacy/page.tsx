import { getTranslations } from "next-intl/server";
import { pageLocale, type LocaleProps } from "@/lib/page-context";
import { siteContent } from "@/lib/public-data";
import { siteMetadata } from "@/lib/seo";

async function pageData(params: LocaleProps["params"]) {
  const locale = await pageLocale(params);
  const [site, text] = await Promise.all([
    siteContent(),
    getTranslations({ locale, namespace: "common" }),
  ]);
  return {
    locale,
    site,
    text,
    title: text("privacy"),
    description: text("privacyText"),
  };
}
export async function generateMetadata({ params }: LocaleProps) {
  const { locale, site, title, description } = await pageData(params);
  return siteMetadata(
    locale,
    "/privacy",
    site.profile,
    site.settings,
    title,
    description,
  );
}
export default async function Page({ params }: LocaleProps) {
  const { title, description } = await pageData(params);

  return (
    <div className="wrap content-page">
      <header className="page-heading">
        <h1>{title}</h1>
        <p>{description}</p>
      </header>
    </div>
  );
}

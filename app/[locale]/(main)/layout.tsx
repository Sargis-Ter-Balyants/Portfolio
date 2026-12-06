import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { localeType, local } from "@/lib/content";
import { siteContent } from "@/lib/public-data";
import { defaultProfile, defaultSettings } from "@/lib/default-content";
import { reportError } from "@/lib/log";
import { Navigation } from "@/components/site/navigation";
import { Socials } from "@/components/site/sections";
import { Link } from "@/i18n/navigation";

export default async function PublicLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const candidate = localeType.safeParse((await params).locale);
  if (!candidate.success) notFound();
  const locale = candidate.data;
  setRequestLocale(locale);
  const [nav, common, site] = await Promise.all([
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "common" }),
    siteContent().catch((error: unknown) => {
      reportError("public_layout_db_unavailable", error);
      return { profile: defaultProfile, settings: defaultSettings };
    }),
  ]);
  const name = local(site.profile.name, locale);
  const items = [
    { href: "/", label: nav("home") },
    { href: "/projects", label: nav("projects") },
    { href: "/experience", label: nav("experience") },
    { href: "/about", label: nav("about") },
    { href: "/contact", label: nav("contact") },
  ];
  return (
    <NextIntlClientProvider locale={locale} messages={null}>
      <a className="skip-link" href="#main">
        {nav("skip")}
      </a>
      <Navigation
        {...{ locale, name, items }}
        labels={{
          cv: nav("cv"),
          theme: nav("theme"),
          language: nav("language"),
          menu: nav("menu"),
          close: nav("close"),
        }}
      />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="site-footer">
        <div className="wrap footer-inner">
          <div>
            <Link href="/" locale={locale} className="wordmark">
              <span className="monogram" aria-hidden>
                ST
              </span>
              {name}
            </Link>
            <p className="muted">
              {common("copyright", { year: new Date().getUTCFullYear(), name })}
            </p>
          </div>
          <nav aria-label={nav("menu")} className="footer-links">
            {items.slice(1).map((item) => (
              <Link key={item.href} href={item.href} locale={locale}>
                {item.label}
              </Link>
            ))}
            <Link href="/privacy" locale={locale}>
              {common("privacy")}
            </Link>
          </nav>
          <Socials profile={site.profile} locale={locale} />
        </div>
      </footer>
    </NextIntlClientProvider>
  );
}

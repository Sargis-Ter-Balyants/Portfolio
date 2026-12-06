import { getTranslations } from "next-intl/server";
import { Search } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { filtersType, formats, kinds, phases } from "@/lib/content";
import { catalog, pageSize, siteContent } from "@/lib/public-data";
import { pageLocale, type LocaleProps } from "@/lib/page-context";
import { siteMetadata } from "@/lib/seo";
import { ProjectGrid } from "@/components/site/sections";

export async function generateMetadata({ params }: LocaleProps) {
  const locale = await pageLocale(params);
  const [site, text] = await Promise.all([
    siteContent(),
    getTranslations({ locale, namespace: "project" }),
  ]);
  return siteMetadata(
    locale,
    "/projects",
    site.profile,
    site.settings,
    text("title"),
    text("intro"),
  );
}

export default async function Projects({
  params,
  searchParams,
}: LocaleProps & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await pageLocale(params);
  const query = await searchParams;
  const filters = filtersType.parse(query);
  const [text, phase, kind, format, result] = await Promise.all([
    getTranslations({ locale, namespace: "project" }),
    getTranslations({ locale, namespace: "phase" }),
    getTranslations({ locale, namespace: "kind" }),
    getTranslations({ locale, namespace: "format" }),
    catalog(locale, filters),
  ]);
  const pages = Math.max(1, Math.ceil(result.total / pageSize));
  const to = (page: number) =>
    "/projects?" +
    new URLSearchParams(
      Object.entries({ ...filters, page: String(page) })
        .filter(([, x]) => x !== "")
        .map(([k, x]) => [k, String(x)]),
    );
  return (
    <div className="wrap content-page">
      <header className="page-heading">
        <h1>{text("title")}</h1>
        <p>{text("intro")}</p>
      </header>
      <form className="filter-bar" action={`/${locale}/projects`}>
        <label className="search-field">
          {text("search")}
          <input
            name="q"
            defaultValue={filters.q}
            type="search"
            maxLength={100}
          />
        </label>
        <label>
          {text("category")}
          <select name="category" defaultValue={filters.category}>
            <option value="">{text("all")}</option>
            {result.categories.map((x) => (
              <option key={x.slug} value={x.slug}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {text("tech")}
          <select name="tech" defaultValue={filters.tech}>
            <option value="">{text("all")}</option>
            {result.technologies.map((x) => (
              <option key={x.slug} value={x.slug}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {text("status")}
          <select name="phase" defaultValue={filters.phase}>
            <option value="">{text("all")}</option>
            {phases.map((value) => (
              <option key={value} value={value}>
                {phase(value)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {text("sort")}
          <select name="sort" defaultValue={filters.sort}>
            {(["recent", "name", "featured"] as const).map((value) => (
              <option key={value} value={value}>
                {text(value)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="button primary">
          <Search size={16} aria-hidden />
          {text("apply")}
        </button>
        <details
          className="catalog-more"
          open={
            Boolean(filters.kind || filters.format || filters.source) ||
            undefined
          }
        >
          <summary>{text("moreFilters")}</summary>
          <div className="catalog-more-fields">
            <label>
              {text("workType")}
              <select name="kind" defaultValue={filters.kind}>
                <option value="">{text("all")}</option>
                {kinds.map((key) => (
                  <option key={key} value={key}>
                    {kind(key)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {text("format")}
              <select name="format" defaultValue={filters.format}>
                <option value="">{text("all")}</option>
                {formats.map((key) => (
                  <option key={key} value={key}>
                    {format(key)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {text("collection")}
              <select name="source" defaultValue={filters.source}>
                <option value="">{text("all")}</option>
                <option value="current">{text("current")}</option>
                <option value="legacy">{text("legacy")}</option>
              </select>
            </label>
          </div>
        </details>
      </form>
      {(filters.q ||
        filters.category ||
        filters.tech ||
        filters.phase ||
        filters.kind ||
        filters.format ||
        filters.source ||
        filters.sort !== "recent") && (
        <Link className="text-link clear-link" href="/projects" locale={locale}>
          {text("clear")}
        </Link>
      )}
      {result.projects.length ? (
        <ProjectGrid projects={result.projects} locale={locale} catalog />
      ) : (
        <p className="empty-state">
          {Object.values(query).some(Boolean) ? text("empty") : text("none")}
        </p>
      )}
      {(pages > 1 || filters.page > 1) && (
        <nav
          className="pagination"
          aria-label={text("page", { current: filters.page, total: pages })}
        >
          {filters.page > 1 && (
            <Link
              className="button"
              href={to(Math.min(filters.page - 1, pages))}
              locale={locale}
            >
              {text("previous")}
            </Link>
          )}
          <span>{text("page", { current: filters.page, total: pages })}</span>
          {filters.page < pages && (
            <Link
              className="button"
              href={to(filters.page + 1)}
              locale={locale}
            >
              {text("next")}
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}

import Image from "next/image";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Markdown } from "@/components/site/markdown";
import { monthLabel, ProjectGrid, Tags } from "@/components/site/sections";
import { Link } from "@/i18n/navigation";
import { caseKeys, local } from "@/lib/content";
import {
  cards,
  projectMedia,
  publicProject,
  relatedProjects,
} from "@/lib/public-data";
import { pageLocale } from "@/lib/page-context";
import { jsonLd, metadata, origin } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; slug: string }> };
export async function generateMetadata({ params }: Props) {
  const [locale, { slug }] = await Promise.all([pageLocale(params), params]);
  const project = await publicProject(slug);
  if (!project) notFound();
  const text = await getTranslations({ locale, namespace: "project" });
  const title = local(project.title, locale);
  return metadata(
    locale,
    `/projects/${slug}`,
    local(project.seo.title, locale) || title,
    local(project.seo.description, locale) ||
      local(project.summary, locale) ||
      text("detailDescription", { title }),
    project.cover ? `/api/media/${project.cover}` : undefined,
  );
}
export default async function Detail({ params }: Props) {
  const [locale, { slug }] = await Promise.all([pageLocale(params), params]);
  const project = await publicProject(slug);
  if (!project) notFound();
  const [text, caseText, phase, kind, [card], gallery, related, head] =
    await Promise.all([
      getTranslations({ locale, namespace: "project" }),
      getTranslations({ locale, namespace: "case" }),
      getTranslations({ locale, namespace: "phase" }),
      getTranslations({ locale, namespace: "kind" }),
      cards([project], locale),
      projectMedia(
        project.gallery.filter((id) => id !== project.cover),
        locale,
      ),
      relatedProjects(project._id, project.category, locale),
      headers(),
    ]);
  const base = origin();
  const projectUrl = `${base}/${locale}/projects/${slug}`;
  return (
    <article className="wrap content-page">
      {base && (
        <script
          type="application/ld+json"
          nonce={head.get("x-nonce") ?? undefined}
          dangerouslySetInnerHTML={{
            __html: jsonLd([
              {
                "@context": "https://schema.org",
                "@type": "CreativeWork",
                name: card.title,
                url: projectUrl,
                description: card.summary || undefined,
              },
              {
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                itemListElement: [
                  {
                    "@type": "ListItem",
                    position: 1,
                    name: text("title"),
                    item: `${base}/${locale}/projects`,
                  },
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: card.title,
                    item: projectUrl,
                  },
                ],
              },
            ]),
          }}
        />
      )}
      <Link href="/projects" locale={locale} className="text-link">
        <ArrowLeft size={17} aria-hidden />
        {text("back")}
      </Link>
      <header className="page-heading">
        <p className="eyebrow">
          {[
            card.category,
            card.kind !== "unspecified" && kind(card.kind),
            card.phase !== "unspecified" && phase(card.phase),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <h1>{card.title}</h1>
        {card.summary && <p>{card.summary}</p>}
        <Tags values={card.technologies} />
        {(project.start || project.end || project.duration) && (
          <p className="project-dates">
            {text("development")} ·{" "}
            {[project.start, project.end]
              .filter(Boolean)
              .map((date) => monthLabel(date, locale))
              .join(" – ")}
            {(project.start || project.end) && project.duration ? " · " : ""}
            {project.duration}
          </p>
        )}
      </header>
      {card.cover && (
        <Image
          className="detail-cover"
          src={`/api/media/${card.cover.id}`}
          alt={card.cover.alt}
          width={card.cover.width ?? 1200}
          height={card.cover.height ?? 720}
          unoptimized
          preload
        />
      )}
      {project.links.length > 0 && (
        <nav className="detail-links" aria-label={text("links")}>
          {project.links.map((link, index) => (
            <a
              key={link.url + index}
              className="button"
              href={link.url}
              rel="noopener noreferrer"
            >
              {local(link.label, locale) || text(link.kind)}
              <ArrowUpRight size={16} aria-hidden />
            </a>
          ))}
        </nav>
      )}
      {local(project.description, locale) && (
        <Markdown source={local(project.description, locale)} />
      )}
      {caseKeys.map(
        (key) =>
          local(project.caseStudy[key], locale) && (
            <section className="detail-section" key={key}>
              <h2>{caseText(key)}</h2>
              <Markdown source={local(project.caseStudy[key], locale)} />
            </section>
          ),
      )}
      {gallery.length > 0 && (
        <section className="detail-section">
          <h2>{text("gallery")}</h2>
          <div className="project-grid">
            {gallery.map((image) => (
              <Image
                key={image.id}
                className="detail-cover"
                src={`/api/media/${image.id}`}
                alt={image.alt}
                width={image.width ?? 1000}
                height={image.height ?? 650}
                unoptimized
              />
            ))}
          </div>
        </section>
      )}
      {related.length > 0 && (
        <section className="detail-section">
          <h2>{text("related")}</h2>
          <ProjectGrid projects={related} locale={locale} />
        </section>
      )}
    </article>
  );
}

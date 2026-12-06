import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AdminHeading } from "@/components/admin/heading";
import { Markdown } from "@/components/site/markdown";
import { requireAdmin } from "@/lib/auth";
import { caseKeys, idType, local } from "@/lib/content";
import { connect } from "@/lib/db";
import { Project } from "@/lib/models";
import { projectMedia } from "@/lib/public-data";

export default async function Preview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ locale?: string }>;
}) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!idType.safeParse(id).success) notFound();
  await connect();
  const project = await Project.findById(id).lean();
  if (!project) notFound();
  const locale = query.locale === "am" ? "am" : "en";
  const [media, labels] = await Promise.all([
    projectMedia([...new Set([project.cover, ...project.gallery])], locale),
    getTranslations({ locale, namespace: "case" }),
  ]);
  return (
    <>
      <AdminHeading
        title="Private project preview"
        parent={{ label: "Projects", href: "/admin/projects" }}
        actions={
          <div className="admin-actions">
            <Link className="button" href={`/admin/projects/${id}`}>
              Edit project
            </Link>
            <Link
              href={`?locale=${locale === "en" ? "am" : "en"}`}
              className="button"
            >
              {locale === "en" ? "Armenian preview" : "English preview"}
            </Link>
          </div>
        }
      />
      <article
        className="panel admin-panel"
        lang={locale === "en" ? "en" : "hy"}
      >
        <p className="muted">Publication status · {project.status}</p>
        <h2>{local(project.title, locale)}</h2>
        <p>{local(project.summary, locale)}</p>
        {local(project.description, locale) && (
          <Markdown source={local(project.description, locale)} preview />
        )}
        {caseKeys.map(
          (key) =>
            local(project.caseStudy[key], locale) && (
              <section className="detail-section" key={key}>
                <h3>{labels(key)}</h3>
                <Markdown
                  source={local(project.caseStudy[key], locale)}
                  preview
                />
              </section>
            ),
        )}
        <div className="project-grid">
          {media.map((asset) => (
            <Image
              key={asset.id}
              className="detail-cover"
              src={`/api/media/${asset.id}?preview=1`}
              alt={asset.alt}
              width={asset.width ?? 960}
              height={asset.height ?? 560}
              unoptimized
            />
          ))}
        </div>
      </article>
    </>
  );
}

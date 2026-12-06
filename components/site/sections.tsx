import type { ReactNode } from "react";
import Image from "next/image";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Binary,
  Braces,
  Cloud,
  Code2,
  Database,
  Github,
  Linkedin,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { language, local, type Locale, type ProfileInput } from "@/lib/content";
import {
  publicExperience,
  publicSkills,
  type ProjectCard,
} from "@/lib/public-data";
import portrait from "@/assets/pfp.jpg";
import { cardSizes, featuredSizes } from "@/lib/media-sizes";
import { ManagedImage } from "./managed-image";

const icons = {
  code: Code2,
  braces: Braces,
  cloud: Cloud,
  database: Database,
  binary: Binary,
  shield: ShieldCheck,
};

export function Socials({
  profile,
  locale,
}: {
  profile: ProfileInput;
  locale: Locale;
}) {
  return (
    <div className="social-links">
      {profile.social.map((item) => {
        const label = local(item.label, locale) || new URL(item.url).hostname;
        const Icon = item.url.startsWith("https://github.com/")
          ? Github
          : item.url.includes("linkedin.com/")
            ? Linkedin
            : ArrowUpRight;
        return (
          <a href={item.url} rel="me noopener noreferrer" key={item.url}>
            <Icon size={17} aria-hidden />
            {label}
          </a>
        );
      })}
    </div>
  );
}
export async function Hero({
  profile,
  locale,
}: {
  profile: ProfileInput;
  locale: Locale;
}) {
  const [home, nav] = await Promise.all([
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  const name = local(profile.name, locale);
  const location = local(profile.location, locale);
  return (
    <section className="hero wrap">
      <div className="hero-copy">
        <p className="eyebrow">
          <span className="status-dot" />
          {local(profile.title, locale)}
        </p>
        <h1>{local(profile.headline, locale) || name}</h1>
        {local(profile.intro, locale) && (
          <p className="hero-intro">{local(profile.intro, locale)}</p>
        )}
        <div className="hero-actions">
          <Link href="/projects" locale={locale} className="button primary">
            {home("viewProjects")} <ArrowRight size={19} aria-hidden />
          </Link>
          <a className="button" href="/cv" download="Resume.pdf">
            <ArrowDownToLine size={17} aria-hidden />
            {nav("cv")}
          </a>
          <Link href="/contact" locale={locale} className="text-link">
            {nav("contact")}
            <ArrowUpRight size={15} aria-hidden />
          </Link>
        </div>
        <Socials profile={profile} locale={locale} />
      </div>
      <figure className="portrait">
        <div className="portrait-image">
          {profile.photo ? (
            <Image
              src={`/api/media/${profile.photo}`}
              alt={name}
              unoptimized
              width={660}
              height={660}
              loading="eager"
              fetchPriority="high"
            />
          ) : (
            <Image
              src={portrait}
              alt={name}
              sizes="(min-width: 1920px) 520px, (max-width: 760px) 88vw, 380px"
              loading="eager"
              fetchPriority="high"
            />
          )}
        </div>
        <figcaption>
          <strong>{name}</strong>
          {location && (
            <span>
              <MapPin size={14} aria-hidden />
              {location}
            </span>
          )}
        </figcaption>
      </figure>
    </section>
  );
}
export function SectionHeading({
  title,
  link,
}: {
  title: string;
  link?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {link}
    </div>
  );
}
export async function ProjectGrid({
  projects,
  locale,
  catalog = false,
}: {
  projects: ProjectCard[];
  locale: Locale;
  catalog?: boolean;
}) {
  const phase = await getTranslations({ locale, namespace: "phase" });
  const kind = await getTranslations({ locale, namespace: "kind" });
  const format = await getTranslations({ locale, namespace: "format" });
  const project = await getTranslations({ locale, namespace: "project" });
  const Heading = catalog ? "h2" : "h3";
  return (
    <div className="project-grid">
      {projects.map((item, index) => (
        <article className="project-card" key={item.slug}>
          <Link
            href={`/projects/${item.slug}`}
            locale={locale}
            className="project-link"
          >
            <div className="project-art">
              {item.cover ? (
                <ManagedImage
                  {...item.cover}
                  sizes={catalog ? cardSizes : featuredSizes}
                  priority={catalog && index === 0}
                />
              ) : (
                <Code2 size={44} aria-hidden />
              )}
            </div>
            <div className="project-copy">
              <div className="project-meta">
                {[
                  item.category,
                  item.kind !== "unspecified" && kind(item.kind),
                  item.phase !== "unspecified" && phase(item.phase),
                  ...item.formats.map((value) => format(value)),
                  item.legacy && project("legacy"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
              <Heading className="project-card-title">
                {item.title}
                <ArrowUpRight size={19} aria-hidden />
              </Heading>
              {item.summary && <p>{item.summary}</p>}
              <Tags values={item.technologies} />
            </div>
          </Link>
        </article>
      ))}
    </div>
  );
}
export function Tags({ values }: { values: string[] }) {
  return (
    values.length > 0 && (
      <ul className="tags">
        {values.map((value) => (
          <li key={value}>{value}</li>
        ))}
      </ul>
    )
  );
}
export function monthLabel(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(language[locale], {
    year: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}-01T00:00:00Z`));
}
export async function Timeline({
  locale,
  compact = false,
}: {
  locale: Locale;
  compact?: boolean;
}) {
  const [experience, text] = await Promise.all([
    publicExperience(),
    getTranslations({ locale, namespace: "experience" }),
  ]);
  if (!experience.length) return <p className="muted">{text("empty")}</p>;
  return (
    <ol className="timeline">
      {(compact ? experience.slice(0, 3) : experience).map((item) => (
        <li key={item.id}>
          <div className="timeline-date">
            {item.start && (
              <time dateTime={item.start}>
                {monthLabel(item.start, locale)}
              </time>
            )}
            {item.start && " – "}
            {item.end ? (
              <time dateTime={item.end}>{monthLabel(item.end, locale)}</time>
            ) : item.start ? (
              text("present")
            ) : (
              ""
            )}
          </div>
          <div>
            <h3>{item.company}</h3>
            <p className="timeline-role">{local(item.role, locale)}</p>
            <p>{local(item.description, locale)}</p>
            {!compact && local(item.responsibilities, locale) && (
              <p>
                <strong>{text("responsibilities")}</strong>{" "}
                {local(item.responsibilities, locale)}
              </p>
            )}
            {!compact && local(item.achievements, locale) && (
              <p>
                <strong>{text("achievements")}</strong>{" "}
                {local(item.achievements, locale)}
              </p>
            )}
            <Tags values={item.tech} />
          </div>
        </li>
      ))}
    </ol>
  );
}
export async function Expertise({ locale }: { locale: Locale }) {
  const groups = await publicSkills(locale);
  return (
    <div className="expertise-grid">
      {groups.map((group, index) => (
        <section className="expertise-card" key={group.name + index}>
          <h3>{group.name}</h3>
          <ul className="tags">
            {group.skills.map(({ label, icon }, skillIndex) => {
              const Icon = icons[icon as keyof typeof icons];
              return (
                <li key={label + skillIndex}>
                  {Icon && <Icon size={13} aria-hidden />}
                  {label}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

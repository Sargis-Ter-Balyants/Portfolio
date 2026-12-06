import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { connect } from "@/lib/db";
import { Audit, Contact, Project, Settings } from "@/lib/models";
import { AdminHeading } from "@/components/admin/heading";
import { isHttpUrl, local } from "@/lib/content";

export default async function Overview() {
  await requireAdmin();
  await connect();
  const [
    total,
    published,
    drafts,
    archived,
    featured,
    unread,
    recent,
    audit,
    settings,
  ] = await Promise.all([
    Project.countDocuments(),
    Project.countDocuments({ status: "published" }),
    Project.countDocuments({ status: "draft" }),
    Project.countDocuments({ status: "archived" }),
    Project.countDocuments({ status: "published", featured: true }),
    Contact.countDocuments({ status: "unread" }),
    Project.find()
      .select("title updatedAt status")
      .sort({ updatedAt: -1, _id: -1 })
      .limit(6)
      .lean(),
    Audit.find().sort({ at: -1 }).select("action entity at").limit(6).lean(),
    Settings.findOne({ singleton: "site" }).select("analytics").lean(),
  ]);
  const metrics = [
    ["Projects", total, "/admin/projects"],
    ["Published", published, "/admin/projects?status=published"],
    ["Drafts", drafts, "/admin/projects?status=draft"],
    ["Archived", archived, "/admin/projects?status=archived"],
    [
      "Featured and published",
      featured,
      "/admin/projects?status=published&featured=1",
    ],
    ["Unread messages", unread, "/admin/inbox?status=unread"],
  ] as const;
  const analytics = process.env.VERCEL_ANALYTICS_DASHBOARD_URL;
  return (
    <>
      <AdminHeading
        title="Overview"
        actions={
          <div className="admin-actions">
            <Link className="button primary" href="/admin/projects/new">
              New project
            </Link>
            <Link className="button" href="/admin/media">
              Upload media
            </Link>
          </div>
        }
      />
      <div className="metric-grid">
        {metrics.map(([label, number, href]) => (
          <Link className="panel metric" key={label} href={href}>
            <span>{label}</span>
            <strong>{number}</strong>
          </Link>
        ))}
      </div>
      <div className="admin-columns">
        <section className="panel admin-panel">
          <h2>Recently updated projects</h2>
          {recent.length ? (
            <ul className="activity-list">
              {recent.map((project) => (
                <li key={String(project._id)}>
                  <Link href={`/admin/projects/${project._id}`}>
                    {local(project.title, "en")}
                  </Link>
                  <span>
                    {project.status} ·{" "}
                    {project.updatedAt.toISOString().slice(0, 10)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No projects yet.</p>
          )}
        </section>
        <section className="panel admin-panel">
          <h2>Recent activity</h2>
          {audit.length ? (
            <ul className="activity-list">
              {audit.map((event) => (
                <li key={String(event._id)}>
                  <span>
                    {event.action} · {event.entity}
                  </span>
                  <span>{event.at.toISOString().slice(0, 10)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No changes recorded yet.</p>
          )}
        </section>
      </div>
      <section className="panel admin-panel">
        <h2>Traffic analytics</h2>
        {settings?.analytics === "vercel" &&
        analytics &&
        isHttpUrl(analytics) ? (
          <a className="text-link" href={analytics}>
            Open Vercel Analytics
          </a>
        ) : (
          <p className="muted">
            Configure a Vercel Analytics dashboard to view traffic.
          </p>
        )}
      </section>
    </>
  );
}

import Image from "next/image";
import Link from "next/link";
import { z } from "zod";
import { AdminHeading } from "@/components/admin/heading";
import { OperationButton } from "@/components/admin/operation";
import { Upload } from "@/components/admin/upload";
import { runOperation } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { connect } from "@/lib/db";
import { Media } from "@/lib/models";
import { local } from "@/lib/content";
import { escapeRegex } from "@/lib/public-data";

export default async function Library({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await requireAdmin();
  await connect();
  const { q, page } = z
    .object({
      q: z.string().trim().max(100).catch(""),
      page: z.coerce.number().int().min(1).max(1000).catch(1),
    })
    .parse(await searchParams);
  const query = {
    retired: false,
    ...(q ? { label: new RegExp(escapeRegex(q), "iu") } : {}),
  };
  const [assets, total, replace] = await Promise.all([
    Media.find(query)
      .select("label alt bytes width height mime")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * 20)
      .limit(20)
      .lean(),
    Media.countDocuments(query),
    Media.find({ retired: false })
      .select("label mime")
      .sort({ label: 1, _id: 1 })
      .lean(),
  ]);
  const pages = Math.max(1, Math.ceil(total / 20));
  const url = (page: number) =>
    "/admin/media?" + new URLSearchParams({ q, page: String(page) });
  return (
    <>
      <AdminHeading title="Media library" />
      <section className="panel admin-panel">
        <h2>Upload or replace a file</h2>
        <Upload
          assets={replace.map((x) => ({
            id: String(x._id),
            label: x.label + (x.mime === "application/pdf" ? " (PDF)" : ""),
          }))}
        />
      </section>
      <form className="filter-bar" action="/admin/media">
        <label>
          Search assets
          <input name="q" type="search" defaultValue={q} maxLength={100} />
        </label>
        <button className="button" type="submit">
          Search
        </button>
      </form>
      {assets.length ? (
        <div className="media-grid">
          {assets.map((asset) => {
            const src = `/api/media/${asset._id}?preview=1`;
            return (
              <article key={src} className="panel media-card">
                {asset.mime === "image/webp" ? (
                  <Image
                    src={src}
                    width={asset.width ?? 800}
                    height={asset.height ?? 450}
                    alt={local(asset.alt, "en")}
                    unoptimized
                  />
                ) : (
                  <a href={src} className="text-link">
                    Download PDF
                  </a>
                )}
                <h3>{asset.label}</h3>
                <p className="muted">
                  {asset.width && asset.height
                    ? `${asset.width} × ${asset.height} · `
                    : ""}
                  {Math.ceil(asset.bytes / 1024)} KB
                </p>
                {local(asset.alt, "en") && <p>{local(asset.alt, "en")}</p>}
                <code>{`/api/media/${asset._id}`}</code>
                <OperationButton
                  label="Delete file"
                  destructive
                  action={runOperation.bind(
                    null,
                    "media",
                    String(asset._id),
                    "delete",
                  )}
                />
              </article>
            );
          })}
        </div>
      ) : (
        <p className="empty-state">No matching files.</p>
      )}
      {(pages > 1 || page > 1) && (
        <nav aria-label="Pagination" className="pagination">
          {page > 1 && (
            <Link className="button" href={url(Math.min(page - 1, pages))}>
              Previous
            </Link>
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link className="button" href={url(page + 1)}>
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { connect } from "@/lib/db";
import {
  categoriesList,
  projectList,
  type ListedEntity,
} from "@/lib/admin-lists";
import { editors, type EditorKey, type Operation } from "@/lib/admin-service";
import { idType, states } from "@/lib/content";
import { labels, makeForm } from "@/lib/admin-forms";
import { AdminHeading } from "@/components/admin/heading";
import { Editor } from "@/components/admin/editor";
import { OperationButton } from "@/components/admin/operation";
import { BulkProjects } from "@/components/admin/bulk-projects";
import { runOperation, saveEditor } from "@/app/admin/actions";

type Query = Record<string, string | string[] | undefined>;
type Params = { entity: string; id?: string[] };
const labelsByAction: Partial<Record<Operation, string>> = {
  publish: "Publish",
  unpublish: "Unpublish",
  archive: "Archive",
  restore: "Restore as draft",
  duplicate: "Duplicate as draft",
  delete: "Delete",
  "move-up": "Move featured project up",
  "move-down": "Move featured project down",
};

export default async function ContentPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<Query>;
}) {
  await requireAdmin();
  const { entity, id: segments = [] } = await params;
  if (!Object.hasOwn(editors, entity) || segments.length > 1) notFound();
  const key = entity as EditorKey;
  const [id] = segments;
  const singleton = key === "profile" || key === "settings";
  if (
    (singleton && id) ||
    (id && id !== "new" && !idType.safeParse(id).success)
  )
    notFound();
  await connect();
  if (!singleton && !id)
    return <Listing entity={key} query={await searchParams} />;
  const existing = id && id !== "new" ? id : "";
  const result = await makeForm(key, existing);
  if (!result) notFound();
  const href = `/admin/${key}`;
  const project = result.project;
  const projectOps: Operation[] = project
    ? [
        ...(project.status === "published"
          ? ["unpublish" as const]
          : project.status === "archived"
            ? ["restore" as const]
            : ["publish" as const]),
        ...(project.status === "archived" ? [] : ["archive" as const]),
        "feature",
        ...(project.featured ? ["move-up" as const, "move-down" as const] : []),
        "duplicate",
        "delete",
      ]
    : [];
  return (
    <>
      <AdminHeading
        title={
          singleton
            ? labels[key]
            : existing
              ? "Edit " + singular(key)
              : "New " + singular(key)
        }
        parent={singleton ? undefined : { label: labels[key], href }}
        actions={
          project ? (
            <Link
              className="button"
              href={`/admin/preview/${existing}`}
              target="_blank"
              rel="noreferrer"
            >
              Preview project
            </Link>
          ) : undefined
        }
      />
      {project && (
        <section className="panel admin-panel">
          <h2>Project actions</h2>
          <div className="admin-actions">
            {projectOps.map((operation) => (
              <OperationButton
                key={operation}
                destructive={operation === "delete"}
                label={
                  operation === "feature"
                    ? project.featured
                      ? "Remove from featured"
                      : "Feature project"
                    : (labelsByAction[operation] ?? operation)
                }
                action={runOperation.bind(
                  null,
                  "projects",
                  existing,
                  operation,
                )}
              />
            ))}
          </div>
        </section>
      )}
      <Editor
        key={`${key}:${id}`}
        action={saveEditor.bind(null, key, existing, project?.revision ?? 0)}
        sections={result.form}
        initial={result.initial}
        project={key === "projects"}
        existingDraft={project?.status === "draft"}
      />
      {!singleton && existing && !project && (
        <section className="panel admin-panel">
          <h2>Delete record</h2>
          <OperationButton
            label="Delete"
            destructive
            action={runOperation.bind(null, key, existing, "delete")}
          />
        </section>
      )}
    </>
  );
}

function singular(key: EditorKey) {
  const words: Partial<Record<EditorKey, string>> = {
    projects: "project",
    categories: "category",
    technologies: "technology",
    experience: "experience",
    skills: "skill",
    "skill-groups": "skill category",
  };
  return words[key] ?? labels[key];
}
async function Listing({
  entity,
  query,
}: {
  entity: ListedEntity;
  query: Query;
}) {
  const projects = entity === "projects";
  const listing = projects
    ? await projectList(query)
    : await categoriesList(entity, query);
  const href = `/admin/${entity}`;
  const pageUrl = (page: number) =>
    href +
    "?" +
    new URLSearchParams([
      ["q", listing.q],
      ["status", projects ? listing.status : ""],
      ["featured", projects && listing.featured ? "1" : ""],
      ["page", String(page)],
    ]);
  const table = (
    <div className="panel admin-table">
      <table>
        <thead>
          <tr>
            {projects && <th scope="col">Select</th>}
            <th scope="col">Name</th>
            {projects && (
              <>
                <th scope="col">Publication</th>
                <th scope="col">Featured order</th>
                <th scope="col">Updated</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {listing.rows.map((row) => (
            <tr key={row.id}>
              {projects && (
                <td>
                  <input
                    type="checkbox"
                    name="project"
                    value={row.id}
                    aria-label={`Select ${row.name}`}
                  />
                </td>
              )}
              <td>
                <Link href={`${href}/${row.id}`}>{row.name}</Link>
              </td>
              {"status" in row && (
                <>
                  <td>
                    <span
                      className="status-label"
                      data-status={String(row.status)}
                    >
                      {String(row.status)}
                    </span>
                  </td>
                  <td>{"order" in row ? String(row.order ?? "—") : "—"}</td>
                  <td>{"updated" in row ? String(row.updated) : ""}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <>
      <AdminHeading
        title={labels[entity]}
        actions={
          <Link className="button primary" href={`${href}/new`}>
            New {singular(entity)}
          </Link>
        }
      />
      <form className="filter-bar" action={href}>
        <label className="search-field">
          Search
          <input
            type="search"
            name="q"
            maxLength={100}
            defaultValue={listing.q}
          />
        </label>
        {projects && (
          <>
            <label>
              Publication
              <select name="status" defaultValue={listing.status}>
                <option value="">All states</option>
                {states.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Featured
              <select
                name="featured"
                defaultValue={listing.featured ? "1" : ""}
              >
                <option value="">All projects</option>
                <option value="1">Featured</option>
              </select>
            </label>
          </>
        )}
        <button type="submit" className="button">
          Apply
        </button>
      </form>
      {listing.rows.length ? (
        projects ? (
          <BulkProjects>{table}</BulkProjects>
        ) : (
          table
        )
      ) : (
        <p className="empty-state">No matching records.</p>
      )}
      {(listing.pages > 1 || listing.page > 1) && (
        <nav aria-label="Pagination" className="pagination">
          {listing.page > 1 && (
            <Link
              href={pageUrl(Math.min(listing.page - 1, listing.pages))}
              className="button"
            >
              Previous
            </Link>
          )}
          <span>
            Page {listing.page} of {listing.pages}
          </span>
          {listing.page < listing.pages && (
            <Link href={pageUrl(listing.page + 1)} className="button">
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

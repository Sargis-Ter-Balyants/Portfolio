import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeading } from "@/components/admin/heading";
import { OperationButton } from "@/components/admin/operation";
import { runOperation } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { inboxList } from "@/lib/admin-lists";
import { idType } from "@/lib/content";
import { connect } from "@/lib/db";
import { Contact } from "@/lib/models";

const href = "/admin/inbox";
export default async function Inbox({
  params,
  searchParams,
}: {
  params: Promise<{ id?: string[] }>;
  searchParams: Promise<Record<string, string>>;
}) {
  await requireAdmin();
  const { id = [] } = await params;
  if (id.length > 1 || (id[0] && !idType.safeParse(id[0]).success)) notFound();
  await connect();
  if (id[0]) {
    const message = await Contact.findById(id[0]).lean();
    if (!message) notFound();
    const run = runOperation.bind(null, "inbox", id[0]);
    return (
      <>
        <AdminHeading
          title={message.subject}
          parent={{ label: "Inbox", href }}
        />
        <article className="panel admin-panel">
          <p>
            {message.name} &lt;{message.email}&gt;
          </p>
          <p className="muted">
            {message.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC
            · {message.status} · Notification {message.mail}
          </p>
          <p className="message-body">{message.message}</p>
          <div className="admin-actions">
            <a
              className="button primary"
              href={`mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent("Re: " + message.subject)}`}
            >
              Reply by email
            </a>
            <OperationButton
              label={
                message.status === "unread" ? "Mark as read" : "Mark as unread"
              }
              action={run.bind(
                null,
                message.status === "unread" ? "read" : "unread",
              )}
            />
            {message.status !== "archived" && (
              <OperationButton
                label="Archive"
                action={run.bind(null, "archive")}
              />
            )}
            <OperationButton
              label="Delete"
              destructive
              action={run.bind(null, "delete")}
            />
          </div>
        </article>
      </>
    );
  }
  const { q, status, page, pages, messages } = await inboxList(
    await searchParams,
  );
  const url = (page: number) =>
    href + "?" + new URLSearchParams({ q, status, page: String(page) });
  return (
    <>
      <AdminHeading title="Inbox" />
      <form action={href} className="filter-bar">
        <label>
          Search
          <input name="q" type="search" maxLength={100} defaultValue={q} />
        </label>
        <label>
          Status
          <select name="status" defaultValue={status}>
            <option value="">All messages</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <button type="submit" className="button">
          Apply
        </button>
      </form>
      {messages.length ? (
        <div className="panel admin-table">
          <table>
            <thead>
              <tr>
                <th scope="col">Subject</th>
                <th scope="col">Sender</th>
                <th scope="col">Status</th>
                <th scope="col">Received</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((x) => (
                <tr key={String(x._id)}>
                  <td>
                    <Link href={`${href}/${x._id}`}>{x.subject}</Link>
                  </td>
                  <td>{x.name}</td>
                  <td>
                    <span className="status-label" data-status={x.status}>
                      {x.status}
                    </span>
                  </td>
                  <td>{x.createdAt.toISOString().slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-state">No matching messages.</p>
      )}
      {(pages > 1 || page > 1) && (
        <nav className="pagination" aria-label="Pagination">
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

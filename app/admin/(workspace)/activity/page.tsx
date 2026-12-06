import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { connect } from "@/lib/db";
import { Audit } from "@/lib/models";
import { AdminHeading } from "@/components/admin/heading";

export default async function Activity({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAdmin();
  const input = Number((await searchParams).page);
  const page =
    Number.isInteger(input) && input >= 1 ? Math.min(input, 1000) : 1;
  await connect();
  const size = 25;
  const events = await Audit.find()
    .sort({ at: -1, _id: -1 })
    .skip((page - 1) * size)
    .limit(size + 1)
    .select("at action entity target")
    .lean();
  return (
    <>
      <AdminHeading title="Activity history" />
      {events.length ? (
        <div className="panel admin-table">
          <table>
            <thead>
              <tr>
                <th scope="col">Time (UTC)</th>
                <th scope="col">Action</th>
                <th scope="col">Resource</th>
              </tr>
            </thead>
            <tbody>
              {events.slice(0, size).map((event) => (
                <tr key={String(event._id)}>
                  <td>
                    <time dateTime={event.at.toISOString()}>
                      {event.at.toISOString().slice(0, 19).replace("T", " ")}
                    </time>
                  </td>
                  <td>{event.action}</td>
                  <td>
                    {event.entity}
                    {event.action.startsWith("bulk-") &&
                      " · " + event.target.split(",").length + " projects"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-state">No activity on this page.</p>
      )}
      {(page > 1 || events.length > size) && (
        <nav aria-label="Activity pages" className="pagination">
          {page > 1 && (
            <Link className="button" href={`?page=${page - 1}`}>
              Previous
            </Link>
          )}
          <span>Page {page}</span>
          {events.length > size && (
            <Link className="button" href={`?page=${page + 1}`}>
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

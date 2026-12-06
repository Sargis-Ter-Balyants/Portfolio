import Link from "next/link";
import type { ReactNode } from "react";
export function AdminHeading({
  title,
  parent,
  actions,
}: {
  title: string;
  parent?: { label: string; href: string };
  actions?: ReactNode;
}) {
  return (
    <header className="admin-heading">
      <nav aria-label="Breadcrumb">
        <Link href="/admin">Workspace</Link>
        {parent && (
          <>
            {" "}
            / <Link href={parent.href}>{parent.label}</Link>
          </>
        )}{" "}
        / <span aria-current="page">{title}</span>
      </nav>
      <div>
        <h1>{title}</h1>
        {actions}
      </div>
    </header>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import { Sidebar } from "@/components/admin/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function Workspace({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="admin-shell">
      <a className="skip-link" href="#admin-main">
        Skip to content
      </a>
      <Sidebar />
      <div className="admin-body">
        <header className="admin-top">
          <Link href="/en" className="text-link">
            View portfolio
          </Link>
          <ThemeToggle label="Switch color theme" />
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="button small">
              Sign out
            </button>
          </form>
        </header>
        <main id="admin-main" tabIndex={-1} className="admin-main">
          {children}
        </main>
      </div>
    </div>
  );
}

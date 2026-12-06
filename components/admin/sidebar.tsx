"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BriefcaseBusiness,
  Activity,
  FolderOpen,
  House,
  Image,
  Inbox,
  Layers3,
  Settings,
  Tags,
  User,
} from "lucide-react";

const links = [
  ["/admin", "Overview", House],
  ["/admin/projects", "Projects", FolderOpen],
  ["/admin/media", "Media", Image],
  ["/admin/categories", "Categories", Tags],
  ["/admin/technologies", "Technologies", Layers3],
  ["/admin/profile", "Profile", User],
  ["/admin/experience", "Experience", BriefcaseBusiness],
  ["/admin/skill-groups", "Skill categories", Layers3],
  ["/admin/skills", "Skills", Tags],
  ["/admin/inbox", "Inbox", Inbox],
  ["/admin/activity", "Activity history", Activity],
  ["/admin/settings", "Settings", Settings],
] as const;

export function Sidebar() {
  const path = usePathname();
  const active = (href: string) =>
    path === href || (href !== "/admin" && path.startsWith(href + "/"));
  const items = (mobile: boolean) =>
    links.map(([href, label, Icon]) => (
      <Link
        key={href}
        href={href}
        aria-current={active(href) ? "page" : undefined}
        onClick={
          mobile
            ? (event) =>
                event.currentTarget.closest("details")?.removeAttribute("open")
            : undefined
        }
      >
        <Icon size={18} aria-hidden />
        {label}
      </Link>
    ));
  return (
    <aside className="admin-side">
      <Link href="/admin" className="wordmark">
        <span className="monogram" aria-hidden>
          ST
        </span>
        Portfolio workspace
      </Link>
      <nav
        aria-label="Admin navigation"
        className="admin-nav admin-nav-desktop"
      >
        {items(false)}
      </nav>
      <details className="admin-mobile-menu">
        <summary>Workspace navigation</summary>
        <nav aria-label="Admin navigation" className="admin-nav">
          {items(true)}
        </nav>
      </details>
    </aside>
  );
}

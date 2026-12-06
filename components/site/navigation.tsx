"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, Menu, Moon, Sun, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/lib/content";

type Props = {
  locale: Locale;
  name: string;
  items: { href: string; label: string }[];
  labels: {
    cv: string;
    theme: string;
    language: string;
    menu: string;
    close: string;
  };
};
export function Navigation({ locale, name, items, labels }: Props) {
  const path = usePathname();
  const disclosure = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const other = locale === "en" ? "am" : "en";
  useEffect(() => {
    const desktop = matchMedia("(min-width: 900px)");
    const dismiss = () => {
      if (desktop.matches) dialog.current?.close();
    };
    desktop.addEventListener("change", dismiss);
    return () => desktop.removeEventListener("change", dismiss);
  }, []);
  function switchTheme() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = theme;
    document.cookie = `portfolio-theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }
  const links = (mobile = false) =>
    items.map(({ href, label }) => {
      const active =
        href === "/"
          ? path === href
          : path === href || path.startsWith(`${href}/`);
      return (
        <Link
          key={href}
          href={href}
          locale={locale}
          aria-current={active ? "page" : undefined}
          onClick={mobile ? () => dialog.current?.close() : undefined}
        >
          {label}
        </Link>
      );
    });
  return (
    <header className="site-header">
      <div className="wrap nav-inner">
        <Link className="wordmark" href="/" locale={locale}>
          <span className="monogram" aria-hidden>
            ST
          </span>
          <span>{name}</span>
        </Link>
        <nav className="site-nav" aria-label={labels.menu}>
          {links()}
        </nav>
        <div className="nav-actions">
          <Link
            href={path}
            locale={other}
            className="locale-button"
            aria-label={`${labels.language} · ${other === "am" ? "ՀԱՅ (Հայերեն)" : "EN (English)"}`}
            lang={other === "am" ? "hy" : "en"}
            onClick={(event) => {
              if (
                event.ctrlKey ||
                event.metaKey ||
                event.altKey ||
                event.shiftKey ||
                (!location.search && !location.hash)
              )
                return;
              event.preventDefault();
              location.assign(
                event.currentTarget.pathname + location.search + location.hash,
              );
            }}
          >
            {other === "am" ? "ՀԱՅ" : "EN"}
          </Link>
          <button
            className="icon-button theme-button"
            type="button"
            aria-label={labels.theme}
            onClick={switchTheme}
          >
            <Sun className="sun" size={19} aria-hidden />
            <Moon className="moon" size={19} aria-hidden />
          </button>
          <a className="button small nav-cv" href="/cv" download="Resume.pdf">
            <ArrowDownToLine size={16} aria-hidden />
            {labels.cv}
          </a>
          <button
            ref={disclosure}
            type="button"
            className="icon-button menu-button"
            aria-label={labels.menu}
            aria-controls="mobile-navigation"
            aria-expanded={open}
            onClick={() => {
              dialog.current?.showModal();
              setOpen(true);
            }}
          >
            <Menu size={22} aria-hidden />
          </button>
        </div>
        <dialog
          id="mobile-navigation"
          ref={dialog}
          className="mobile-dialog"
          aria-label={labels.menu}
          onClose={() => {
            setOpen(false);
            if (disclosure.current?.getClientRects().length)
              disclosure.current.focus();
          }}
        >
          <div className="mobile-head">
            <span>{labels.menu}</span>
            <button
              type="button"
              className="icon-button"
              onClick={() => dialog.current?.close()}
              aria-label={labels.close}
            >
              <X size={22} aria-hidden />
            </button>
          </div>
          <nav className="mobile-links" aria-label={labels.menu}>
            {links(true)}
          </nav>
          <a className="button" href="/cv" download="Resume.pdf">
            <ArrowDownToLine size={16} aria-hidden />
            {labels.cv}
          </a>
        </dialog>
      </div>
    </header>
  );
}

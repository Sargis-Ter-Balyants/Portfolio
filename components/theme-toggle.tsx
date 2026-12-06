"use client";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({ label }: { label: string }) {
  function change() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = theme;
    document.cookie = `portfolio-theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }
  return (
    <button
      className="icon-button theme-button"
      type="button"
      aria-label={label}
      onClick={change}
    >
      <Sun className="sun" size={19} aria-hidden />
      <Moon className="moon" size={19} aria-hidden />
    </button>
  );
}

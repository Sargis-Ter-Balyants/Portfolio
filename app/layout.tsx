import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import "@fontsource-variable/geist";
import "@fontsource/noto-sans-armenian/armenian-400.css";
import "@fontsource/noto-sans-armenian/armenian-600.css";
import "@fontsource/noto-sans-armenian/armenian-700.css";
import "./styles.css";
import { siteContent } from "@/lib/public-data";
import { reportError } from "@/lib/log";
export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [head, jar, site] = await Promise.all([
    headers(),
    cookies(),
    siteContent().catch((error: unknown) => {
      reportError("site_config_unavailable", error);
      return null;
    }),
  ]);
  const preference = jar.get("portfolio-theme")?.value;
  const theme =
    preference === "light" || preference === "dark"
      ? preference
      : (site?.settings.defaultTheme ?? "dark");
  return (
    <html
      lang={head.get("x-portfolio-locale") === "am" ? "hy" : "en"}
      data-theme={theme}
    >
      <body>{children}</body>
    </html>
  );
}

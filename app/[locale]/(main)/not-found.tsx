import Link from "next/link";
import { headers } from "next/headers";
import en from "@/messages/en.json";
import am from "@/messages/am.json";
export default async function NotFound() {
  const locale =
    (await headers()).get("x-portfolio-locale") === "am" ? "am" : "en";
  const t = locale === "am" ? am : en;
  return (
    <section className="wrap content-page">
      <h1>{t.common.missing}</h1>
      <p>{t.common.missingBody}</p>
      <Link className="button" href={`/${locale}`}>
        {t.nav.home}
      </Link>
    </section>
  );
}

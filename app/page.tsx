import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { localeType } from "@/lib/content";
import { siteContent } from "@/lib/public-data";
export default async function Index() {
  const [jar, site] = await Promise.all([
    cookies(),
    siteContent().catch(() => null),
  ]);
  const locale = localeType.safeParse(jar.get("NEXT_LOCALE")?.value);
  redirect(
    `/${locale.success ? locale.data : (site?.settings.defaultLocale ?? "en")}`,
  );
}

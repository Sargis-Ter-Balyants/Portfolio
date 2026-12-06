import "server-only";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { localeType } from "./content";
export async function pageLocale(params: Promise<{ locale: string }>) {
  const result = localeType.safeParse((await params).locale);
  if (!result.success) notFound();
  setRequestLocale(result.data);
  return result.data;
}
export type LocaleProps = { params: Promise<{ locale: string }> };

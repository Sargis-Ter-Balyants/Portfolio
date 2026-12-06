"use client";
import { useParams } from "next/navigation";
import en from "@/messages/en.json";
import am from "@/messages/am.json";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useParams().locale === "am" ? am.common : en.common;
  return (
    <section className="wrap content-page">
      <h1>{t.error}</h1>
      <p>{t.unavailable}</p>
      <button className="button" onClick={reset}>
        {t.retry}
      </button>
    </section>
  );
}

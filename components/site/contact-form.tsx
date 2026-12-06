"use client";
import { useRef, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import type en from "@/messages/en.json";

const fields = ["name", "email", "subject", "message"] as const;
export function ContactForm({ labels }: { labels: typeof en.contact }) {
  const current = useRef<{ payload: string; id: string } | null>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<
    "" | "sent" | "invalid" | "limited" | "retry" | "disabled"
  >("");
  const [invalid, setInvalid] = useState<string[]>([]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    const payload = JSON.stringify(body);
    if (current.current?.payload !== payload)
      current.current = { payload, id: crypto.randomUUID() };
    busy.current = true;
    setPending(true);
    setStatus("");
    setInvalid([]);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, requestId: current.current.id }),
      });
      if (response.ok) {
        form.reset();
        current.current = null;
        setStatus("sent");
      } else if (response.status === 422) {
        const result = (await response.json()) as { fields?: string[] };
        setInvalid(result.fields ?? []);
        setStatus("invalid");
        const control = form.elements.namedItem(result.fields?.[0] ?? "");
        if (control instanceof HTMLElement) control.focus();
      } else {
        setStatus(
          response.status === 429
            ? "limited"
            : response.status === 403
              ? "disabled"
              : "retry",
        );
      }
    } catch {
      setStatus("retry");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const fieldProps = (key: (typeof fields)[number]) => ({
    name: key,
    id: `contact-${key}`,
    required: true,
    "aria-invalid": invalid.includes(key) || undefined,
    "aria-describedby": invalid.includes(key) ? `error-${key}` : undefined,
  });
  return (
    <form className="contact-form panel" onSubmit={submit} aria-busy={pending}>
      <div className="contact-fields">
        {fields.map((key) => (
          <div
            key={key}
            className={key === "message" || key === "subject" ? "span-all" : ""}
          >
            <label htmlFor={`contact-${key}`}>{labels[key]}</label>
            {key === "message" ? (
              <textarea
                {...fieldProps(key)}
                rows={7}
                minLength={10}
                maxLength={5000}
              />
            ) : (
              <input
                {...fieldProps(key)}
                type={key === "email" ? "email" : "text"}
                autoComplete={key === "subject" ? "off" : key}
                minLength={key === "subject" ? 3 : 2}
                maxLength={key === "email" ? 254 : 180}
              />
            )}
            {invalid.includes(key) && (
              <p className="field-error" id={`error-${key}`}>
                {labels.field}
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="honeypot" aria-hidden>
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p className="muted">{labels.privacy}</p>
      <button type="submit" disabled={pending} className="button primary">
        {pending ? labels.sending : labels.send}
        <ArrowRight size={17} aria-hidden />
      </button>
      <p
        className={status === "sent" ? "success-text" : "field-error"}
        role="status"
      >
        {status ? labels[status] : ""}
      </p>
    </form>
  );
}

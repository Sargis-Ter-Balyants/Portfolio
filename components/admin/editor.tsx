"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from "lucide-react";
import { blank, linkKinds, publicationGaps, slugType } from "@/lib/content";
import type {
  EditSection,
  EditorValue,
  Field,
  FormState,
  LinkValue,
  Option,
} from "@/lib/admin-types";

type Data = Record<string, EditorValue>;
type Action = (previous: FormState, data: FormData) => Promise<FormState>;

function buildPayload(values: Data) {
  const result: Record<string, EditorValue | Data> = {};
  for (const [name, value] of Object.entries(values)) {
    const [group, field] = name.split(".");
    if (!field) result[group] = value;
    else {
      const entry = (result[group] ??= {}) as Data;
      entry[field] = value;
    }
  }
  return JSON.stringify(result);
}

export function Editor({
  action,
  sections,
  initial,
  project,
  existingDraft,
}: {
  action: Action;
  sections: EditSection[];
  initial: Data;
  project?: boolean;
  existingDraft?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const [values, setValues] = useState(initial);
  const [lastServerValues, setLastServerValues] = useState(initial);
  const [baseline, setBaseline] = useState(() => buildPayload(initial));
  const [autosave, setAutosave] = useState(false);
  const submitted = useRef(baseline);
  const autoButton = useRef<HTMLButtonElement>(null);
  const lastAttempt = useRef("");
  const form = useRef<HTMLFormElement>(null);
  const payload = buildPayload(values);
  const dirty = baseline !== payload;
  const gaps = project
    ? publicationGaps({
        title: values.title as ReturnType<typeof blank>,
        summary: values.summary as ReturnType<typeof blank>,
      })
    : [];

  if (buildPayload(lastServerValues) !== buildPayload(initial)) {
    setLastServerValues(initial);
    setBaseline(buildPayload(initial));
    setValues(
      Object.fromEntries(
        Object.entries(initial).map(([name, value]) => {
          const unchanged =
            JSON.stringify(lastServerValues[name]) ===
            JSON.stringify(values[name]);
          return [name, unchanged ? value : values[name]];
        }),
      ),
    );
  }

  useEffect(() => {
    if (!state.saved) return;
    // A successful response establishes the server's last saved revision.
    setBaseline(submitted.current);
  }, [state.saved]);

  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const follow = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !anchor ||
        anchor.getAttribute("target") === "_blank" ||
        anchor.getAttribute("href")?.startsWith("#")
      )
        return;
      if (!confirm("Leave this page and discard your unsaved changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", follow, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", follow, true);
    };
  }, [dirty]);

  useEffect(() => {
    const invalid = form.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    if (invalid) invalid.focus();
  }, [state]);

  useEffect(() => {
    if (
      !existingDraft ||
      !autosave ||
      !dirty ||
      pending ||
      values.status !== "draft" ||
      !slugType.safeParse(values.slug).success ||
      lastAttempt.current === payload
    )
      return;
    const title = values.title as ReturnType<typeof blank>;
    if (!title.en.trim() && !title.am.trim()) return;
    const timer = window.setTimeout(() => {
      if (!autoButton.current || !form.current?.checkValidity()) return;
      lastAttempt.current = payload;
      form.current.requestSubmit(autoButton.current);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [
    existingDraft,
    autosave,
    dirty,
    pending,
    payload,
    values.slug,
    values.status,
    values.title,
  ]);

  return (
    <form
      ref={form}
      action={submit}
      className="cms-editor"
      onSubmit={() => {
        submitted.current = payload;
      }}
    >
      <input type="hidden" name="data" value={payload} />
      {project && (
        <section
          className="panel editor-progress"
          aria-labelledby="project-readiness"
        >
          <h2 id="project-readiness">Publication readiness</h2>
          <p>
            {gaps.length
              ? "Missing " + gaps.map(({ label }) => label).join(", ") + "."
              : "English and Armenian titles and summaries are complete."}
          </p>
          {existingDraft && (
            <label>
              <input
                type="checkbox"
                checked={autosave}
                onChange={(event) => setAutosave(event.target.checked)}
              />{" "}
              Automatically save this draft
            </label>
          )}
        </section>
      )}
      {sections.map(({ title, fields }) => (
        <fieldset
          className="panel editor-section"
          disabled={pending}
          key={title}
        >
          <legend>{title}</legend>
          <div className="editor-fields">
            {fields.map((field) => (
              <Control
                key={field.name}
                field={field}
                value={values[field.name]}
                errors={state.errors ?? {}}
                change={(value) =>
                  setValues((current) => ({ ...current, [field.name]: value }))
                }
              />
            ))}
          </div>
        </fieldset>
      ))}
      <div className="editor-toolbar">
        {existingDraft && (
          <button
            ref={autoButton}
            type="submit"
            name="intent"
            value="autosave"
            hidden
            tabIndex={-1}
          >
            Save draft automatically
          </button>
        )}
        <button type="submit" disabled={pending} className="button primary">
          {pending ? "Saving…" : "Save changes"}
        </button>
        <span
          aria-live="polite"
          className={
            state.ok && !dirty
              ? "success-text"
              : !state.ok
                ? "field-error"
                : "muted"
          }
        >
          {pending
            ? ""
            : state.ok && dirty
              ? "Unsaved changes"
              : state.message || (dirty ? "Unsaved changes" : "")}
        </span>
      </div>
    </form>
  );
}

function Control({
  field,
  value,
  change,
  errors,
}: {
  field: Field;
  value?: EditorValue;
  change: (value: EditorValue) => void;
  errors: Record<string, string>;
}) {
  const id = useId();
  const error = errors[field.name];
  const type = field.type ?? "text";
  const invalid = (err?: string, suffix = "") => ({
    "aria-invalid": Boolean(err) || undefined,
    "aria-describedby": err ? `${id}${suffix}-error` : undefined,
  });
  const msg = (err?: string, suffix = "") =>
    err && (
      <p className="field-error" id={`${id}${suffix}-error`}>
        {err}
      </p>
    );
  if (type === "localized" || type === "localized-long") {
    const pair = (value || blank()) as ReturnType<typeof blank>;
    return (
      <fieldset className="localized-field span-all">
        <legend>{field.label}</legend>
        {(["en", "am"] as const).map((language) => {
          const suffix = `-${language}`,
            issue = errors[`${field.name}.${language}`];
          const props = {
            id: id + suffix,
            value: pair[language],
            lang: language === "am" ? "hy" : "en",
            ...invalid(issue, suffix),
            onChange: (
              event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
            ) => change({ ...pair, [language]: event.target.value }),
          };
          return (
            <div key={language}>
              <label htmlFor={props.id}>
                {language === "en" ? "English" : "Armenian"}
              </label>
              {type === "localized-long" ? (
                <textarea {...props} rows={4} />
              ) : (
                <input {...props} />
              )}
              {!pair[language] && (
                <small className="muted">Translation missing</small>
              )}
              {msg(issue, suffix)}
            </div>
          );
        })}
        {field.note && <small className="muted span-all">{field.note}</small>}
        {msg(error)}
      </fieldset>
    );
  }
  if (type === "gallery" || type === "links" || type === "many") {
    const selected = Array.isArray(value) ? value : [];
    return (
      <fieldset className="span-all">
        <legend>{field.label}</legend>
        {field.note && <p className="muted">{field.note}</p>}
        {type === "gallery" ? (
          <Gallery
            id={id}
            selected={selected as string[]}
            options={field.options ?? []}
            change={change}
          />
        ) : type === "many" ? (
          <div className="option-grid">
            {field.options?.map((option) => (
              <label key={option.value}>
                <input
                  type="checkbox"
                  checked={(selected as string[]).includes(option.value)}
                  onChange={(event) =>
                    change(
                      event.target.checked
                        ? [...(selected as string[]), option.value]
                        : (selected as string[]).filter(
                            (item) => item !== option.value,
                          ),
                    )
                  }
                />
                {option.label}
              </label>
            ))}
          </div>
        ) : (
          <Links
            inputId={id}
            values={selected as LinkValue[]}
            change={change}
            errors={errors}
            field={field.name}
          />
        )}
        {msg(error)}
      </fieldset>
    );
  }
  return (
    <div className={type === "textarea" ? "span-all" : undefined}>
      <label htmlFor={id}>{field.label}</label>
      {type === "check" ? (
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => change(event.target.checked)}
        />
      ) : type === "select" ? (
        <select
          id={id}
          value={String(value ?? "")}
          {...invalid(error)}
          required={field.required}
          onChange={(event) => change(event.target.value)}
        >
          {!field.required && <option value="">None</option>}
          {field.options?.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea
          id={id}
          value={String(value ?? "")}
          {...invalid(error)}
          onChange={(event) => change(event.target.value)}
          rows={4}
        />
      ) : (
        <input
          id={id}
          type={type}
          value={String(value ?? "")}
          {...invalid(error)}
          required={field.required}
          min={type === "number" ? 0 : undefined}
          max={type === "number" ? 99999 : undefined}
          onChange={(event) =>
            change(
              type === "number"
                ? Number(event.target.value)
                : event.target.value,
            )
          }
        />
      )}
      {field.note && <small className="muted">{field.note}</small>}
      {msg(error)}
    </div>
  );
}

function Gallery({
  id,
  selected,
  options,
  change,
}: {
  id: string;
  selected: string[];
  options: Option[];
  change: (value: string[]) => void;
}) {
  const [status, setStatus] = useState("");
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || to >= selected.length || from === to) return;
    const list = [...selected];
    list.splice(to, 0, ...list.splice(from, 1));
    change(list);
    setStatus(`Image moved to position ${to + 1}.`);
  }
  return (
    <>
      <label htmlFor={id}>Add existing image</label>
      <select
        id={id}
        value=""
        onChange={(event) => {
          if (event.target.value) change([...selected, event.target.value]);
        }}
      >
        <option value="">Choose an image</option>
        {options
          .filter((x) => !selected.includes(x.value))
          .map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
      </select>
      <ol className="ordered-assets">
        {selected.map((asset, index) => (
          <li
            key={asset}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData("text/plain", asset);
              event.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              move(
                selected.indexOf(event.dataTransfer.getData("text/plain")),
                index,
              );
            }}
          >
            <GripVertical size={17} aria-hidden />
            <span>
              {options.find((option) => option.value === asset)?.label ?? asset}
            </span>
            <button
              type="button"
              className="icon-button"
              onClick={() => move(index, index - 1)}
              disabled={!index}
              aria-label="Move image up"
            >
              <ArrowUp size={16} aria-hidden />
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => move(index, index + 1)}
              disabled={index === selected.length - 1}
              aria-label="Move image down"
            >
              <ArrowDown size={16} aria-hidden />
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => change(selected.filter((x) => x !== asset))}
              aria-label="Remove image"
            >
              <X size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      <p className="muted" role="status">
        {status}
      </p>
    </>
  );
}

function Links({
  inputId,
  values,
  change,
  errors,
  field,
}: {
  inputId: string;
  values: LinkValue[];
  change: (value: LinkValue[]) => void;
  errors: Record<string, string>;
  field: string;
}) {
  function update(index: number, value: LinkValue) {
    change(values.map((item, pos) => (pos === index ? value : item)));
  }
  return (
    <div className="link-editor">
      {values.map((value, index) => {
        const id = `${inputId}-link-${index}`,
          error = errors[`${field}.${index}.url`];
        return (
          <fieldset key={index} className="link-fields">
            <legend>Link {index + 1}</legend>
            <label htmlFor={id + "-url"}>URL</label>
            <input
              id={id + "-url"}
              type="url"
              required
              value={value.url}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? id + "-error" : undefined}
              onChange={(event) =>
                update(index, { ...value, url: event.target.value })
              }
            />
            {error && (
              <p id={id + "-error"} className="field-error">
                {error}
              </p>
            )}
            <label>
              Type
              <select
                value={value.kind}
                onChange={(event) =>
                  update(index, { ...value, kind: event.target.value })
                }
              >
                {linkKinds.map((kind) => (
                  <option key={kind}>{kind}</option>
                ))}
              </select>
            </label>
            <label>
              English label
              <input
                value={value.label.en}
                onChange={(event) =>
                  update(index, {
                    ...value,
                    label: { ...value.label, en: event.target.value },
                  })
                }
              />
            </label>
            <label>
              Armenian label
              <input
                value={value.label.am}
                lang="hy"
                onChange={(event) =>
                  update(index, {
                    ...value,
                    label: { ...value.label, am: event.target.value },
                  })
                }
              />
            </label>
            <button
              type="button"
              className="button"
              onClick={() => change(values.filter((_, pos) => index !== pos))}
            >
              Remove link
            </button>
          </fieldset>
        );
      })}
      <button
        type="button"
        className="button"
        onClick={() =>
          change([...values, { kind: "website", label: blank(), url: "" }])
        }
      >
        <Plus size={16} aria-hidden />
        Add link
      </button>
    </div>
  );
}

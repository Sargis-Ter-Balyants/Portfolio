"use client";

import { useActionState, useState, type ReactNode } from "react";
import { runBulkProjects } from "@/app/admin/actions";

export function BulkProjects({ children }: { children: ReactNode }) {
  const [state, submit, pending] = useActionState(runBulkProjects, {});
  const [count, setCount] = useState(0);
  return (
    <form
      action={submit}
      className="bulk-projects"
      onChange={(event) => {
        const checked = event.currentTarget.querySelectorAll(
          'input[name="project"]:checked',
        );
        setCount(checked.length);
      }}
      onSubmit={(event) => {
        const data = new FormData(event.currentTarget);
        if (
          !confirm(
            "Apply " +
              data.get("operation") +
              " to " +
              count +
              " selected projects?",
          )
        )
          event.preventDefault();
        else setCount(0);
      }}
    >
      <div className="panel bulk-toolbar">
        <label>
          Selected projects
          <select name="operation" defaultValue="archive">
            <option value="archive">Archive</option>
            <option value="unpublish">Unpublish</option>
          </select>
        </label>
        <input type="hidden" name="confirmed" value="yes" />
        <button className="button" type="submit" disabled={!count || pending}>
          {pending ? "Applying…" : "Apply to " + count}
        </button>
        <span
          role="status"
          className={state.ok ? "success-text" : "field-error"}
        >
          {state.message}
        </span>
      </div>
      {children}
    </form>
  );
}

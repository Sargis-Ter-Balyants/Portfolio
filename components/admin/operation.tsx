"use client";
import { useActionState, useId, useRef } from "react";
import type { FormState } from "@/lib/admin-types";

export function OperationButton({
  label,
  action,
  destructive = false,
}: {
  label: string;
  action: (previous: FormState, data: FormData) => Promise<FormState>;
  destructive?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  if (!destructive)
    return (
      <form action={submit} className="admin-operation">
        <button className="button small" type="submit" disabled={pending}>
          {pending ? "Working…" : label}
        </button>
        {state.message && !state.ok && (
          <span role="status" className="field-error">
            {state.message}
          </span>
        )}
      </form>
    );
  return (
    <div>
      <button
        type="button"
        className="button small danger"
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      <dialog ref={dialog} className="admin-dialog panel" aria-labelledby={id}>
        <h2 id={id}>Confirm deletion</h2>
        <p>This permanently deletes the selected record.</p>
        <form action={submit}>
          <input type="hidden" name="confirmed" value="yes" />
          <div className="admin-actions">
            <button
              type="button"
              className="button"
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button className="button danger" disabled={pending} type="submit">
              {pending ? "Deleting…" : label}
            </button>
          </div>
          {state.message && (
            <p
              role="status"
              className={state.ok ? "success-text" : "field-error"}
            >
              {state.message}
            </p>
          )}
        </form>
      </dialog>
    </div>
  );
}

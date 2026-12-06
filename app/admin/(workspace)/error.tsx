"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="panel admin-panel">
      <h1>Workspace unavailable</h1>
      <p>The database or another required service could not be reached.</p>
      <button className="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}

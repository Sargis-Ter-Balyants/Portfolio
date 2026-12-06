import { redirect } from "next/navigation";
import Link from "next/link";
import { Github } from "lucide-react";
import { adminIdentity, authConfigured } from "@/lib/auth";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [owner, query] = await Promise.all([adminIdentity(), searchParams]);
  if (owner) redirect("/admin");
  return (
    <main className="admin-login">
      <div className="panel">
        <span className="monogram" aria-hidden>
          ST
        </span>
        <h1>Portfolio workspace</h1>
        {query.error && (
          <p role="alert" className="field-error">
            {query.error === "denied"
              ? "This GitHub account is not authorized."
              : "GitHub sign-in could not be completed. Try again."}
          </p>
        )}
        {authConfigured() ? (
          <form method="post" action="/api/auth/github">
            <button className="button primary" type="submit">
              <Github size={17} aria-hidden />
              Sign in with GitHub
            </button>
          </form>
        ) : (
          <p className="muted">
            Administrator sign-in requires GitHub OAuth and database
            configuration.
          </p>
        )}
        <Link href="/" className="text-link">
          Back to portfolio
        </Link>
      </div>
    </main>
  );
}

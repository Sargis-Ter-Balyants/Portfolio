# Security and credential rotation

Treat all secrets previously in tracked files as exposed. Rotate credentials at the providers before production release.

- Revoke the historical SMTP password or app password. Configure the replacement only through server-side environment variables.
- Rotate MongoDB database users and passwords for every historical connection string associated with `MONGODB_URI`, `MONGODB_URI_LOCAL`, `NETLIFY_MONGODB_URI`, and `REACT_APP_MONGODB_URI`. Check whether multiple strings used the same identity. Revoke old users or remove their access and review provider logs.
- Invalidate the legacy hardcoded JWT signing key anywhere it is still used. This branch removes the old JWT verifier and accepts only opaque session tokens. Review historical admin artifacts for reuse of legacy passwords.
- Create fresh GitHub OAuth and object storage credentials for the new setup. Retain production credentials in the host's secret store.

The historical commit data is preserved. `.env.legacy.local`, when present in the original developer checkout, is an ignored quarantine copy of the previous file. Next.js does not load this filename. Keep access restricted and dispose of it once the rotation inventory has been reconciled.

## Controls

GitHub OAuth uses the authorization-code flow, random state and S256 PKCE with a short-lived HTTP-only cookie. MongoDB atomically consumes the hashed state before exchanging the authorization code. The callback validates the numeric account ID against `ADMIN_GITHUB_ID` using GitHub's authenticated user endpoint. GitHub tokens are used for the identity lookup and are never stored. HTTP-only opaque session cookies last at most eight hours. MongoDB stores hashes, owner ID, expiry and a configured version. Signing out revokes the session record. Bump `ADMIN_SESSION_VERSION` to revoke all sessions or change the configured owner to revoke the previous owner's access. Follow [the rotation checklist](CREDENTIAL_ROTATION.md) for the historical credentials.

If the session database is unavailable during sign-out, the route returns a retryable 503 and preserves the browser cookie until revocation can be confirmed.

Every admin page, mutation, private preview and admin upload checks the session on the server. Admin responses and private media bypass caching. Server actions use Next.js origin validation. Contact, OAuth start, logout, and uploads enforce application origin. The declared trusted IP header must be overwritten by the trusted ingress or removed. With no configured header, a shared bucket protects the origin and can limit concurrent legitimate requests. MongoDB TTL removes old counters, sessions, and messages. Browser responses and structured logs omit request bodies, addresses, credentials, raw errors, and stack traces from ordinary handler failures.

The contact endpoint validates requests, uses per-request idempotency keys, limits body length, stores inquiries before mail delivery, and sends plain-text email using a configured sender and visitor Reply-To. The inbox shows failed notification status and supports manual replies and deletion. Default message retention is 180 days and applies when each message is written. Backups need the same retention policy.

Private S3 objects are never exposed by direct URL or signed URL. Releases must keep bucket public access blocked, restrict storage permissions to the bucket's objects, enable versioning as appropriate, and separate credentials by environment. Images are checked against extension, MIME type and signature before decoding and WebP re-encoding. PDF files are parsed and regenerated from pages after rejecting automatic actions, embedded content, interactive forms and other active features. The user-supplied source CV remains available as a repository asset.

CSP uses per-response script nonces and allows styles needed by Next.js and the built-in layout. Markdown strips raw HTML and renders only HTTP(S) links, fragment links and authorized same-origin project images. A Markdown image needs descriptive alt text and a cover/gallery reference to resolve publicly. Security scanning covers new commits. A historical scan requires triaging the known exposed revisions separately.

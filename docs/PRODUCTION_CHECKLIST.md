# Production checklist

## Verified locally

- The feature work is isolated on `feature/portfolio-v2`. Keep production-branch automatic deployment outside this review.
- Run lint, formatting, TypeScript, unit and integration tests, the production build, browser tests, npm advisories, and the redacted scan. See [release notes](RELEASE_NOTES.md) for results and measurement conditions.
- Verify localized project pages, draft 404s, sitemap transitions, private image variants, invalid OAuth state, replayed state, denied identities, session expiration and logout. Route tests use a controlled GitHub response and an isolated local database.
- Verify that `PORTFOLIO_ENV=preview` or `VERCEL_ENV=preview` suppresses indexing. Preview still needs host-level deployment protection.
- Confirm the owner's preferred CV is present in the release commit and that Armenian content has received a final editorial review.

## Owner credentials and service setup

- Complete [credential rotation](CREDENTIAL_ROTATION.md). Use fresh credentials in the hosting provider and operator environment.
- Select an Atlas replica set or a compatible existing replica set. Restrict network access to preview, production, and authorized operators. Create separate database users for runtime read/write, read-only reconciliation, and release provisioning.
- Create a distinct GitHub OAuth app per environment and configure the fixed callback and numeric owner ID. Test the live owner account and a non-owner on protected preview.
- Provision approved private S3-compatible buckets for preview and production. Confirm access blocking, encryption, permissions, versioning, cleanup, and real uploads. Use a private storage identity for application objects.
- Verify the SMTP sender and Reply-To using an approved account. Test failure persistence and a real notification in preview.
- Run a read-only three-way [reconciliation](CONTENT_RECONCILIATION.md) and approve a defined set of candidate draft imports. Back up the old and new databases and object storage.

## Explicit production authorization

1. Review a protected preview with equivalent service configuration and independent test records.
2. Approve the release commit, the production database name, migration manifest, target object bucket, and rollback owner.
3. Snapshot the current production database, media, environment variable names, and code revision. Test restoration in an isolated target.
4. Use a provisioning identity to initialize indexes. Apply only the approved production import. Existing admin edits and published content take precedence.
5. Deploy the approved commit with production-specific settings. Verify HTTPS, canonical URL, owner login, content transitions, real media, and contact delivery.
6. Configure approved log drains and public uptime checks. Check route error rates, timeout rates, MongoDB connections, storage requests, and contact delivery. Roll back using [the runbook](ROLLBACK.md) if acceptance checks fail.

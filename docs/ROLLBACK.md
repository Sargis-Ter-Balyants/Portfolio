# Rollback

## Before the change

Record the deployed revision, canonical domain, production and preview environment names, database and bucket identifiers, database snapshot timestamp, S3 object versions, and authorized rollback operator. Capture counts of public projects, drafts, staff configuration, and inbox entries. Restore a representative database snapshot and media objects into an isolated environment. Test owner login, media authorization, legacy URLs, and a project publication transition there.

## Roll back application code

Route traffic to the last verified release of the secured app with matching database and media configuration. If no safe compatible deployment is available, serve a maintenance page. Avoid restoring the historical public registration, unsafe upload endpoints, or revoked credentials. Verify the domain, HTTPS, owner login, public catalog, media, and contacts before ending maintenance.

## Roll back content and storage

1. Pause publishing. Export content and inbox updates that arrived after the selected snapshot so they can be reconciled later.
2. Restore MongoDB and matching S3 versions to clean, separate rollback targets. Avoid dropping or overwriting the original targets while investigating. Recreate only the least-privilege credentials necessary.
3. Check counts, manually maintained records, drafts, published media, CV, and TTL/index definitions on the rollback target. Use read-only reconciliation for verification.
4. Point the verified deployment to the rollback database and bucket after approval. Increase `ADMIN_SESSION_VERSION` if the restored database contains old sessions. Test live owner sign-in, public routes, private-media denial, and contact delivery.
5. Review the saved incremental updates with the owner before reapplying any. Preserve the superseded environment for incident review subject to the retention policy.

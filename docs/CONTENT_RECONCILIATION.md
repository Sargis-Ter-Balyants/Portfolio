# Content reconciliation

The 21 verified public records come from the static export. The legacy production database can contain additional records and different values. Its contents have not been queried by this work. Use an explicitly authorized fresh read-only database account for the legacy `projects` collection and a distinct read-only account for the destination collections.

## Read-only review

```powershell
npm run reconcile
npm run reconcile -- --with-legacy-db --with-destination --check-storage --output=portfolio-reconciliation.json
npm run migrate -- --dry-run --with-legacy-db
```

For the three-way command, set `LEGACY_MONGODB_URI`, `RECONCILIATION_MONGODB_URI`, and the destination's local or private S3 read configuration. Select a fresh report filename. The command uses separate connections with automatic creation and indexing disabled. It emits counts, record identifiers, conflict field names, and IDs eligible for draft import. It omits connection settings, URLs, and image bytes. With `--check-storage` it checks referenced image objects for availability, length, and WebP signature. Without it the report verifies only media metadata and relationships.

The review compares original ID, normalized link, and slug. A duplicate, overlapping identity, or differing value requires owner review. Keep manually edited destination content in place. Transfer trusted missing fields through the editor. A missing or broken image requires a verified replacement. Source identifiers and link aliases can differ, so use the report alongside the actual project metadata.

## Reviewed import

Create a manifest with `sourceRevision` copied from the report and an `approvedIds` array containing only approved candidate draft IDs. Re-run the report if the input changed. A changed revision or a conflicting new destination identity rejects the reviewed import. Existing destination IDs are left intact on rerun. Database-only records enter as drafts, and the CMS requires verified bilingual titles and summaries before publication.

For a local or explicitly approved isolated destination:

```powershell
$env:MIGRATION_TARGET = "portfolio_dev"
npm run migrate -- --apply --with-legacy-db --reviewed=portfolio-approved.json
```

Remote writes require an explicit `--allow-remote-write` flag and a matching `MIGRATION_TARGET`. Pass that flag only after the owner authorizes the specific destination and scheduled change. Take the database and bucket snapshots in [rollback](ROLLBACK.md) before applying. Verify dry-run results and import counts, review drafts, and test public counts after the operation.

The isolated data audit uses a synthetic duplicate, a database-only record, an owner-edited destination, and missing image metadata. Those fixtures verify the workflow and do not represent production contents.

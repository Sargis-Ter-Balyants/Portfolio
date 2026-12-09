# Content migration

The script parses the legacy JavaScript file as a known JSON export without executing it. The 21 bundled records were previously visible irrespective of the legacy active value. The export has one explicit string true and 20 missing values. All bundled records therefore retain public visibility. Optional records found only in the old MongoDB projects collection enter as drafts pending review. The old database model stored creationTime as a duration or descriptive string. That value is preserved without creating fictional dates.

New imports use the owner-supplied AllMighties links and current product screenshots for seven bundled projects. The export retains the original URLs and images for reconciliation. Use the project editor to update links and covers on existing records. Slash-delimited technologies become referenced, deduplicated terms, and equivalent legacy JavaScript, React, and Vue spellings map to consistent names. Categories retain their original labels and gain Armenian translations. Images are decoded, processed into WebP, verified by storage readback, and linked via media IDs. The four initial featured items come from the original catalog. Additional case study text, production classifications, and translated project descriptions can be added in the editor when confirmed.

The refreshed covers in [Projects Preview](../assets/Projects%20Preview) were copied from the AllMighties website repository on 2026-12-08. The paths below are relative to its `public/products` directory.

| Portfolio cover                | AllMighties source                             |
| ------------------------------ | ---------------------------------------------- |
| `canvas-studio.webp`           | `canvas-studio/desktop.webp`                   |
| `pathfinding-playground.webp`  | `pathfinding-playground/desktop.webp`          |
| `visual-sort.webp`             | `visual-sort/desktop-dark.webp`                |
| `asterism-studio.webp`         | `asterism-studio/studio-desktop.webp`          |
| `lightnings-energy-orb.webp`   | `lightnings/energy-orb.webp`                   |
| `mari-kotviks-adventures.webp` | `mari-kotviks-adventures/crystal-caverns.webp` |
| `fathom-circuit.webp`          | `arcade-machine/cabinet-gameplay.webp`         |

The separate AllMighties CMS draft uses `allmighties.webp`, captured from the [AllMighties homepage](https://allmighties.com/) on 2026-12-08.

## Dry run and apply

```powershell
npm run migrate -- --dry-run
$env:MIGRATION_TARGET = "portfolio_dev"
npm run migrate -- --apply
npm run migrate -- --apply
```

The apply command requires `MONGODB_URI` and a separate `MIGRATION_TARGET` matching the database name. Run first against an isolated replica set and storage target. The second execution should report zero imports and the expected existing count. The report includes source and destination counts, duplicate and conflict counts, and row numbers for failures. Legacy ID is the import identity. An unrelated slug collision requires manual review. Existing destination content is preserved. Avoid running concurrent imports or editing referenced taxonomy while the import runs.

To include the historical database, use [the three-way reconciliation workflow](CONTENT_RECONCILIATION.md) with a fresh read-only `LEGACY_MONGODB_URI` and a separate destination connection. A database-assisted apply requires an approved candidate manifest. The application uses `portfolio_projects`, leaving the legacy collection available for inspection and rollback. Remote writes require `--allow-remote-write` and explicit release authorization.

## Back up and restore

Use MongoDB Database Tools or a provider snapshot, targeting the intended database from a secure operator environment. Save the archive encrypted and outside the checkout. Take a matching private bucket snapshot or capture object versions. Record counts and current release ID. Validate recovery by restoring both into empty isolated targets and checking published projects, draft isolation, media, CV, and inbox.

If a rollout fails, switch routing back to the last safe deployment or display a maintenance page. Revert application changes independently of data. Restore matching content and media snapshots to new infrastructure and repoint the application after verification. Preserve post-backup inquiries before switching targets. Avoid bringing back historical insecure endpoints or restoring revoked credentials. Keep the original export until the owner signs off on preservation.

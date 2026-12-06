# Portfolio workspace

- Install with Node.js 24 and `npm ci`. Run the relevant checks in README.md before handing off changes.
- Store local configuration in `.env.local` and update only `.env.example` when adding environment variables. Keep secrets out of logs, fixtures, review output, and commits.
- Use an isolated MongoDB replica set and media directory for development and tests. Publishing or production migration requires the repository owner's explicit approval.
- Keep public projects filtered by publication status. Keep administration, media writes, inbox access, and previews behind server-side authorization.
- Keep English and Armenian UI keys in parity. Use `hy` for HTML language and `am` for the existing URL prefix.
- Preserve source project assets and the CV. Record provenance when adding professional content and leave unsupported details empty.
- Use the migration dry-run before applying. Keep the legacy export outside public imports and builds.

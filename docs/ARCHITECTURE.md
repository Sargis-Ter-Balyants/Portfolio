# Architecture

The Next.js App Router serves public Server Components, route handlers, and the protected workspace. Client components handle the navigation disclosure, theme preference, form state, and interactions. Public layout shares translated control labels with the client. Site settings and profile reads are memoized for a single render. The default theme comes from settings and the visitor's choice is a cookie.

`lib/content.ts` defines strict Zod mutation schemas and localization primitives. `lib/models.ts` defines Mongoose collections and indexes. `lib/public-data.ts` constructs public queries with a required published state, selects card fields, resolves selected taxonomy and media references, and serializes localized card DTOs. Search uses length-bounded literal expressions and reads pages of 12. For a much larger catalog, replace substring matching with MongoDB Search and verify pagination and locale relevance.

`lib/admin-service.ts` handles validated writes and audit records in MongoDB transactions. Referenced-media and taxonomy updates take a write lock within the transaction so concurrent deletion conflicts safely. Admin routes call authorization when they render or mutate. `lib/auth.ts` resolves revocable owner sessions. `lib/media.ts` implements one production provider (private S3) behind a local filesystem adapter for development. Public reads check current references before serving the original or one of four responsive WebP widths. Storage delivery bypasses shared caching to enforce current publication state.

Publishing changes are visible on the next server request. Public data is read on demand so draft transitions are immediate. Server actions revalidate the root layout to clear the calling client's Router Cache. Nonce-based CSP requires dynamic HTML. No sensitive settings are exposed as editable content.

Project edits and publication operations advance a database revision counter. Manual and automatic saves require the revision loaded by the editor. New documents and older records without a stored revision start at zero. Autosave is available only for saved drafts. The shared server-side publication check applies to both the status selector and the direct Publish action.

Next.js 16 and React 19 replace the original stack. The application runs on Node 24. Tailwind and CSS tokens replaced SCSS. The existing Axios, Express, Multer, duplicate internationalization libraries, legacy JWT library, Font Awesome packages and obsolete UI helpers were removed. The native fetch API replaced Axios. The workspace uses native form controls and dialogs. Webpack is explicitly selected for the production build and has the same application entry points as development.

Portrait and project imagery come from the repository. Profile and experience text comes from the supplied CV. Project titles and links come from the legacy export. Older projects generally lack long-form case studies or verified outcomes, so those sections are optional.

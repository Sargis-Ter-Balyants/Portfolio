# Portfolio 2.0 phase-two release notes

## Independent audit

- Direct publish and status changes lacked a shared bilingual readiness check. An editor revision check could be omitted and mobile project tables expanded the entire viewport by 206 pixels on six screens.
- OAuth state was validated from a cookie but had no application-side single-use record. Preview indexing relied on the presence of a canonical origin. Admin upload responses treated invalid media and storage outages alike.
- The import skipped known duplicate source IDs and links but offered no three-way conflict report. Runtime MongoDB connections could attempt index provisioning. The workspace had no browsable audit history or confirmed bulk status actions.
- The current CV verifies SaaS, analytics, API and database work, cloud tooling, LLM integration, AI agents, and agentic workflows. It doesn't establish use of MCP, RAG, or multi-agent orchestration. The latter claims are omitted. Aura Calculator, Brainrot Lab, and AllMighties can be entered as drafts once the owner supplies the material.
- The public database queries continue to require published status. The authenticated editor and explicitly authorized private-media route remain the project-preview boundary. Wider public image caching would require an invalidation design that enforces that boundary.

## Changes

- Bilingual publication gates, opt-in autosave for saved drafts, stale revision rejection, confirmed bulk archive and unpublish, activity history, and additional catalog types, formats, and archive filtering.
- Compact mobile admin navigation, contained horizontal table scrolling, admin theme controls, contact-page profile panel, and CV-supported copy and agentic-workflows expertise. The workspace interface is English. The content fields and protected preview support English and Armenian.
- Single-use expiring OAuth state in MongoDB, host-only cookie settings, redacted storage outages, deployment validation, preview indexing suppression, and explicit index provisioning.
- Read-only content comparison, storage verification, reviewed legacy-draft admission, and explicit remote-write protection.
- Expanded local verification and evidence with current and archived builds run under consistent browser settings.

## Release status

See [verification](VERIFICATION.md) and [the production checklist](PRODUCTION_CHECKLIST.md). Production credentials, live provider checks, the legacy destination comparison and owner approval are still pending. The local fixtures use no production service resources.

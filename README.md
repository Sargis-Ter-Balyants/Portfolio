# Sargis Ter-Balyants · Portfolio

A bilingual Next.js portfolio and single-owner content workspace. Public pages use `/en` and `/am`. The workspace is at `/admin`.

## Local development

Prerequisites are Node.js 24, npm, and a MongoDB replica set. A single-node replica set is sufficient for development. The app can render the public profile and CV without database configuration. Import content to populate the project catalog and enable administration.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run migrate -- --dry-run
$env:MIGRATION_TARGET = "portfolio_dev"
npm run migrate -- --apply
npm run dev
```

Fill in `MONGODB_URI` and keep `SITE_URL=http://localhost:3000` for these commands. To run admin sign-in, configure a dedicated GitHub OAuth app and the owner's numeric GitHub ID. See [deployment](docs/DEPLOYMENT.md) for the callback and replica-set setup. Start the migration against a disposable database first.

```powershell
npm run lint
npm run typecheck
npm run format:check
npm test
npm run test:integration
npm run build
npx playwright install chromium
npm run test:e2e
npm run audit
```

Integration and browser tests start isolated MongoDB replica sets and can download a pinned MongoDB binary on first use. Browser tests use local session fixtures and require a build.

## Operations

- [Architecture](docs/ARCHITECTURE.md)
- [Security and rotation](docs/SECURITY.md)
- [Migration and rollback](docs/MIGRATION.md)
- [Deployment and troubleshooting](docs/DEPLOYMENT.md)
- [Admin guide](docs/ADMIN_GUIDE.md)
- [Baseline audit](docs/BASELINE.md)
- [Verification and performance results](docs/VERIFICATION.md)
- [Production checklist](docs/PRODUCTION_CHECKLIST.md)
- [Credential rotation](docs/CREDENTIAL_ROTATION.md)
- [Three-way content reconciliation](docs/CONTENT_RECONCILIATION.md)
- [Phase-two release notes](docs/RELEASE_NOTES.md)
- [Rollback runbook](docs/ROLLBACK.md)

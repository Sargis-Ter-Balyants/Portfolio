# Deployment

Deploy to Vercel or a Node.js 24 host with the Next.js Node runtime. Use independent secrets, database, OAuth registration, and storage for preview and production. The production database needs replica-set transactions. Grant the runtime database account access only to its portfolio database. Initialize collections and indexes using the migration before opening the workspace.

For local Docker, start MongoDB with a replica-set flag and initialize it once.

```powershell
docker run --name portfolio-mongo -p 127.0.0.1:27017:27017 -d mongo:7 --replSet portfolio --bind_ip_all
docker exec portfolio-mongo mongosh --eval 'rs.initiate({_id:"portfolio",members:[{_id:0,host:"localhost:27017"}]})'
```

Set `MONGODB_URI=mongodb://127.0.0.1:27017/portfolio_dev?replicaSet=portfolio&directConnection=true` for that container. Check the database is primary before applying the migration.

## Environment

| Variable                                               | Purpose                                                                            |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `MONGODB_URI`                                          | Runtime content, sessions, rate limits, and audit database                         |
| `SITE_URL`                                             | Exact public origin, including scheme and local port when applicable               |
| `GITHUB_ID`, `GITHUB_SECRET`                           | GitHub OAuth app credentials                                                       |
| `ADMIN_GITHUB_ID`                                      | Sole administrator's numeric GitHub user ID                                        |
| `ADMIN_SESSION_VERSION`                                | Bump to revoke previously issued sessions                                          |
| `TRUSTED_CLIENT_IP_HEADER`                             | Header overwritten by trusted deployment ingress                                   |
| `MEDIA_DRIVER`, `MEDIA_LOCAL_DIRECTORY`                | Storage selection and private local development directory                          |
| `S3_BUCKET`, `AWS_REGION`, `S3_ENDPOINT`               | Private S3 bucket settings. Endpoint is optional for AWS.                          |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`           | Storage credentials if the host does not supply an AWS role                        |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Optional SMTP service                                                              |
| `SMTP_FROM`, `CONTACT_RECIPIENT`                       | Verified sender and destination for contact notifications                          |
| `CONTACT_RETENTION_DAYS`                               | Days before new inquiries are eligible for automatic deletion                      |
| `VERCEL_ANALYTICS_DASHBOARD_URL`                       | Optional URL for the configured provider's traffic dashboard                       |
| `MIGRATION_TARGET`, `LEGACY_MONGODB_URI`               | Migration database name assertion and optional read-only source                    |
| `RECONCILIATION_MONGODB_URI`                           | Separate read-only destination connection for the reconciliation tool              |
| `PORTFOLIO_ENV`                                        | For non-Vercel hosts, use `preview` or `production`. Vercel supplies `VERCEL_ENV`. |

## Provider setup

1. **MongoDB.** In your existing Atlas project or approved replica set, create separate preview and production databases. Scope runtime users to read and write only their own database, and give reconciliation operators read-only accounts. Restrict network access to the hosting provider's approved egress and operator network. In the secure release environment run `npm run check:env`, set `MIGRATION_TARGET`, then provision indexes using `npm run db:indexes -- --allow-remote-write` after approval. Use a provisioning account with collection and index permissions. The app pool is capped at 10 connections per Node process and hosted runtime connections skip automatic collection and index creation. Enable approved backups and test point-in-time or snapshot restoration. [Atlas database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/)
2. **GitHub OAuth.** Open GitHub Settings → Developer settings → OAuth Apps → New OAuth App. Register one app per fixed origin. Set the homepage to the origin and the callback to `<origin>/api/auth/github/callback`. Use `http://localhost:3000` locally, the protected preview domain for preview, and the HTTPS canonical domain for production. Verify `ADMIN_GITHUB_ID` from the authenticated `gh api user --jq .id` response or the intended user's GitHub API profile. Store the client secret server-side. Run owner and non-owner acceptance cases on preview. [GitHub OAuth flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps)
3. **Object storage.** Use one private bucket per environment, block public access, enable encryption, and retain object versions according to policy. Scope the runtime role to GetObject, PutObject, and DeleteObject for that environment's bucket objects. Keep the bucket private even for public project images. Browsers use same-origin application routes that verify current publication, so the bucket needs neither browser CORS rules nor signed public URLs for this flow. Requests are capped at 3.9 MB plus multipart overhead, under Vercel's documented 4.5 MB limit. Run `npm run media:prune` to inspect eligible objects. For approved cleanup set `MIGRATION_TARGET` and use `npm run media:prune -- --apply --allow-remote-write` for a remote database. A lifecycle rule can remove old noncurrent versions according to the rollback window. [AWS public access blocking](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html) · [Vercel Functions limits](https://vercel.com/docs/functions/limitations)
4. **Email.** Verify the sender in the provider, create a per-environment SMTP credential, and configure `SMTP_HOST`, port 587 with STARTTLS or 465 with implicit TLS, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `CONTACT_RECIPIENT`. Ensure the host permits egress to your SMTP service. In preview send a test inquiry, confirm the inbox entry and delivery, and reply to verify that Reply-To reaches the sender. Test failure by using an isolated unavailable SMTP endpoint. The inquiry remains in MongoDB and its notification status shows failure.
5. **Vercel.** Choose Next.js and Node.js 24. Set environment variables on distinct Preview and Production scopes. Bind protected preview to its stable domain for OAuth and enable host Deployment Protection before sharing it. Set the production domain and verify certificate issuance and redirects after authorization. Set `TRUSTED_CLIENT_IP_HEADER` only to a header the host overwrites and strips from client input. Configure authenticated log drains or uptime monitoring through the approved provider. Preview suppresses indexing separately from host access controls. [Vercel environments](https://vercel.com/docs/deployments/environments) · [Vercel Deployment Protection](https://vercel.com/docs/deployment-protection) · [Vercel request headers](https://vercel.com/docs/headers/request-headers)

## Release checklist

1. Complete historical credential rotation and verify isolated infrastructure.
2. Validate migration counts, screenshots and public content with the owner in preview. Check Armenian terminology and missing translations.
3. Test OAuth with the actual provider and test storage and mail delivery using the configured preview services.
4. Verify public route metadata, sitemap, robots, accessible navigation, themes, drafts, admin guards, and content mutations.
5. Confirm production authorization before migrating or changing hosting. Record the release SHA and snapshot IDs.
6. Add the canonical domain as a Google Search Console property, verify ownership, and submit `/sitemap.xml`. Inspect representative English and Armenian pages.
7. Watch structured errors and hosting metrics after release. Verify canonical configuration and MongoDB availability if the site returns an error. Review SMTP failure status in the inbox. If necessary, follow the rollback process in MIGRATION.md.

Traffic metrics stay with the configured analytics provider. The workspace shows a link to an owner's configured Vercel Analytics dashboard. Enable and verify the provider separately under the site's privacy requirements. The application sends no analytics events by default.

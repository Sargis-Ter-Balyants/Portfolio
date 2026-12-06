# Deployment

Deploy to Vercel or a Node.js 24 host with the Next.js Node runtime. Use independent secrets, database, OAuth registration, and storage for preview and production. The production database needs replica-set transactions. Grant the runtime database account access only to its portfolio database. Initialize collections and indexes using the migration before opening the workspace.

For local Docker, start MongoDB with a replica-set flag and initialize it once.

```powershell
docker run --name portfolio-mongo -p 127.0.0.1:27017:27017 -d mongo:7 --replSet portfolio --bind_ip_all
docker exec portfolio-mongo mongosh --eval 'rs.initiate({_id:"portfolio",members:[{_id:0,host:"localhost:27017"}]})'
```

Set `MONGODB_URI=mongodb://127.0.0.1:27017/portfolio_dev?replicaSet=portfolio&directConnection=true` for that container. Check the database is primary before applying the migration.

## Environment

| Variable                                               | Purpose                                                              |
| ------------------------------------------------------ | -------------------------------------------------------------------- |
| `MONGODB_URI`                                          | Runtime content, sessions, rate limits, and audit database           |
| `SITE_URL`                                             | Exact public origin, including scheme and local port when applicable |
| `GITHUB_ID`, `GITHUB_SECRET`                           | GitHub OAuth app credentials                                         |
| `ADMIN_GITHUB_ID`                                      | Sole administrator's numeric GitHub user ID                          |
| `ADMIN_SESSION_VERSION`                                | Bump to revoke previously issued sessions                            |
| `TRUSTED_CLIENT_IP_HEADER`                             | Header overwritten by trusted deployment ingress                     |
| `MEDIA_DRIVER`, `MEDIA_LOCAL_DIRECTORY`                | Storage selection and private local development directory            |
| `S3_BUCKET`, `AWS_REGION`, `S3_ENDPOINT`               | Private S3 bucket settings. Endpoint is optional for AWS.            |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`           | Storage credentials if the host does not supply an AWS role          |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Optional SMTP service                                                |
| `SMTP_FROM`, `CONTACT_RECIPIENT`                       | Verified sender and destination for contact notifications            |
| `CONTACT_RETENTION_DAYS`                               | Days before new inquiries are eligible for automatic deletion        |
| `VERCEL_ANALYTICS_DASHBOARD_URL`                       | Optional URL for the configured provider's traffic dashboard         |
| `MIGRATION_TARGET`, `LEGACY_MONGODB_URI`               | Migration database name assertion and optional read-only source      |

For production set `MEDIA_DRIVER=s3`, block public access on the bucket, and grant the Node process GetObject, PutObject, and DeleteObject on the dedicated bucket. A container with persistent disk can configure the local adapter. Vercel requires S3. Confirm the 3.9 MB limit fits the host's body limit. Run `npm run media:prune` to inspect abandoned or retired uploads, then add `-- --apply` after reviewing the count.

Create a GitHub OAuth app with the homepage URL set to `SITE_URL` and callback URL set to `SITE_URL/api/auth/github/callback`. GitHub's public profile API returns the numeric `id` field for the owner's account. Configure that value, then test the owner's login and another user's rejection in staging. Avoid deriving administrator status from names or email addresses.

## Release checklist

1. Complete historical credential rotation and verify isolated infrastructure.
2. Validate migration counts, screenshots and public content with the owner in preview. Check Armenian terminology and missing translations.
3. Test OAuth with the actual provider and test storage and mail delivery using the configured preview services.
4. Verify public route metadata, sitemap, robots, accessible navigation, themes, drafts, admin guards, and content mutations.
5. Confirm production authorization before migrating or changing hosting. Record the release SHA and snapshot IDs.
6. Add the canonical domain as a Google Search Console property, verify ownership, and submit `/sitemap.xml`. Inspect representative English and Armenian pages.
7. Watch structured errors and hosting metrics after release. Verify canonical configuration and MongoDB availability if the site returns an error. Review SMTP failure status in the inbox. If necessary, follow the rollback process in MIGRATION.md.

Traffic metrics stay with the configured analytics provider. The workspace shows a link to an owner's configured Vercel Analytics dashboard. Enable and verify the provider separately under the site's privacy requirements. The application sends no analytics events by default.

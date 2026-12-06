# Portfolio 2.0 verification

## Local checks

| Check                           | Result                                                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Production build                | Passed on Node.js 24.23.0 and Next.js 16.5.0                                                                                                                       |
| TypeScript, ESLint and Prettier | Passed                                                                                                                                                             |
| Vitest                          | 8 unit tests and 4 integration tests passed                                                                                                                        |
| Playwright                      | 10 tests passed across desktop Chromium and mobile emulation                                                                                                       |
| Accessibility                   | Browser axe checks passed on the English dark homepage and Armenian light catalog                                                                                  |
| npm audit                       | 0 advisories in the final dependency lockfile                                                                                                                      |
| Gitleaks                        | New changes passed a redacted scan                                                                                                                                 |
| Local migration                 | 21 export records validated and imported. All 21 WebP assets verified by storage readback. Re-running inserted zero projects and preserved a simulated owner edit. |

Browser coverage exercised filters, localized navigation and query persistence, theme preference, keyboard dismissal and focus, PDF download, contact error recovery, unauthorized and expired sessions, the OAuth redirect and invalid callback, project creation and editing, private preview, publication, unpublishing, archiving, media upload, resized draft-media access, and logout. The integration suite persisted contact inquiries during SMTP failure and verified media replacement and referenced-asset deletion protection.

The production server returned English and Armenian canonical metadata, Armenian `hreflang="hy"` and HTML language, both public sitemap entries, and no admin sitemap entries. The legacy `/Resume.pdf` URL returned an application/pdf response with 704,717 bytes from the owner’s working-tree CV. The working-tree PDF was preserved outside the feature commits.

## Performance

The legacy Next.js 14 production build reported 12.9 MB of first-load JavaScript on both its homepage and project catalog. That build used inert local service settings. Baseline Lighthouse and screenshots were unavailable.

The redesigned routes were measured with Lighthouse 13.7.0 under its default simulated mobile throttling in headless Chrome. Next.js ran its production build on loopback against the isolated MongoDB replica set seeded with the full 21-project catalog and local WebP media storage. Each measurement records one lab run.

| Route                  | Performance | Accessibility | Best Practices | SEO |    LCP |    CLS |
| ---------------------- | ----------: | ------------: | -------------: | --: | -----: | -----: |
| `/en`                  |         100 |           100 |            100 | 100 | 1.17 s | 0.0002 |
| `/en/projects`         |         100 |           100 |            100 | 100 | 1.49 s | 0.0002 |
| `/en/projects/hi-find` |         100 |           100 |            100 | 100 | 1.71 s | 0.0001 |
| `/am/projects`         |         100 |           100 |            100 | 100 | 0.92 s | 0.0132 |

Chrome measured 156.9 KiB transferred and 490.7 KiB decoded for Next.js JavaScript requests during each audit. The legacy number comes from Next.js build reporting. Site traffic, serverless latency and field INP were outside this lab measurement. The first iteration of the English catalog measured 2.74 seconds LCP. Prioritizing the first preview and using responsive WebP delivery brought its final lab measurement to 1.49 seconds.

Browser screenshots and the raw Lighthouse JSON reports are generated under the ignored `test-results/` directory in this checkout. The screenshots cover the English dark homepage and Armenian light catalog in desktop and mobile configurations.

## Release checks requiring configured services

Test live GitHub sign-in with the owner's real OAuth registration and a non-owner GitHub account. Verify upload, authorization and deletion against the selected private S3 bucket. Verify SMTP notifications using a configured sender. Reconcile any records from the original database with a fresh read-only connection. Review Armenian technical terminology and missing text translations before publishing further case studies. Collect field performance data after release if analytics is configured.

The dependency baseline retains ESLint 9 due to the current peer compatibility range of the Next.js React, import, and JSX accessibility plugins. A webpack cache warning about a transitive next-intl dynamic import appeared during some builds. Type checking, static page generation, and production requests passed.

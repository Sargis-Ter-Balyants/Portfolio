# Portfolio 2.0 verification

## Phase two

| Gate                                             | Local result                                                                                                                                                                                       |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production build, TypeScript, ESLint, formatting | Passed on Node.js 24.23.0 and Next.js 16.5.0                                                                                                                                                       |
| Vitest                                           | 10 unit and 10 integration tests                                                                                                                                                                   |
| Playwright                                       | 10 passed across desktop Chromium and mobile emulation                                                                                                                                             |
| Browser layout audit                             | 162 baseline captures and 180 final captures at 1,440, 820, and 390 pixels, in both themes. The final matrix recorded zero overflowing viewports, browser exceptions, or unexpected HTTP statuses. |
| Read-only data review                            | Compared 21 static, 3 synthetic legacy database, and 21 destination records. Detected a duplicate, conflicts, broken source and destination media, and one eligible new draft.                     |
| Reviewed local import                            | Added the one approved draft. A rerun added zero rows and preserved the manual destination edit. The published count remained 21.                                                                  |
| npm audit and Gitleaks                           | Zero advisories from the dependency audit and zero findings in the redacted feature diff scan.                                                                                                     |

The browser workflow verifies a draft with two private images, English and Armenian content, readiness refusal, autosave, public and secure preview boundaries, publishing, editing after publication, removal from the localized routes and sitemap, archive, restore, bulk actions, and logout. It submits the same server action without a session and with a foreign origin. Local integration tests also cover lookup of the real numeric owner identity field using a controlled GitHub response, wrong owner, replayed state, secure cookie issuance, revocation, duplicate contact requests, rate limits, database outage, storage failure, invalid media and TLS SMTP delivery failure. Actual GitHub, S3 and mail accounts remain preview acceptance gates.

The mobile admin audit initially showed 206 pixels of horizontal overflow on the Projects, Categories, Technologies, Experience, Skill categories and Skills lists. The final capture matrix covers the public site in English and Armenian and the English workspace with both project-preview languages. The contact page adds a separate profile and contact-link panel. Browser captures are under `test-results/phase2/before` and `test-results/phase2/after`. The performance folder includes captures from the original main branch.

## Paired performance measurements

The archived `20caaad` build used its committed lockfile, excluded the historical environment file, and ran at a local hostname on the same Node.js 24.23.0 runtime as this release. The redesigned build used a local replica set seeded with the complete static portfolio and local WebP storage. Both builds were measured in the same headless Chrome installation with Lighthouse 13.7.0 and its default simulated mobile profile. Measurements are one Lighthouse run per route. Transfer sizes include transport encoding and headers. Decoded JavaScript is the sum of script resource sizes loaded on the route. TTFB is the median of five separate, fresh-browser-context navigations without Lighthouse throttling after service startup. Lighthouse total page transfer and decoded script size use different accounting and should be read independently.

| Build and route             | Performance / Accessibility / Best Practices / SEO |     LCP |    CLS |  JS transfer |   Decoded JS | Total transfer | Median TTFB |
| --------------------------- | -------------------------------------------------- | ------: | -----: | -----------: | -----------: | -------------: | ----------: |
| Legacy homepage             | 94 / 94 / 96 / 100                                 |  0.90 s | 0.0045 | 12,658.8 KiB | 17,516.2 KiB |   13,050.2 KiB |       95 ms |
| Redesigned homepage         | 100 / 100 / 100 / 100                              |  1.06 s | 0.0002 |    157.0 KiB |    490.8 KiB |      309.4 KiB |       16 ms |
| Legacy catalog              | 29 / 86 / 96 / 91                                  | 64.65 s | 0.0004 | 12,651.3 KiB | 17,495.6 KiB |   25,201.1 KiB |      205 ms |
| Redesigned catalog          | 100 / 100 / 100 / 100                              |  1.48 s | 0.0001 |    157.0 KiB |    490.8 KiB |      507.9 KiB |       15 ms |
| Legacy contact              | 100 / 92 / 100 / 100                               |  0.90 s | 0.0002 |    157.9 KiB |    494.5 KiB |      187.0 KiB |      109 ms |
| Redesigned contact          | 100 / 100 / 100 / 100                              |  0.65 s | 0.0000 |    158.3 KiB |    494.0 KiB |      204.3 KiB |        8 ms |
| Redesigned project detail   | 100 / 100 / 100 / 100                              |  1.70 s | 0.0001 |    157.0 KiB |    490.8 KiB |      243.5 KiB |       11 ms |
| Redesigned Armenian catalog | 100 / 100 / 100 / 100                              |  1.40 s |  0.013 |    157.0 KiB |    490.8 KiB |      535.7 KiB |       15 ms |

The homepage LCP was 0.16 seconds higher in the redesigned sample. The redesigned contact page transferred 17.3 KiB more with the added profile panel, local fonts and navigation. Hosted network latency, CDN behavior, repeat-visit effects, and real-user INP remain outside these measurements.

The representative MongoDB plans are in `test-results/phase2/data/query-plans.json`. Featured, catalog-by-date, and single-project reads are index-backed. Literal substring matching can examine every published record within its date-index range. That behavior is acceptable for the current 21-record portfolio and should be revisited if volume grows.

## Reproduce locally

```powershell
npm test
npm run test:integration
npm run build
npm run test:e2e
node --import tsx tests/data-review.ts
```

For browser captures, run `node --import tsx tests/e2e-server.ts` in a private terminal and then `node tests/visual-review.mjs test-results/phase2/review`. The fixture server uses loopback port 3317. For paired navigation measurements run the same fixture server and the legacy production build on `localhost:3322`, then `node tests/performance-review.mjs`. Keep the legacy credentials out of the snapshot and use an inert loopback database address. The fixture seed and recreated local database are suitable for tests only.

The first modernization's archived build output reported 12.9 MB of first-load JS on both legacy public listing routes. The new paired benchmark replaces that estimate with observed browser requests. ESLint 9 remains necessary for Next.js's current plugin peer ranges. Webpack can report cache-analysis warnings about a transitive next-intl import. The build and production requests passed.

# Verification

## Checkout and launch hardening

- A PostgreSQL test verified that concurrent card setup requests share one provider launch. A failed setup can retry, and cancellation during provider setup does not expose a payment link.
- Disposable PostgreSQL checks verified one email event per order transition, single-worker delivery under concurrency, and retry after a simulated provider failure.
- Three browser journeys passed through the loopback HTTPS proxy. They covered one-use recovery links and session revocation, administrator authenticator enforcement and code replay rejection, and dynamic delivery, cash collection, and refund reconciliation.
- The HTTPS checks verified the readiness endpoint, secure cookie attributes, and a 404 from the local administrator bootstrap on the staging process.
- All 23 unit and PostgreSQL integration tests passed. Two concurrent bags could not reserve the same last component. The expired-reservation test verified one stock restoration under simultaneous maintenance workers and kept orders with a Paymob link reserved. A follow-up browser run passed the three HTTPS commerce and security journeys and header search.
- The updated cash order journey verified a carrier tracking link on the guest receipt and a recorded full refund. A separate admin browser check verified that saved policy drafts were private until published.
- Automated checkout scans at 320 and 390 pixels found no selected WCAG-tagged violations or horizontal overflow. The 500-lamp search retest handled 12,815 requests at 30 workers with zero failures and measured 468.4 ms p95 from input to visible suggestions across 12 samples.
- A fresh disposable PostgreSQL database migrated and seeded successfully. The repository includes a GitHub Actions workflow for migrations, production build and verification. It has not run on GitHub yet.
- The password-protected HTTPS staging fixture rejected unauthenticated storefront access, returned noindex headers, and left the signed payment callback, browser return and health routes reachable. A replayed simulated callback confirmed one order and queued one unsent confirmation. The protected browser run also passed saved-build aftercare and removal of an archived lamp from the wishlist.
- The release preflight identified missing hosted origin, Paymob and email configuration, and approved delivery rates in the workspace environment. Provider transactions, external email delivery and live-domain checks remain pending.

## Build and automated checks

- Production build, strict TypeScript and ESLint passed.
- Seven unit tests passed. They cover modular pricing, catalog recommendations, order inputs, password verification and the test payment adapter.
- Six Playwright tests passed with the Prisma adapter connected to PGlite over the PostgreSQL wire protocol. They cover catalog filters, product lighting and structured data, photo upload, recommendation, custom pricing, cart, checkout, account registration, wishlist, admin access control and catalog management.
- Four browser tests passed without a database. The two account and admin tests were skipped in this mode.
- Prisma applied the checked-in migration to a fresh PostgreSQL-compatible test database, then seeded it. A separately hosted PostgreSQL deployment was outside this run.
- Route checks returned HTTP 404 for a missing page. Studio, room preview, product, catalog, cart, account and contact pages fit a 390 px viewport without horizontal overflow. The homepage passed the selected axe checks for serious and critical violations.

## Lighthouse

Lighthouse 13.9.1, Chromium mobile emulation, local production server, default simulated throttling. These are lab measurements. Field INP was unavailable.

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | 98 | 100 | 100 | 100 | 2.1 s | 0 |
| Forma product page | 98 | 100 | 100 | 100 | 0.9 s | 0 |

## PostgreSQL and admin follow-up

- PostgreSQL 17.12 ran natively on Windows. Both Prisma migrations and seeding completed on the workspace database and on an isolated verification database.
- Nine unit tests passed. Eight Chromium browser tests passed against native PostgreSQL.
- The browser tests verified first-administrator creation and automatic closure of setup, customer access denial, product publishing and inventory updates, and a new shared shade flowing through pricing and checkout. Adding two builds that share the last shade was rejected. Checkout used the last unit, and cancelling the test order restored it.
- The workspace database was seeded with five sample lamps and eleven shared parts. The verified first-administrator flow used the isolated database so the store owner can claim the workspace account.

The Lighthouse table above records the initial storefront baseline.

## Dashboard navigation follow-up

The rebuilt dashboard passed the production build, ESLint, nine unit tests, and nine Chromium browser tests against a separate native PostgreSQL database. These checks covered the responsive sidebar and mobile menu, keyboard focus and Escape to close, the skip link, active navigation, part filters, and the existing catalog, inventory, account and order flows. The mobile Lamp parts page returned no violations for the selected axe WCAG 2.0 A/AA and WCAG 2.1 AA tags.

## Photo upload follow-up

The gallery migration applied to the local storefront and to an isolated PostgreSQL test database. The production build, lint, TypeScript, 12 unit tests, and 11 Chromium browser tests passed. The tests covered admin-only uploads, blocking cross-origin submissions and malformed images, multi-photo uploads, choosing a primary photo, editing descriptions, removal, and image rendering in storefront galleries and Lamp Studio options.

## Permanent catalog deletion

The production build, strict TypeScript, ESLint, 12 unit tests and a native PostgreSQL integration test passed. Browser tests passed for archived-product and part deletion, cancellation of the confirmation dialog, cleanup of the uploaded gallery, and protection while the item is referenced by an archived lamp or a shopping bag. The database integration test also verified protection for saved configurations and cancelled orders using legacy configuration fields and current part IDs. The existing 11 browser journeys passed. All potentially destructive verification used a disposable database.

## Lamp loader follow-up

The production build, TypeScript, ESLint and activity tests passed. Chromium tests covered a delayed Next.js navigation, a native GET filter form, a server-action POST, and overlapping API requests with a failed POST. The tests verified the loader stayed above an open shopping-bag dialog and respected reduced motion. The existing storefront and administrator browser journeys also passed.

The simplified loader uses a 3 px amber bar with a steady reduced-motion mode. The production build, ESLint, unit tests, and all four loading browser tests passed.

## Five-lamp catalog checklist, accessibility and performance

- Build, TypeScript, ESLint, 16 unit/integration checks and 16 Chromium journeys passed using disposable PostgreSQL data. Following the narrow-screen grid adjustment, responsive smoke checks passed across home, shop, Forma, Studio, Room Preview and About at 320, 390, 768 and 1440 px. The selected WCAG-tagged axe scan at 390 px reported zero violations on those pages. The checks include visible and accessible lighting-control names, keyboard interaction and room-photo behavior.
- Lighthouse 13.9.1 with mobile emulation and simulated throttling on local Chromium measured Room Preview LCP of 1.3 s on two runs, down from 3.2 s on both audit runs. Studio with Forma selected measured 0 CLS on the follow-up run. The earlier audit measured 0.372 on one run and 0 on repeat. Performance scores were 100 for home, Forma, Studio and Room Preview, and 99 for shop. Field measurements were outside this run.
- At 390 px the About page and both Studio routes transferred approximately 151 KiB and 153 KiB of encoded JavaScript respectively, compared with about 191 KiB on each in the audit sample.

## Shop and editable catalog checklist

- Applied the additive checklist migration to a fresh QA database, a previously seeded deletion-test database and the local workspace PostgreSQL database.
- Build, TypeScript, ESLint, 16 unit/integration checks and 17 Chromium journeys passed. The new checklist test verifies draft saves, approved specification visibility and privacy of product and part evidence.
- Shop and all five product pages passed layout checks at 320, 390, 768 and 1440 px. The selected mobile axe checks reported no serious or critical findings.

## Connected Studio and Room Preview

- Build, ESLint, TypeScript, 16 unit and integration checks, and 19 Chromium journeys passed. Browser coverage includes the exact part IDs and quote through Studio, Room Preview and the bag, photo and placement across both views, recovery from an incomplete link, and rejecting a stale displayed price without adding an item.
- A separate responsive sweep verified 20 build transfers across all five models at 320, 390, 768 and 1440 px. The mobile preview scan reported no serious or critical findings in the selected axe checks.

## Shop and product SEO

- Verified titles, canonicals and structured data on Shop and all five lamp pages against the configured runtime APP_URL. Filtered Shop URLs canonicalize to Shop and carry noindex. Tracking-only URLs remain indexable.
- Verified that published lamps appear in the sitemap, sold-out lamps remain listed with OutOfStock markup, and archived lamps and empty categories are omitted. The local seeded sitemap contained 24 canonical URLs.
- The build, type checks, lint, 16 unit/integration checks and all 21 browser journeys passed. Public search-engine indexing and rich-result eligibility were outside this run.

## Shop lamp comparison

- The Shop comparison includes all published lamps with standard prices, stock, dimensions, default finish names and placement guidance. It uses checked, published measurements when available and labels unverified catalog dimensions.
- Build, TypeScript, lint, 16 unit/integration checks and 22 browser journeys passed. Browser coverage verifies comparison under Shop filters, keyboard scrolling, product links, and publish-only measurements. Layout passed at 320, 390, 768, 1024 and 1440 px, with no selected axe violations in the comparison section at 390 and 1440 px.

## Shop search and suggestions

- Shop and Search lighting use the published catalog to suggest lamp names, materials and categories. Search ranks exact names first, accepts partial words and common lamp-type phrasing, and uses verified published material descriptions when available. Empty results expose likely spelling alternatives, browse suggestions or a link to retry without restrictive filters.
- Build, TypeScript, lint, 16 unit/integration checks and 24 browser journeys passed. Suggestion and empty-result layout checks passed at 320, 390, 768 and 1440 px. The selected mobile axe scan reported no violations in the search section.

## Catalog analytics

- Verified cookie-free, no-referrer analytics requests, admin-only reporting, no-match versus filtered-out search counts, withholding email-like search terms, successful Room Preview photo decoding without photo data in the event, Studio edits and successful bag adds. Browser privacy signals suppress recording. Analytics requests are excluded from the site loader.
- The additive migration applied to both a disposable QA database and the local Vesper database. Build, TypeScript, lint, 16 unit/integration checks and 25 browser journeys passed.

## Homepage storytelling

- Verified all five lamp stories and direct hero links to Shop, Lamp Studio and Room Preview. Tested that the homepage shade examples open the corresponding Studio builds with the same model, structure and finish.
- Build, TypeScript, lint, 16 unit/integration checks and 26 Chromium journeys passed. Responsive checks passed at 320, 390, 768, 1024 and 1440 px. The selected mobile and desktop axe checks reported no serious or critical findings.

## Shop-the-room inspiration

- Verified three shoppable room scenes and five catalog links. Room Preview opens the matching sample and selected lamp, and the scene survives a trip through Lamp Studio.
- Build, TypeScript, lint, 16 unit/integration checks and 27 Chromium journeys passed. The scene layout and preview were checked from 320 through 1440 px, with no serious or critical findings in the selected mobile and desktop axe scans.

## Catalog replacement

- Applied the merchandising migration to the existing local catalog and a fresh disposable PostgreSQL database. The migration preserved the sample lamp assignments as editable data.
- Build, lint, 16 unit/integration checks and 32 existing Chromium journeys passed. The separate catalog replacement test used Admin to create a new category and lamp, upload a primary photo, edit homepage and room placements, and archive all five demo lamps in the disposable database. It verified the new homepage hero, Inspiration, room collection, Journal links, Room Preview placement, search, sitemap and the archived product response.
- Run the replacement test only with a disposable catalog and `TEST_CATALOG_REPLACEMENT=1`. Give it a separate test admin if running after the main browser suite. Use separate build directories for storefronts backed by different databases so their prerendered and regenerated pages stay isolated.

## Catalog journey matrix

- Four browser journeys passed across three disposable PostgreSQL catalogs. The empty catalog returned usable empty states. The single-product catalog covered a fixed-build lamp without a photo above the previous Room Preview price limit. The mixed catalog covered paired part changes, retaining an uploaded room photo and placement, retrying an add after a service error, shared stock, a stale product price and an archived lamp.
- Fixed inaccessible paired builds, the recommendation price limit, automatic repricing on add from listing controls, and bag presentation for lamps without photos. Build, lint, all 17 unit and integration checks, and 16 pre-checkout browser regression tests passed.

## Larger-catalog staging

The [staging scorecard](docs/staging-scorecard.md) records the production-build test with 500 published lamps, the Shop pagination and accessible-name fixes, and the follow-up search load, accessibility and Lighthouse results.

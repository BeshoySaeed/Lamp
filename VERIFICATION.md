# Verification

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

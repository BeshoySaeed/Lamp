# Vesper

Vesper is a Next.js lighting storefront with a five-lamp sample collection, a shared modular parts system and a room-photo preview. Copy, specifications, prices and generated images are sample brand assets.

## Run locally

Use Node.js 24.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The default preview uses the bundled catalog and a local SQLite file for shopping bags, test receipts, contact messages and newsletter subscriptions. It works without PostgreSQL. Keep `.data` private. To put preview data elsewhere, set `VESPER_DATA_DIR`.

## Enable accounts and store administration

1. Copy `.env.example` to `.env`. Set `DATABASE_URL`, `AUTH_SECRET` and `APP_URL`. Generate the Auth.js secret through the Auth.js CLI or a secret manager. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the initial administrator and keep these values out of source control.
2. Run `docker compose up -d postgres` for the included local PostgreSQL service or use an existing database. The Compose credentials are for local development.
3. Run `npm run db:deploy` and `npm run db:seed`. The seed creates the catalog and optional initial administrator without overwriting existing records.
4. Run `npm run dev`. Sign in at `/account` and open `/admin` for products, inventory, categories, collections, orders and the contact inbox.

## First administrator and shared lamp parts

The configured Windows workspace uses PostgreSQL 17.12 on loopback port 55439 and keeps database files under `work/vesper-pgdata`. The project’s ignored `.env` holds the database connection and Auth.js secret. The downloadable source archive excludes that file and all database contents.

Open [first administrator setup](http://127.0.0.1:3140/admin/setup) and choose your own email and password. The local setup launcher binds the site to loopback. Setup closes after the first administrator is created. Sign in again at `/account` and open `/admin`. For a hosted deployment, provision the initial administrator with the seed script and temporary deployment secrets. Leave local setup disabled on hosted servers.

After restarting this computer, run these commands from the original `outputs/vesper` directory:

```powershell
& ./scripts/start-workspace-database.ps1
npm run setup:local
```

In **Admin → Products**, set a lamp’s price, stock, default shade, structure, and finish, and decide whether customers can customize it. In **Admin → Lamp parts**, add or edit shared options, price adjustments, stock, and preview colors or shapes. Each shared part has one stock count across the collection. Checkout decrements lamp and part units in one database transaction. A cancelled test order restores both. Seeded quantities are examples to replace before launch.

A selected option’s price adjustment is measured against the default option it replaces. A lamp priced at EGP 280 with an EGP 52 shade upgrade costs EGP 332. Part preview profiles use the existing stylized shapes.

## Build and deploy

```sh
npm ci
npm run db:deploy
npm run build
npm run start
```

Supply a managed PostgreSQL database, a secret and the public HTTPS origin. Apply migrations before releasing the application. Configure the platform to forward the public host and protocol and terminate HTTPS. Back up the database and schedule periodic cleanup of abandoned carts. Choose the retention period for test orders, inquiries and subscriptions before using real customer data.

### Delivery and payments

1. In **Admin → Delivery rates**, edit Egypt or add a country using its two-letter country code. Set which payment methods that country offers. Enter a default EGP fee for country-wide delivery or leave it blank to serve only enabled cities. Add city or district rates under the country entry. City rates take precedence. Enter zero for free delivery.
2. Review all active product and part prices as final EGP prices and configure the approved fees. The currency label changes to EGP. Existing catalog amounts are stored as entered and are not exchange-rate converted. Historical orders retain their original currency. Checkout does not calculate a separate tax amount.
3. For a test run, use a separate PostgreSQL database and set `PAYMENT_MODE=egypt-sandbox`. Cash orders in this mode are labeled test orders. To exercise cards, provide a public HTTPS staging origin in `APP_URL`, and the Paymob Egypt test public key, secret key, HMAC secret and card integration ID shown in `.env.example`.
4. Before launch, verify delivery charges and complete a sandbox card transaction with a callback. On the production host, use `PAYMENT_MODE=egypt`, an HTTPS `APP_URL` and `EGYPT_PRICES_APPROVED=1` after approving the catalog. Use live Paymob credentials for Visa and enable the Paymob card option for each country you want to serve by card. The app accepts the configured Paymob Egypt integration in EGP.

Paymob hosts card collection. It posts to `/api/paymob/webhook` and redirects back through `/api/paymob/return`. The verified transaction callback updates payment status. The browser redirect leads to the receipt. The app saves the order and reserves stock before contacting Paymob. Customers can retry a temporary setup failure from the receipt. Setup can be started for 15 minutes, and a created payment intention runs for one hour. For an abandoned card order with a Paymob reference, confirm it expired unpaid in Paymob before using **Release stock** in Admin. A payment received after cancellation is recorded for reconciliation. Handle refunds in Paymob and contact customers with delivery updates from your existing support workflow. The app records a tracking reference and lets the operator confirm cash collection upon delivery.

Account recovery and email verification use Auth.js and transactional email. Set `RESEND_API_KEY` to a sending-only key, `TRANSACTIONAL_EMAIL_FROM` to a verified sender and `APP_URL` to the HTTPS storefront origin. Disable click tracking for this sender’s account links. Password-reset links expire after 30 minutes and revoke previous sessions once used. Newsletter subscriptions and customer inquiries are stored in PostgreSQL.

Run `npm run orders:send-email` every minute on the host to deliver live order confirmations and shipment, delivery, cancellation and refund updates. Test orders are excluded. A delivery failure is retried with backoff. A shipment email waits until the provider accepts the confirmation for that order. If confirmation retries are exhausted, the shipment email stays queued until confirmation succeeds. Monitor the worker’s exit status and the `OrderMessage.failedAt` values for messages that need manual follow-up.

Run `npm run orders:release-expired` periodically to release expired reservations that never received a Paymob order ID or payment link. Existing Paymob intentions still require provider reconciliation before restocking.

Monitor `/api/health` for process availability and `/api/health/ready` before routing traffic. Readiness checks PostgreSQL and returns only a generic status. Set `DEPLOYMENT_REQUIRE_DB=1` on hosted instances to require HTTPS, PostgreSQL and an auth secret. Keep local administrator setup disabled on those instances.

Run `npm run release:check -- staging` with your staging configuration, or `npm run release:check -- production` before launch. It checks the release mode, credentials configuration, delivery settings, and database access without showing secret values. Complete a real sandbox card transaction and a cash fulfillment before switching to live checkout.

The production check lists active products that still need approved catalog data. Publish each product’s checklist with measured dimensions, weight, materials, electrical ratings and installation details, and add its approved product photo. Products with interactive previews also need a checked preview cutout and scale.

Keep staging access private with `STAGING_ACCESS_PASSWORD` and the username `vesper`. Use a different strong password from any administrator password. Health checks and Paymob’s signed callback and browser return remain reachable. Use a disposable staging database. Before a production migration, take a managed PostgreSQL backup and restore it into a separate instance to test recovery. Stop live order intake before rolling back to a build that predates any order states already stored in the database.

For Render, use a [Next.js Node web service](https://render.com/docs/deploy-nextjs-app), a separate staging PostgreSQL database and [scheduled jobs](https://render.com/docs/cronjobs) for the commands above. Use Node 24, `npm ci && npm run build` as the build command and `npm run start -- -H 0.0.0.0` as the start command. Run `npm run db:deploy` before routing requests to a new build and use `/api/health/ready` for the health check. Set `APP_URL` to the HTTPS origin before building. Keep staging and production secrets in separate environments.

For admin MFA, set `ADMIN_MFA_ENCRYPTION_KEY` to 32 random bytes encoded in base64. From a private interactive terminal configured for the target database, run `npm run admin:enroll-mfa -- admin@example.com` and finish enrollment in the authenticator app. Use `--replace` to rotate a lost authenticator and revoke existing sessions. Enrolled admins enter a one-time code under **Administrator sign-in**. Set `ADMIN_MFA_REQUIRED=1` on production after enrollment.

Complete refunds in Paymob or through the cash refund workflow first. In **Admin → Orders**, record the completed full refund and its reference. Select restock only after confirming the lamps and parts can be sold again. Payments and refunds are shown separately in **Admin → Analytics**.

Customers can open an order from their account to see its tracking link and original lamp configuration. For an active customizable lamp, the saved build opens in Lamp Studio so the customer can check currently compatible parts. Edit approved delivery, return and warranty text under **Admin → Storefront content → Service policies**.

Customers can check out as guests or sign in to save orders to their account. Checkout asks them to review their bag again if its configuration, quantity or price changes. After a signed-in customer’s order is marked shipped in **Admin → Orders**, they can submit one review per lamp from their account or the product page. **Admin → Reviews** can publish or hide submissions. Use disposable orders and reviews when testing this workflow.

## Architecture

- **Catalog** — Server-rendered routes, cached public catalog, product and article structured data, sitemaps and route metadata. Filtered catalog URLs carry a canonical link to their base view. Search and private routes use noindex metadata. Categories with no active products show an empty state.
- **Commerce** — The server validates configurations, quantities and delivery fees. PostgreSQL checkout locks the bag, reserves stock and records a unique order ID. Fulfillment is restricted to administrators. Catalog prices use integer piastres and display in EGP.
- **Lamp Studio and Room Preview** — Both views use the same model, shade, structure and finish IDs in the URL. The room photo, position and scale stay in browser memory while switching views. The browser samples brightness locally to rank standard alternatives by intended use, budget and finish contrast. Choosing an alternative changes the build. The rendering represents the selected parts, with approximate scale and lighting. The bag receives the selected IDs and quoted unit price, and checks that price against the live catalog before adding the build.
- **Images and animation** — The hero image preloads. Product cards reserve their image space, use a light origin per model and reveal actions without shifting layout. Room Preview loads a responsive sample image with high priority. The Studio renders its initial layout with its controls, and CSS transitions respect reduced motion.
- **Sample content** — The catalog has five products. The fixtures, compatibility, electrical details and availability are placeholders pending real specifications. Ratings and testimonials require genuine customer data. The initial homepage highlights the founding collection without making sales ranking claims.

[Five-lamp catalog checklist](docs/five-lamp-checklist.md) tracks the measurements, compatible parts and photography to verify for each model.

### Replace the demo catalog

1. In **Admin → Categories and collections**, create the categories and collections the new range needs. Add any shared parts under **Lamp parts**.
2. In **Products**, add each replacement lamp with a unique slug, active default parts and stock. After publishing, upload and select its primary photo.
3. Open **Storefront placement** on each product. Set a homepage position to feature it, with lower numbers first. The first featured product with a primary photo supplies the homepage hero. Assign it to any sample rooms it fits and set placement advice and preview coordinates. The same assignments supply the lamp links in Inspiration, room collections and their Journal guides.
4. Archive the demo lamps once the replacements are ready. Archived lamps disappear from public results and placements. Existing deletion protections for saved builds and orders still apply.

The homepage, room backgrounds and guide text are editable under **Admin → Storefront content**. A store with no featured positions shows a small selection of its published lamps on the homepage. An unassigned room still has its preview background but has no shoppable lamp suggestions.

### Edit storefront content

- **Homepage** changes the section copy and optionally overrides the hero photo. Restore the default photo to use the first featured lamp’s primary photo or the sample room.
- **Room scenes** controls the title, short label, description and photo for each room. The same photo and its description are used in Inspiration, Collections, Room Preview and linked Journal guides. The room keys stay stable so existing product assignments and links keep working.
- **Journal guides** lets you create guides or edit the existing ones. Choose a room, enter a summary and steps, and publish when ready. Clear the publish checkbox to take a guide out of the Journal, search and sitemap. A guide’s room controls its cover photo and associated lamps.

### Set lamp compatibility

Open **Admin → Products → Edit → Part compatibility**. Keep **All active parts** for lamps with unrestricted options, or choose **Only selected parts and the standard build** and check each approved alternate. Add an **incompatible pair** to prevent two parts from different categories from being selected together. The standard build always remains eligible. If a pair would block it, the dashboard asks you to change the pair or the standard parts.

Lamp Studio and Room Preview show compatible options for the current selection. Changing the rules can invalidate an old preview link or bag item. Shoppers can reset to the standard build and remove outdated bag items. A part referenced by a lamp’s compatibility rules must be removed from those rules before the part can be permanently deleted.

### Publish product specifications and previews

In **Products → Edit → Catalog checklist**, add lamp-specific label and value pairs under **Additional specifications**. Check the group and publish the checklist after adding the review evidence. Mark individual rows for comparison and use consistent labels and units across products. Comparison omits rows with no values among the selected lamps. When more than five lamps are published, shoppers can choose which ones to compare.

Product details and comparison also work when a product has no uploaded photo. In **Product details**, turn off **Enable interactive previews** if the lamp has no suitable model preview. This leaves the product listing and eligible Studio configuration options available and removes the interactive image controls and Room Preview links for that lamp.

### Catalog analytics

Open **Admin → Analytics** for seven- and 30-day counts of catalog browsing, product and quick views, searches with no results, Studio and Room Preview activity, and successful adds to bag. Counts are daily UTC aggregates in PostgreSQL. They represent actions, including repeat actions. Analytics does not use cookies or visitor identifiers. Room photos, form data and photo placement coordinates are outside the event payload. Only eligible zero-result search terms are recorded, with terms containing digits or disallowed punctuation withheld. Successful search terms are excluded. Browser privacy signals can suppress recording. Set `CATALOG_ANALYTICS=off` to disable new recording. Checkout and reviews are outside this report.

## Search launch

Set `APP_URL` to the public HTTPS origin before building and running the production app. Set `SEO_INDEXING=off` on preview deployments before building to keep those URLs out of search. On the public deployment, leave it unset. Use `GOOGLE_SITE_VERIFICATION` if Search Console gives you an HTML meta tag token.

In **Admin → Products → Edit → Search metadata**, set unique titles and descriptions for products that need different search copy. The product title and summary supply defaults. Publish the real catalog with product photography, confirmed stock, accurate dimensions and complete delivery and return information.

After deploying, submit `/sitemap.xml` in Search Console and inspect Home, Shop, a category, a product and a Journal guide. Test the product URLs in Google’s Rich Results Test. Use the Search Console reports to verify indexing and review any issues.

To prepare an Egypt Merchant Center source, configure Egypt delivery and enable live checkout, then enable `SEO_MERCHANT_FEED=on` and use `/merchant/egypt.xml` as the source URL. An item needs an active product page, a product photo, and a published catalog checklist with photography and inventory checked. Complete Egypt delivery and returns settings in Merchant Center using your actual policies. Configure assigned product identifiers there when applicable. The feed includes the displayed EGP price and standard-build availability.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
```

`TEST_URL` runs Playwright against an existing server. With a disposable seeded database, set `TEST_DATABASE=1` to enable the account, wishlist and access-control test. With `CHROMIUM_PATH` set, Playwright uses that browser executable. See [Verification](VERIFICATION.md) for the results in this workspace.

For the pre-checkout catalog matrix, start a server against a migrated, disposable database named with the prefix `vesper_journey_`. Set `TEST_URL` to that server, `VESPER_JOURNEY_DB` to the same database URL, and `TEST_JOURNEY_SCENARIO` to `empty`, `single` or `mixed`. Run `npm run e2e -- e2e/catalog-journey.spec.ts`. Use a separate database for each scenario. The fixture creates its own products and can be rerun against the same matching catalog.

## Asset provenance

The built-in ImageGen tool produced three originals. Local WebP outputs are in `public/images/`.

- `hero.webp` — Cinematic architectural photograph, with an ivory dome lamp and fluted ceramic base on the right, soft amber light, dark walnut and warm-black limewash, and unlit negative space on the left.
- `forma.webp`, `still.webp`, `halo.webp`, `trace.webp`, `axis.webp`, `detail.webp` — Crops from one 3 × 2 product contact sheet. It depicts a linen dome table lamp, a bronze arc floor lamp, an ivory disc pendant, an opal globe wall light, a slim bronze uplight, and a close-up of clay and fabric.
- `room.webp` — A dusk interior with a dark walnut sideboard, taupe armchair, travertine wall, and space to place a lamp in the room preview.




## Admin dashboard layout

The desktop sidebar and mobile menu link to catalog tools, Orders, Delivery rates, Reviews, and Inbox. The dashboard uses the existing PostgreSQL data and role checks. Product and part editors display EGP. The dashboard routes are private and excluded from indexing.

## Product and part photos

In **Admin → Products** or **Admin → Lamp parts**, open an item and go to **Photos**. Save a new lamp or part before uploading. Select one or more JPEG, PNG, WebP, or AVIF photos, up to 12 MB each. Edit the photo descriptions and choose a primary photo. The primary lamp photo opens the storefront gallery. The primary part photo appears beside that option in the Lamp Studio.

Uploads are re-encoded as WebP, preserve transparency, and fit within 1800 × 1800 pixels. PostgreSQL stores the optimized photo bytes alongside the catalog and relationships, so a database backup includes the galleries. The dashboard sends one photo per request. Configure any reverse proxy to allow a multipart request slightly larger than 12 MB. Published photo URLs are served to the storefront.

Photo records belong to stable lamp and part IDs and have independent ordering. Pricing, shared stock, and the assembled preview geometry each use their own configuration data. Custom preview profiles or compatibility rules can evolve without republishing the photo galleries.

### Permanent removal

Open an archived product or part and scroll to **Permanent deletion**. The dashboard lists any references that keep the record in place. Confirm the deletion only after clearing the references that can be removed. Products are protected by saved variants, shopping bags, orders, wishlists, and reviews. Parts are protected by lamp defaults, saved configurations, shopping bags, and order snapshots. Archived lamps and cancelled orders still count.

A successful deletion removes the catalog entry, its gallery, and any unused media associated with it. Order and customer records remain available. This feature requires no database migration.

## Lamp activity indicator

Vesper uses a thin amber loading bar during foreground navigation and same-origin API activity. It clears when the last tracked operation finishes, including errors and aborts. Route prefetches and static assets are excluded. The bar leaves pointer input and keyboard focus with the page, and stays still when reduced motion is enabled.


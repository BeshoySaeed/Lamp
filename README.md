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

A selected option’s price adjustment is measured against the default option it replaces. For example, on a $280 lamp whose standard shade has a $0 adjustment, choosing a shade with a $52 adjustment makes the configured price $332. Part preview profiles use the existing stylized shapes.

## Build and deploy

```sh
npm ci
npm run db:deploy
npm run build
npm run start
```

Supply a managed PostgreSQL database, a secret and the public HTTPS origin. Apply migrations before releasing the application. Configure the platform to forward the public host and protocol and terminate HTTPS. Back up the database and schedule periodic cleanup of abandoned carts. Choose the retention period for test orders, inquiries and subscriptions before using real customer data.

The included payment adapter produces **test orders only**. No card data is collected, and every test checkout is marked as such. Implement a live provider using hosted payment collection, verified webhooks, order reconciliation and an inventory reservation policy before accepting real orders. Shipping, sales tax and marketing email delivery are outside the sample checkout. An administrator can read inquiries in the dashboard, and subscriptions are persisted for future integration. The account flow uses Auth.js credentials and salted password hashes. Email verification, password recovery and review submission or moderation tooling still need integration before a public launch.

## Architecture

- **Catalog** — Server-rendered routes, cached public catalog, product and article structured data, sitemaps and route metadata. Filtered catalog URLs carry a canonical link to their base view. Search and private routes use noindex metadata. Categories with no active products show an empty state.
- **Commerce** — The server validates part IDs and quantity, recalculates each line price and stores bags by an opaque cookie ID. PostgreSQL checkout locks the bag, conditionally decrements stock inside its transaction and records a unique order ID. Fulfillment status is restricted to administrators. Prices use integer cents and USD.
- **Room preview** — The browser reads the photo and samples its brightness. It ranks the in-stock catalog by intended use, budget and finish contrast. Position and scale are adjustable. The lamp rendering is a stylized representation of the selected parts. There is no depth inference, shadow reconstruction or exact-size calibration. The photo is held in browser memory and discarded on navigation. The cart receives only configuration IDs, never photos.
- **Images and animation** — The actual hero image preloads. Product cards reserve their image space, use a light origin per model and reveal actions without shifting layout. CSS handles opacity and transform transitions, and the configurator uses Motion for its initial reveal. GSAP was omitted because there was no sequence that required it. Effects respect reduced motion.
- **Sample content** — The catalog has five products. The fixtures, compatibility, electrical details and availability are placeholders pending real specifications. Ratings and testimonials require genuine customer data. The initial homepage highlights the founding collection without making sales ranking claims.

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

## Asset provenance

The built-in ImageGen tool produced three originals. Local WebP outputs are in `public/images/`.

- `hero.webp` — Cinematic architectural photograph, with an ivory dome lamp and fluted ceramic base on the right, soft amber light, dark walnut and warm-black limewash, and unlit negative space on the left.
- `forma.webp`, `still.webp`, `halo.webp`, `trace.webp`, `axis.webp`, `detail.webp` — Crops from one 3 × 2 product contact sheet. It depicts a linen dome table lamp, a bronze arc floor lamp, an ivory disc pendant, an opal globe wall light, a slim bronze uplight, and a close-up of clay and fabric.
- `room.webp` — A dusk interior with a dark walnut sideboard, taupe armchair, travertine wall, and space to place a lamp in the room preview.




## Admin dashboard layout

The desktop sidebar and mobile menu link to Overview, Products, Lamp parts, Categories & collections, Orders, and Inbox. The dashboard uses the existing PostgreSQL data and role checks. Product and part editors display USD while the server continues storing cents. The dashboard routes are private and excluded from indexing.

## Product and part photos

In **Admin → Products** or **Admin → Lamp parts**, open an item and go to **Photos**. Save a new lamp or part before uploading. Select one or more JPEG, PNG, WebP, or AVIF photos, up to 12 MB each. Edit the photo descriptions and choose a primary photo. The primary lamp photo opens the storefront gallery. The primary part photo appears beside that option in the Lamp Studio.

Uploads are re-encoded as WebP, preserve transparency, and fit within 1800 × 1800 pixels. PostgreSQL stores the optimized photo bytes alongside the catalog and relationships, so a database backup includes the galleries. The dashboard sends one photo per request. Configure any reverse proxy to allow a multipart request slightly larger than 12 MB. Published photo URLs are served to the storefront.

Photo records belong to stable lamp and part IDs and have independent ordering. Pricing, shared stock, and the assembled preview geometry each use their own configuration data. Custom preview profiles or compatibility rules can evolve without republishing the photo galleries.

### Permanent removal

Open an archived product or part and scroll to **Permanent deletion**. The dashboard lists any references that keep the record in place. Confirm the deletion only after clearing the references that can be removed. Products are protected by saved variants, shopping bags, orders, wishlists, and reviews. Parts are protected by lamp defaults, saved configurations, shopping bags, and order snapshots. Archived lamps and cancelled orders still count.

A successful deletion removes the catalog entry, its gallery, and any unused media associated with it. Order and customer records remain available. This feature requires no database migration.

## Lamp activity indicator

Vesper uses a thin amber loading bar during foreground navigation and same-origin API activity. It clears when the last tracked operation finishes, including errors and aborts. Route prefetches and static assets are excluded. The bar leaves pointer input and keyboard focus with the page, and stays still when reduced motion is enabled.


import "dotenv/config";
import { db } from "../src/lib/db";
import { checkoutOrigin, egyptCheckoutMode } from "../src/lib/egypt-delivery";
import { paymobConfig } from "../src/lib/paymob";
import { emailDeliveryConfig } from "../src/lib/transactional-email";
import { adminMfaConfigured } from "../src/lib/admin-mfa";
import { missingLaunchChecks } from "../src/lib/product-checklist";

const profile = process.argv[2];
if (profile !== "staging" && profile !== "production") {
  throw Error("Usage: npm run release:check -- staging|production");
}
const staging = profile === "staging";
const failures: string[] = [];
if (!checkoutOrigin()?.startsWith("https://"))
  failures.push("Set APP_URL to the release HTTPS origin.");
if (!process.env.AUTH_SECRET) failures.push("Set AUTH_SECRET.");
if (process.env.VESPER_LOCAL_ADMIN_SETUP === "1")
  failures.push("Disable local administrator setup.");
if (egyptCheckoutMode() !== (staging ? "sandbox" : "live"))
  failures.push(
    staging
      ? "Set PAYMENT_MODE=egypt-sandbox."
      : "Set PAYMENT_MODE=egypt and approve the EGP catalog prices.",
  );
if (staging && process.env.SEO_INDEXING !== "off")
  failures.push("Set SEO_INDEXING=off on staging.");
if (!staging && process.env.SEO_INDEXING === "off")
  failures.push("Remove the staging indexing override from production.");
if (staging && (process.env.STAGING_ACCESS_PASSWORD?.length ?? 0) < 20)
  failures.push(
    "Set a long STAGING_ACCESS_PASSWORD for private staging access.",
  );
if (!staging && process.env.STAGING_ACCESS_PASSWORD)
  failures.push("Remove the staging access password from production.");
if (!paymobConfig(staging))
  failures.push(
    "Configure the Paymob Egypt keys and the card integration for this release.",
  );
if (!emailDeliveryConfig())
  failures.push(
    "Configure the transactional email provider and verified sender.",
  );
if (
  !staging &&
  (process.env.ADMIN_MFA_REQUIRED !== "1" || !adminMfaConfigured())
)
  failures.push(
    "Configure and require an authenticator for production administrators.",
  );
if (!db) failures.push("Configure PostgreSQL.");
if (db) {
  try {
    const market = await db.deliveryCountry.findUnique({
      where: { code: "EG" },
      select: {
        active: true,
        cash: true,
        card: true,
        defaultFee: true,
        cities: { where: { active: true }, take: 1 },
      },
    });
    if (!market?.active || !market.cash || !market.card)
      failures.push(
        "Enable Egypt, cash on delivery and card checkout in Admin → Delivery rates.",
      );
    if (market?.defaultFee == null && !market?.cities.length)
      failures.push(
        "Set an approved delivery fee for Egypt or at least one enabled city.",
      );
    const products = await db.product.count({ where: { active: true } });
    if (!products)
      failures.push("Publish at least one product for the release journey.");
    if (!staging) {
      const [admins, unenrolled] = await Promise.all([
        db.user.count({ where: { role: "ADMIN" } }),
        db.user.count({ where: { role: "ADMIN", mfaSecret: null } }),
      ]);
      if (!admins || unenrolled)
        failures.push("Enroll every production administrator in MFA.");
      const listings = await db.product.findMany({
        where: { active: true },
        select: {
          slug: true,
          checklist: true,
          previewEnabled: true,
          images: { take: 1, select: { id: true } },
        },
        orderBy: { slug: "asc" },
      });
      for (const listing of listings) {
        const missing = missingLaunchChecks(
          listing.checklist,
          listing.images.length > 0,
          listing.previewEnabled,
        );
        if (missing.length)
          failures.push(listing.slug + " needs " + missing.join(", ") + ".");
      }
      const policy = await db.editorialContent.findUnique({
        where: { key: "service-policy" },
        select: { value: true },
      });
      const terms = policy?.value;
      if (
        !terms ||
        typeof terms !== "object" ||
        Array.isArray(terms) ||
        terms.published !== true ||
        typeof terms.delivery !== "string" ||
        !terms.delivery.trim() ||
        typeof terms.returns !== "string" ||
        !terms.returns.trim()
      )
        failures.push(
          "Publish approved delivery and return terms under Admin → Storefront content.",
        );
    }
  } catch {
    failures.push(
      "PostgreSQL could not be checked. Verify connectivity and run npm run db:deploy.",
    );
  } finally {
    await db.$disconnect();
  }
}
if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exitCode = 1;
} else {
  console.info(
    profile +
      " configuration passed. Verify the hosted order journey and provider callbacks.",
  );
}

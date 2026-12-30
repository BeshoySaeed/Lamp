import { db } from "@/lib/db";
import { egyptCheckoutMode } from "@/lib/egypt-delivery";
import { isVerifiedMerchantProduct, merchantFeed } from "@/lib/merchant-feed";
import { paymobConfig } from "@/lib/paymob";
import { products } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  if (
    !db ||
    process.env.SEO_MERCHANT_FEED !== "on" ||
    process.env.SEO_INDEXING === "off" ||
    egyptCheckoutMode() !== "live"
  )
    return new Response(null, { status: 404 });
  const methods = [
    { cash: true },
    ...(paymobConfig(false) ? [{ card: true }] : []),
  ];
  const market = await db.deliveryCountry.findFirst({
    where: {
      code: "EG",
      active: true,
      AND: [
        { OR: methods },
        {
          OR: [
            { defaultFee: { not: null } },
            { cities: { some: { active: true } } },
          ],
        },
      ],
    },
    select: { code: true },
  });
  if (!market) return new Response(null, { status: 404 });
  const [lamps, records] = await Promise.all([
    products(),
    db.product.findMany({
      where: { active: true, images: { some: {} } },
      select: { slug: true, checklist: true },
    }),
  ]);
  const verified = new Set(
    records
      .filter(({ checklist }) => isVerifiedMerchantProduct(checklist))
      .map(({ slug }) => slug),
  );
  return new Response(
    merchantFeed(
      lamps.filter(({ slug, hasPhoto }) => hasPhoto && verified.has(slug)),
    ),
    {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}

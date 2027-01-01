import Link from "@/components/activity-link";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { products } from "@/lib/store";
import { ProductGrid } from "@/components/lighting";
import { PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
import { removeSavedLamp } from "@/app/actions";
export const dynamic = "force-dynamic";
export const metadata = seo(
  "Wishlist",
  "Save Vesper lamps to revisit later.",
  "/wishlist",
  undefined,
  true,
);
export default async function Wishlist() {
  const user = await currentUser();
  const saved =
    user && db
      ? await db.wishlist.findMany({
          where: { userId: user.id },
          include: { product: { select: { name: true, active: true } } },
        })
      : [];
  const active = new Set(
    saved
      .filter(({ product }) => product.active)
      .map(({ productSlug }) => productSlug),
  );
  const catalog = active.size
    ? (await products()).filter(({ slug }) => active.has(slug))
    : [];
  const unavailable = saved.filter(({ product }) => !product.active);
  return (
    <div className="wrap page">
      <PageIntro title="Wishlist" />
      {!user ? (
        <Link href="/account" className="button dark">
          Sign in to view your wishlist
        </Link>
      ) : saved.length ? (
        <>
          {catalog.length > 0 && (
            <ProductGrid products={catalog} heading="h2" />
          )}
          {catalog.map((p) => (
            <form key={p.slug} action={removeSavedLamp}>
              <input type="hidden" name="slug" value={p.slug} />
              <button className="arrow-link">Remove {p.name}</button>
            </form>
          ))}
          {unavailable.length > 0 && (
            <section className="section">
              <h2>Unavailable lamps</h2>
              <ul>
                {unavailable.map(({ productSlug, product }) => (
                  <li key={productSlug}>
                    <form action={removeSavedLamp}>
                      <input type="hidden" name="slug" value={productSlug} />
                      <button className="arrow-link">
                        Remove {product.name}
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <p>Your wishlist is empty.</p>
      )}
    </div>
  );
}

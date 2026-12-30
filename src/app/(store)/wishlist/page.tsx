import Link from "@/components/activity-link";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { products } from "@/lib/store";
import { ProductGrid } from "@/components/lighting";
import { PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
import { toggleWishlist } from "@/app/actions";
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
      ? await db.wishlist.findMany({ where: { userId: user.id } })
      : [];
  const catalog = (await products()).filter((p) =>
    saved.some((r) => r.productSlug === p.slug),
  );
  return (
    <div className="wrap page">
      <PageIntro title="Wishlist" />
      {!user ? (
        <Link href="/account" className="button dark">
          Sign in to view your wishlist
        </Link>
      ) : catalog.length ? (
        <>
          <ProductGrid products={catalog} heading="h2" />
          {catalog.map((p) => (
            <form key={p.slug} action={toggleWishlist}>
              <input type="hidden" name="slug" value={p.slug} />
              <button className="arrow-link">Remove {p.name}</button>
            </form>
          ))}
        </>
      ) : (
        <p>Your wishlist is empty.</p>
      )}
    </div>
  );
}

import Link from "@/components/activity-link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Heart } from "lucide-react";
import { currentUser } from "@/auth";
import {
  product,
  products,
  productImages,
  reviews,
  storedVariants,
} from "@/lib/store";
import { db } from "@/lib/db";
import { money, categoryName } from "@/lib/catalog";
import { getParts } from "@/lib/parts-store";
import { configurationQuote } from "@/lib/part-stock";
import { configSchema } from "@/lib/schema";
import { absolute, crumbData, seo } from "@/lib/seo";
import { Breadcrumbs, StructuredData } from "@/components/site";
import { ProductGallery, ProductGrid } from "@/components/lighting";
import { AddToBag } from "@/components/shopping";
import { toggleWishlist } from "@/app/actions";
type Params = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Params) {
  const p = await product((await params).slug);
  return p ? seo(p.name + " lamp", p.summary, "/shop/" + p.slug, p.image) : {};
}
export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const [p, all, images, feedback, variants, user, parts] = await Promise.all([
    product(slug),
    products(),
    productImages(slug),
    reviews(slug),
    storedVariants(slug),
    currentUser(),
    getParts(),
  ]);
  if (!p) notFound();
  const saved =
    db &&
    user &&
    (await db.wishlist.findUnique({
      where: { userId_productSlug: { userId: user.id, productSlug: slug } },
    }));
  const productUrl = "/shop/" + p.slug;
  const article = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    image: [absolute(p.image)],
    description: p.summary,
    sku: p.slug,
    material: p.material,
    brand: { "@type": "Brand", name: "Vesper" },
    offers: {
      "@type": "Offer",
      url: absolute(productUrl),
      priceCurrency: "USD",
      price: (p.price / 100).toFixed(2),
      availability:
        "https://schema.org/" + (p.stock ? "InStock" : "OutOfStock"),
    },
    ...(feedback.length
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(
              (
                feedback.reduce((s, r) => s + r.rating, 0) / feedback.length
              ).toFixed(1),
            ),
            reviewCount: feedback.length,
          },
        }
      : {}),
  };
  return (
    <div className="wrap page">
      <Breadcrumbs
        items={[{ label: "Shop", href: "/shop" }, { label: p.name }]}
      />
      <StructuredData data={article} />
      <StructuredData
        data={crumbData([
          { name: "Shop", path: "/shop" },
          { name: p.name, path: productUrl },
        ])}
      />
      <div className="detail-grid">
        <ProductGallery product={p} images={images} />
        <div className="detail-copy">
          <p className="eyebrow">{categoryName(p.category)}</p>
          <h1>{p.name}</h1>
          <p className="detail-price">{money(p.price)}</p>
          <p>{p.summary}</p>
          <p className="form-note">{p.stock ? "In stock" : "Sold out"}</p>
          <div className="purchase-row">
            <AddToBag slug={p.slug} config={p.config} disabled={!p.stock} />
            <form action={toggleWishlist}>
              <input type="hidden" name="slug" value={p.slug} />
              <button
                className="icon-button favorite"
                aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
              >
                <Heart size={21} fill={saved ? "currentColor" : "none"} />
              </button>
            </form>
          </div>
          <div className="detail-links">
            {p.customizable !== false && (
              <Link href={"/studio?lamp=" + p.slug}>
                Customize this lamp <ArrowUpRight size={15} />
              </Link>
            )}
            <Link href={"/room-preview?lamp=" + p.slug}>
              See it in your room <ArrowUpRight size={15} />
            </Link>
          </div>
          <dl className="specs">
            <div>
              <dt>Materials</dt>
              <dd>{p.material}</dd>
            </div>
            <div>
              <dt>Dimensions</dt>
              <dd>{p.dimensions}</dd>
            </div>
            <div>
              <dt>Studio configuration</dt>
              <dd>{configurationQuote(p, p.config, parts).label}</dd>
            </div>
            <div>
              <dt>Installation</dt>
              <dd>
                {["pendant", "wall", "chandelier"].includes(p.category)
                  ? "Hardwired fixture. Use a qualified installer and follow the supplied instructions."
                  : "Freestanding lamp. Set on a level surface and follow the supplied assembly instructions."}
              </dd>
            </div>
          </dl>
          {p.customizable !== false && variants.length > 1 && (
            <section>
              <h2>Studio variants</h2>
              {variants.map((x) => (
                <div className="variant-row" key={x.id}>
                  <span>{x.name}</span>
                  <AddToBag
                    small
                    slug={p.slug}
                    config={configSchema.parse(x.config)}
                    disabled={!p.stock}
                  />
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      <section className="section">
        <h2>Customer reviews</h2>
        {feedback.length ? (
          feedback.map((r) => (
            <article className="review" key={r.id}>
              <strong>
                {r.user.name} · {r.rating}/5
              </strong>
              <p>{r.body}</p>
            </article>
          ))
        ) : (
          <p>No published reviews yet.</p>
        )}
      </section>
      <section>
        <h2>More from Vesper</h2>
        <ProductGrid
          products={all.filter((x) => x.slug !== p.slug).slice(0, 3)}
        />
      </section>
    </div>
  );
}

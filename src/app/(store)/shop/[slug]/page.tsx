import Link from "@/components/activity-link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Heart } from "lucide-react";
import { currentUser } from "@/auth";
import {
  product,
  products,
  productImages,
  productSpecifications,
  reviews,
  reviewSummary,
  storedVariants,
} from "@/lib/store";
import { db } from "@/lib/db";
import { money, categoryName, storeCurrency } from "@/lib/catalog";
import { getParts } from "@/lib/parts-store";
import { configurationQuote } from "@/lib/part-stock";
import { configSchema } from "@/lib/schema";
import { lampPlacement } from "@/lib/lamp-placement";
import {
  absolute,
  crumbData,
  organizationId,
  productTitle,
  seo,
} from "@/lib/seo";
import { Breadcrumbs, StructuredData } from "@/components/site";
import { ProductGallery, ProductGrid } from "@/components/lighting";
import { AddToBag } from "@/components/shopping";
import { CatalogActivity } from "@/components/catalog-activity";
import { toggleWishlist } from "@/app/actions";
import { ProductReviewForm } from "@/components/product-review-form";
type Params = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Params) {
  const p = await product((await params).slug);
  if (!p) return {};
  const title = productTitle(p.name, p.category);
  return seo(
    p.seoTitle || title,
    p.seoDescription || p.summary,
    "/shop/" + p.slug,
    p.hasPhoto === false
      ? null
      : {
          url: p.image,
          alt: p.imageAlt ?? title,
        },
  );
}
export default async function ProductPage({
  params,
  searchParams,
}: Params & {
  searchParams: Promise<{ review?: string }>;
}) {
  const { slug } = await params;
  const [
    p,
    all,
    images,
    feedback,
    variants,
    user,
    parts,
    specifications,
    summary,
    query,
  ] = await Promise.all([
    product(slug),
    products(),
    productImages(slug),
    reviews(slug),
    storedVariants(slug),
    currentUser(),
    getParts(),
    productSpecifications(slug),
    reviewSummary(slug),
    searchParams,
  ]);
  if (!p) notFound();
  const reviewCount = summary?._count ?? 0;
  const averageRating = Number((summary?._avg.rating ?? 0).toFixed(1));
  const saved =
    db &&
    user &&
    (await db.wishlist.findUnique({
      where: { userId_productSlug: { userId: user.id, productSlug: slug } },
    }));
  const productUrl = "/shop/" + p.slug;
  const placement = lampPlacement[p.category];
  const canonicalUrl = absolute(productUrl);
  const specificationRows = specifications.flatMap(({ rows }) => rows);
  const material = specificationRows.find(
    ({ key }) => key === "materials",
  )?.value;
  const fitProperties = specificationRows
    .filter(
      ({ key }) =>
        ["dimensions", "weight", "fit"].includes(key) ||
        key.startsWith("custom:"),
    )
    .map(({ key, value, label }) => ({
      "@type": "PropertyValue",
      name:
        key === "dimensions"
          ? "Dimensions"
          : key === "weight"
            ? "Weight"
            : key === "fit"
              ? "Fit and mounting dimensions"
              : label,
      value,
    }));
  const pricingProduct = { ...p, stock: p.baseStock ?? p.stock };
  const defaultQuote = configurationQuote(pricingProduct, p.config, parts);
  const presets = variants.flatMap((variant) => {
    const config = configSchema.safeParse(variant.config).data;
    if (!config) return [];
    const quote = configurationQuote(pricingProduct, config, parts);
    return quote.valid ? [{ ...variant, config, quote }] : [];
  });
  const related = all
    .filter((lamp) => lamp.slug !== p.slug)
    .sort(
      (a, b) =>
        Number(b.category === p.category) - Number(a.category === p.category) ||
        Number(b.collection === p.collection) -
          Number(a.collection === p.collection) ||
        Math.abs(a.price - p.price) - Math.abs(b.price - p.price),
    )
    .slice(0, 3);
  const hasPhoto = p.hasPhoto !== false || images.length > 0;
  const imageUrls = hasPhoto
    ? [
        ...new Set(
          [
            ...(p.hasPhoto === false ? [] : [p.image]),
            ...images.map(({ url }) => url),
          ].map(absolute),
        ),
      ]
    : [];
  const productData = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": canonicalUrl + "#product",
    url: canonicalUrl,
    name: productTitle(p.name, p.category),
    ...(imageUrls.length ? { image: imageUrls } : {}),
    description: p.summary,
    sku: p.slug,
    category: p.categoryLabel ?? categoryName(p.category),
    ...(material ? { material } : {}),
    ...(fitProperties.length ? { additionalProperty: fitProperties } : {}),
    brand: { "@type": "Brand", name: "Vesper" },
    offers: {
      "@type": "Offer",
      seller: {
        "@type": "Organization",
        "@id": organizationId(),
        name: "Vesper",
      },
      url: canonicalUrl,
      priceCurrency: storeCurrency,
      price: (p.price / 100).toFixed(2),
      availability:
        "https://schema.org/" + (p.stock ? "InStock" : "OutOfStock"),
    },
    ...(reviewCount
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: averageRating,
            reviewCount,
          },
        }
      : {}),
  };
  return (
    <div className="wrap page product-page">
      <CatalogActivity activity={{ event: "product_view", slug }} />
      <Breadcrumbs
        items={[{ label: "Shop", href: "/shop" }, { label: p.name }]}
      />
      <StructuredData data={productData} />
      <StructuredData
        data={crumbData([
          { name: "Shop", path: "/shop" },
          { name: p.name, path: productUrl },
        ])}
      />
      <div
        className={
          hasPhoto
            ? "detail-grid product-detail"
            : "product-detail product-detail-text"
        }
      >
        {hasPhoto && (
          <ProductGallery key={p.slug} product={p} images={images} />
        )}
        <div className="detail-copy">
          <p className="eyebrow">
            {p.categoryLabel ?? categoryName(p.category)}
          </p>
          <h1>{p.name}</h1>
          <p>{p.summary}</p>
          <Link href="/shipping-returns" className="form-note">
            Delivery, returns and warranty
          </Link>
          {!hasPhoto && (
            <p className="form-note">Product photos aren’t available yet.</p>
          )}
          <div className="product-price-line">
            <p className="detail-price">{money(p.price)}</p>
            <p className="product-availability" data-stock={Boolean(p.stock)}>
              {p.stock ? "In stock" : "Sold out"}
            </p>
          </div>
          <p className="product-build">
            <span>Standard build</span> {defaultQuote.label}
          </p>
          <div className="purchase-row">
            <AddToBag
              slug={p.slug}
              config={p.config}
              expectedUnit={defaultQuote.price}
              disabled={!p.stock}
              analyticsSource="product"
            />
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
          <div className="detail-links product-tools">
            {p.customizable !== false && (
              <Link href={"/studio?lamp=" + p.slug}>
                Customize this lamp <ArrowUpRight size={15} />
              </Link>
            )}
            {p.previewEnabled !== false && (
              <Link href={"/room-preview?lamp=" + p.slug}>
                See it in your room <ArrowUpRight size={15} />
              </Link>
            )}
            <a href="#fit-and-specifications">Fit &amp; specifications</a>
          </div>
          {p.customizable !== false && presets.length > 1 && (
            <section>
              <h2>Studio variants</h2>
              {presets.map((x) => (
                <div className="variant-row" key={x.id}>
                  <span>
                    {x.name} · {money(x.quote.price)}
                    {x.quote.stock === 0 ? " · Sold out" : ""}
                  </span>
                  <AddToBag
                    small
                    analyticsSource="product"
                    slug={p.slug}
                    config={x.config}
                    expectedUnit={x.quote.price}
                    disabled={!x.quote.stock}
                  />
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      <section
        id="fit-and-specifications"
        className="section product-specifications"
        aria-labelledby="product-spec-heading"
      >
        <h2 id="product-spec-heading">Fit &amp; specifications</h2>
        {placement && <p>{placement.measure}</p>}
        {specifications.length ? (
          <div className="specification-grid">
            {specifications.map(({ title, rows }) => (
              <div key={title}>
                <h3>{title}</h3>
                <dl className="specs">
                  {rows.map(({ key, label, value }) => (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        ) : (
          <p className="form-note">
            Verified specifications are pending.{" "}
            <Link href="/contact">Ask Vesper about fit or installation.</Link>
          </p>
        )}
      </section>
      <section className="section" id="reviews" aria-labelledby="reviews-title">
        <h2 id="reviews-title">Customer reviews</h2>
        {reviewCount > 0 && (
          <p>
            {averageRating} out of 5 · {reviewCount}{" "}
            {reviewCount === 1 ? "review" : "reviews"}
          </p>
        )}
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
        <ProductReviewForm
          slug={slug}
          userId={user?.id}
          status={query.review}
        />
      </section>
      {related.length > 0 && (
        <section>
          <h2>More from Vesper</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}

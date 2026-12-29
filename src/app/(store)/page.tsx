import Image from "next/image";
import Link from "@/components/activity-link";
import { ArrowRight, ArrowUpRight, Layers3, Sun, Camera } from "lucide-react";
import { AnimatedHero } from "@/components/hero";
import { RoomVignette } from "@/components/room-vignette";
import { ProductGrid } from "@/components/lighting";
import { Newsletter } from "@/components/site";
import { getArticles, getCategories, products } from "@/lib/store";
import { seo } from "@/lib/seo";
export const revalidate = 60;
export const metadata = seo(
  "Modular Architectural Lighting",
  "Modular lighting for the way you live. Choose a Vesper lamp, design your own and preview it in your room.",
  "/",
);
export default async function Home() {
  const [catalog, categories, articles] = await Promise.all([
    products(),
    getCategories(),
    getArticles(),
  ]);
  const featured = ["forma", "still", "halo"].flatMap((slug) =>
    catalog.filter((p) => p.slug === slug),
  );
  return (
    <>
      <AnimatedHero />
      <div className="benefits">
        <div className="wrap benefits-inner">
          <span>
            <Layers3 size={18} /> Interchangeable parts
          </span>
          <span>
            <Sun size={18} /> Lighting you can preview
          </span>
          <span>
            <Camera size={18} /> See it in your room
          </span>
        </div>
      </div>
      <section className="wrap section" id="collection">
        <div className="section-heading">
          <div>
            <p className="eyebrow">THE FOUNDING COLLECTION</p>
            <h2>A Study in Light</h2>
            <p>
              Five original forms. A shared system of shades, structures and
              finishes.
            </p>
          </div>
          <Link className="arrow-link" href="/collections">
            View collections <ArrowUpRight size={17} />
          </Link>
        </div>
        <ProductGrid
          products={featured.length ? featured : catalog.slice(0, 3)}
        />
      </section>
      <section className="room-feature">
        <RoomVignette />
        <div className="feature-copy">
          <p className="eyebrow">
            <span className="light-dot" /> THE ROOM PREVIEW
          </p>
          <h2>
            See it where
            <br />
            <em>you live.</em>
          </h2>
          <p>
            Upload a photo, find lamps for the space and see how your chosen
            configuration fits before you order.
          </p>
          <Link className="button gold" href="/room-preview">
            Try the room preview <ArrowUpRight size={17} />
          </Link>
        </div>
      </section>
      <section className="wrap section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">SHOP BY CATEGORY</p>
            <h2>Find your light</h2>
          </div>
          <Link href="/shop" className="arrow-link">
            Shop all lighting <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="category-list">
          {categories.map((c) => (
            <Link href={"/category/" + c.slug} key={c.slug}>
              <span>{c.name}</span>
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
      </section>
      <section className="wrap section section-top">
        <div className="section-heading">
          <div>
            <p className="eyebrow">VESPER STUDIO</p>
            <h2>Built to change</h2>
            <p>
              Our shades, structures and finishes work across the founding
              collection, so you can change a lamp as your room evolves.
            </p>
          </div>
          <Link href="/about" className="arrow-link">
            Our story <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
      <section className="wrap section section-top">
        <div className="section-heading">
          <div>
            <p className="eyebrow">THE JOURNAL</p>
            <h2>Living with light</h2>
          </div>
          <Link href="/inspiration" className="arrow-link">
            Explore interiors <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="editorial-grid">
          {articles.slice(0, 3).map((a) => (
            <Link
              className="editorial-card"
              href={"/journal/" + a.slug}
              key={a.slug}
            >
              <div>
                <Image
                  src={a.image}
                  alt=""
                  fill
                  sizes="(max-width:650px) 90vw, 33vw"
                />
              </div>
              <h3>
                {a.title} <ArrowUpRight size={18} />
              </h3>
              <p>{a.description}</p>
            </Link>
          ))}
        </div>
      </section>
      <Newsletter />
    </>
  );
}

import Image from "next/image";
import Link from "@/components/activity-link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { AnimatedHero } from "@/components/hero";
import { LampModel } from "@/components/lamp-model";
import { RoomVignette } from "@/components/room-vignette";
import { Newsletter, StructuredData } from "@/components/site";
import { getArticles, getCategories, products } from "@/lib/store";
import { categoryName, money, type Product } from "@/lib/catalog";
import { lampBuildHref } from "@/lib/lamp-build";
import { getParts } from "@/lib/parts-store";
import { configurationQuote, type LampPart } from "@/lib/part-stock";
import { getFeaturedLamps } from "@/lib/merchandising";
import { absolute, organizationId, seo, websiteId } from "@/lib/seo";
import { getHomeContent, getRoomScene } from "@/lib/editorial";
export const revalidate = 60;
export async function generateMetadata() {
  const [content, catalog] = await Promise.all([getHomeContent(), products()]);
  const lamp = getFeaturedLamps(catalog).find(
    ({ hasPhoto, image }) =>
      hasPhoto !== false && image !== "/images/detail.webp",
  );
  const image = content.image
    ? { url: content.image, alt: content.heroAlt }
    : lamp
      ? { url: lamp.image, alt: lamp.imageAlt ?? lamp.name }
      : undefined;
  return seo("Modular Architectural Lighting", content.heroCopy, "/", image);
}

function findShadeExample(lamps: Product[], parts: LampPart[]) {
  const shades = parts.filter(({ kind, active }) => kind === "shade" && active);
  for (const lamp of lamps) {
    if (
      lamp.stock < 1 ||
      lamp.customizable === false ||
      lamp.previewEnabled === false
    )
      continue;
    const standard = shades.find(({ id }) => id === lamp.config.shade);
    if (!standard) continue;
    const alternate = shades.find(
      ({ id, profile }) =>
        id !== standard.id &&
        profile !== standard.profile &&
        configurationQuote(
          { ...lamp, stock: lamp.baseStock ?? lamp.stock },
          { ...lamp.config, shade: id },
          parts,
        ).stock > 0,
    );
    if (alternate) return { lamp, shades: [standard, alternate] };
  }
}

export default async function Home() {
  const [catalog, categories, articles, parts, content, room] =
    await Promise.all([
      products(),
      getCategories(),
      getArticles(),
      getParts(),
      getHomeContent(),
      getRoomScene("reading"),
    ]);
  const featured = getFeaturedLamps(catalog);
  const homeLamps = featured.length ? featured : catalog.slice(0, 5);
  const heroLamp = featured.find(
    ({ image }) => image !== "/images/detail.webp",
  );
  const shadeExample = findShadeExample(
    [
      ...featured,
      ...catalog.filter((lamp) => lamp.merchandising?.homeOrder === undefined),
    ],
    parts,
  );
  const example = shadeExample?.lamp;
  const populatedCategories = categories.filter(({ slug }) =>
    catalog.some(({ category }) => category === slug),
  );

  return (
    <>
      <StructuredData
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": organizationId(),
              name: "Vesper",
              url: absolute("/"),
              logo: absolute("/favicon.svg"),
            },
            {
              "@type": "WebSite",
              "@id": websiteId(),
              name: "Vesper",
              url: absolute("/"),
              inLanguage: "en",
              publisher: { "@id": organizationId() },
            },
          ],
        }}
      />
      <AnimatedHero
        image={content.image ?? heroLamp?.image}
        title={content.heroTitle}
        accent={content.heroAccent}
        copy={content.heroCopy}
        alt={
          content.image
            ? content.heroAlt
            : heroLamp && (heroLamp.imageAlt ?? heroLamp.name + " lamp")
        }
      />
      <section className="wrap section" id="collection">
        <div className="section-heading home-collection-heading">
          <div>
            <h2>{content.collectionTitle}</h2>
            <p>{content.collectionCopy}</p>
          </div>
          <Link className="arrow-link" href="/shop">
            Browse the Shop <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
        {homeLamps.length ? (
          <div className="home-lamps" data-editorial={homeLamps.length === 5}>
            {homeLamps.map((lamp, index) => (
              <article className="home-lamp" key={lamp.slug}>
                <div
                  className="home-lamp-photo"
                  data-fit={
                    lamp.category === "floor" ||
                    lamp.category === "architectural"
                      ? "full"
                      : undefined
                  }
                >
                  <Image
                    src={lamp.image}
                    alt={lamp.imageAlt ?? lamp.name + " lamp"}
                    fill
                    sizes={
                      index === 0 && homeLamps.length === 5
                        ? "(max-width: 540px) 92vw, (max-width: 950px) 46vw, 36vw"
                        : "(max-width: 540px) 42vw, (max-width: 950px) 46vw, 30vw"
                    }
                  />
                </div>
                <div className="home-lamp-caption">
                  <div className="home-lamp-title">
                    <div>
                      <p className="eyebrow">
                        {lamp.categoryLabel ??
                          categoryName(lamp.category) ??
                          "Lighting"}
                      </p>
                      <h3>
                        <Link
                          href={"/shop/" + lamp.slug}
                          className="home-lamp-link"
                        >
                          {lamp.name}{" "}
                          <ArrowUpRight size={16} aria-hidden="true" />
                        </Link>
                      </h3>
                    </div>
                    <span>{money(lamp.price)}</span>
                  </div>
                  <p>{lamp.merchandising?.homeStory || lamp.summary}</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p>No lamps are currently listed.</p>
        )}
      </section>
      <section
        className="wrap section section-top home-studio"
        aria-labelledby="home-studio-title"
      >
        <div className="home-studio-copy">
          <h2 id="home-studio-title">{content.studioTitle}</h2>
          <p>{content.studioCopy}</p>
          <Link
            className="button dark"
            href={example ? "/studio?lamp=" + example.slug : "/studio"}
          >
            Open Lamp Studio <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
        {example && shadeExample && (
          <div
            className="home-shade-pair"
            aria-label={example.name + " shade options"}
          >
            {shadeExample.shades.map((shade) => {
              const config = { ...example.config, shade: shade.id };
              return (
                <Link
                  key={shade.id}
                  className="home-shade"
                  href={lampBuildHref("/studio", {
                    slug: example.slug,
                    config,
                  })}
                >
                  <div className="studio-preview">
                    <div className="render-position">
                      <LampModel
                        config={config}
                        lit
                        category={example.category}
                        catalog={parts}
                      />
                    </div>
                  </div>
                  <span>
                    {example.name} with {shade.name.toLowerCase()}{" "}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
      <section className="room-feature" aria-labelledby="home-room-title">
        <RoomVignette image={room.image} alt={room.alt} />
        <div className="feature-copy">
          <h2 id="home-room-title">
            {content.roomTitle} <em>{content.roomAccent}</em>
          </h2>
          <p>{content.roomCopy}</p>
          <Link className="button gold" href="/room-preview">
            Try Room Preview <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>
      <section className="wrap section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">SHOP BY CATEGORY</p>
            <h2>{content.categoryTitle}</h2>
          </div>
          <Link href="/shop" className="arrow-link">
            Shop all lighting <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="category-list">
          {populatedCategories.map((c) => (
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
            <p className="eyebrow">THE JOURNAL</p>
            <h2>{content.journalTitle}</h2>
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
      <Newsletter
        title={content.newsletterTitle}
        copy={content.newsletterCopy}
      />
    </>
  );
}

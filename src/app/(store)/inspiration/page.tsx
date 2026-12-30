import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import Link from "@/components/activity-link";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { categoryName, money } from "@/lib/catalog";
import { lampBuildHref } from "@/lib/lamp-build";
import { getRoomScene } from "@/lib/editorial";
import { roomCollectionSamples } from "@/lib/room-collections";
import { crumbData, seo } from "@/lib/seo";
import { products } from "@/lib/store";
import { getRoomLamps } from "@/lib/merchandising";

const title = "Lighting inspiration";
const description =
  "Shop three rooms from the Vesper collection. Find a lamp for a reading corner, a dining table or the hallway, then try it in Room Preview.";
export const metadata = seo(
  title,
  description,
  "/inspiration",
  "/images/room.webp",
);

export default async function Inspiration() {
  const [catalog, scenes] = await Promise.all([
    products(),
    Promise.all(
      roomCollectionSamples.map(async (sample) => ({
        sample,
        ...(await getRoomScene(sample)),
      })),
    ),
  ]);
  return (
    <div className="wrap page inspiration-page">
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
      <StructuredData
        data={crumbData([{ name: title, path: "/inspiration" }])}
      />
      <nav className="inspiration-nav" aria-label="Shop by room">
        {scenes.map(({ sample, label }) => (
          <a key={sample} href={"#" + sample} className="choice">
            {label}
          </a>
        ))}
      </nav>
      {scenes.map((room) => {
        const { sample, title, description } = room;
        const featured = getRoomLamps(catalog, sample);
        return (
          <section
            className="room-story"
            key={sample}
            id={sample}
            aria-labelledby={sample + "-title"}
          >
            <div className="room-story-intro">
              <h2 id={sample + "-title"}>{title}</h2>
              <p>{description}</p>
            </div>
            <div className="room-story-photo">
              <Image
                src={room.image}
                alt={room.alt}
                fill
                sizes="(max-width: 540px) calc(100vw - 30px), (max-width: 850px) 94vw, (max-width: 1440px) 52vw, 720px"
              />
            </div>
            <div className="room-story-lamps">
              {featured.length ? (
                featured.map(({ lamp, placement }) => (
                  <article className="room-story-lamp" key={lamp.slug}>
                    <div className="room-story-thumbnail">
                      <Image src={lamp.image} alt="" fill sizes="80px" />
                    </div>
                    <div>
                      <div className="room-story-lamp-heading">
                        <div>
                          <p className="eyebrow">
                            {lamp.categoryLabel ??
                              categoryName(lamp.category) ??
                              "Lighting"}
                          </p>
                          <h3>{lamp.name}</h3>
                        </div>
                        <strong>{money(lamp.price)}</strong>
                      </div>
                      <p>{placement}</p>
                      <div className="room-story-actions">
                        <Link
                          href={"/shop/" + lamp.slug}
                          className="arrow-link"
                        >
                          View {lamp.name}
                        </Link>
                        {lamp.previewEnabled !== false && (
                          <Link
                            href={lampBuildHref("/room-preview", lamp, sample)}
                            className="arrow-link"
                            aria-label={"Room Preview for " + lamp.name}
                          >
                            Room Preview{" "}
                            <ArrowUpRight size={15} aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </article>
                ))
              ) : (
                <Link href="/shop" className="arrow-link">
                  Browse the Shop <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

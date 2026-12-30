import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import Link from "@/components/activity-link";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { getRoomScene } from "@/lib/editorial";
import {
  roomCollectionPath,
  roomCollectionSamples,
} from "@/lib/room-collections";
import { crumbData, seo } from "@/lib/seo";
import { getCollections, products } from "@/lib/store";
import { getRoomLamps } from "@/lib/merchandising";

const title = "Collections";
const description =
  "Find lighting for a reading corner, a dining table or a hallway, or explore the Vesper design collections.";
export const metadata = seo(
  title,
  description,
  "/collections",
  "/images/room.webp",
);
export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  const [collections, lamps] = await Promise.all([
    getCollections(),
    products(),
  ]);
  const roomCards = await Promise.all(
    roomCollectionSamples.map(async (sample) => {
      const story = await getRoomScene(sample);
      return {
        name: story.label,
        description: story.description,
        image: story.image,
        href: roomCollectionPath(sample),
        lamps: getRoomLamps(lamps, sample).map(({ lamp }) => lamp.name),
      };
    }),
  );
  const populatedCollections = new Set(lamps.map((lamp) => lamp.collection));
  const designCards = collections
    .filter(({ slug }) => populatedCollections.has(slug))
    .map((collection) => ({
      ...collection,
      href: "/collections/" + collection.slug,
    }));

  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
      <StructuredData
        data={crumbData([{ name: title, path: "/collections" }])}
      />
      <CollectionSection title="Browse by room or use" cards={roomCards} />
      <CollectionSection title="Design collections" cards={designCards} />
    </div>
  );
}

function CollectionSection({
  title,
  cards,
}: {
  title: string;
  cards: {
    name: string;
    description: string;
    image: string;
    href: string;
    lamps?: string[];
  }[];
}) {
  if (!cards.length) return null;
  return (
    <section className="collection-section">
      <h2>{title}</h2>
      <div className="editorial-grid">
        {cards.map((card) => (
          <article className="editorial-card" key={card.href}>
            <div>
              <Image
                src={card.image}
                alt=""
                fill
                sizes="(max-width: 650px) 94vw, 33vw"
              />
            </div>
            <h3>
              <Link href={card.href} className="collection-card-link">
                {card.name} <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </h3>
            <p>{card.description}</p>
            {!!card.lamps?.length && (
              <p className="collection-lamp-names">{card.lamps.join(" · ")}</p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import Link from "@/components/activity-link";
import { LampProductCard } from "@/components/lighting";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { RoomCollectionLinks } from "@/components/room-collection-links";
import { getRoomScene } from "@/lib/editorial";
import {
  roomCollectionPath,
  roomCollectionSamples,
} from "@/lib/room-collections";
import { readRoomSample } from "@/lib/room-samples";
import { crumbData, seo } from "@/lib/seo";
import { products } from "@/lib/store";
import { getRoomLamps } from "@/lib/merchandising";

type Props = { params: Promise<{ sample: string }> };

export async function generateMetadata({ params }: Props) {
  const sample = readRoomSample((await params).sample);
  if (!sample) return {};
  const room = await getRoomScene(sample);
  const featured = getRoomLamps(await products(), sample);
  return seo(
    room.label + " lighting",
    room.description,
    roomCollectionPath(sample),
    { url: room.image, alt: room.alt },
    featured.length === 0,
  );
}

export default async function RoomCollectionPage({ params }: Props) {
  const sample = readRoomSample((await params).sample);
  if (!sample) notFound();
  const [room, scenes] = await Promise.all([
    getRoomScene(sample),
    Promise.all(
      roomCollectionSamples.map(async (option) => ({
        option,
        label: (await getRoomScene(option)).label,
      })),
    ),
  ]);
  const title = room.label + " lighting";
  const featured = getRoomLamps(await products(), sample);
  return (
    <div className="wrap page">
      <Breadcrumbs
        items={[
          { label: "Collections", href: "/collections" },
          { label: title },
        ]}
      />
      <PageIntro title={title} description={room.description} />
      <StructuredData
        data={crumbData([
          { name: "Collections", path: "/collections" },
          { name: title, path: roomCollectionPath(sample) },
        ])}
      />
      <nav className="inspiration-nav" aria-label="Browse by room or use">
        {scenes.map(({ option, label }) => (
          <Link
            key={option}
            href={roomCollectionPath(option)}
            className="choice"
            aria-current={option === sample ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <section
        className="collection-room-intro"
        aria-labelledby="collection-room-heading"
      >
        <div className="collection-room-photo">
          <Image
            src={room.image}
            alt={room.alt}
            fill
            sizes="(max-width: 800px) 94vw, (max-width: 1440px) 64vw, 880px"
          />
        </div>
        <div className="collection-room-resources">
          <h2 id="collection-room-heading">{room.title}</h2>
          <RoomCollectionLinks sample={sample} />
        </div>
      </section>
      <section className="collection-section collection-room-products">
        <h2>Lamps for this space</h2>
        {featured.length > 0 ? (
          <div className="product-grid">
            {featured.map(({ lamp, placement }) => (
              <div key={lamp.slug}>
                <LampProductCard product={lamp} heading="h3" />
                <p className="collection-placement">{placement}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">
            <p>There are no lamps listed for this space right now.</p>
            <Link href="/shop" className="arrow-link">
              Browse all lamps <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

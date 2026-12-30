import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Link from "@/components/activity-link";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { getRoomScene } from "@/lib/editorial";
import type { RoomSample } from "@/lib/room-samples";
import { absolute, crumbData, organizationId, seo } from "@/lib/seo";
import { getArticles, products } from "@/lib/store";
import { getRoomLamps } from "@/lib/merchandising";

type Props = { params: Promise<{ slug: string }> };

async function journalEntry(slug: string) {
  return (await getArticles()).find((entry) => entry.slug === slug);
}
function publishedDate(
  entry: NonNullable<Awaited<ReturnType<typeof journalEntry>>>,
) {
  return "publishedAt" in entry && entry.publishedAt instanceof Date
    ? entry.publishedAt.toISOString()
    : undefined;
}

export async function generateMetadata({ params }: Props) {
  const entry = await journalEntry((await params).slug);
  if (!entry) return {};
  const metadata = seo(
    entry.title,
    entry.description,
    "/journal/" + entry.slug,
    entry.kind === "guide"
      ? { url: entry.image, alt: entry.imageAlt }
      : entry.image,
  );
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article" as const,
      publishedTime: publishedDate(entry),
    },
  };
}

async function GuideLinks({ sample }: { sample: RoomSample }) {
  const story = await getRoomScene(sample);
  const featured = getRoomLamps(await products(), sample);
  return (
    <aside
      className="journal-guide-links"
      aria-labelledby="guide-related-heading"
    >
      <h2 id="guide-related-heading">
        {featured.length ? "Lamps for this space" : "Explore the room"}
      </h2>
      {featured.length > 0 && (
        <ul>
          {featured.map(({ lamp }) => (
            <li key={lamp.slug}>
              <Link href={"/shop/" + lamp.slug}>
                <span className="journal-lamp-photo">
                  <Image src={lamp.image} alt="" fill sizes="56px" />
                </span>
                <span>View {lamp.name}</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href={"/inspiration#" + sample} className="arrow-link">
        See the {story.label.toLowerCase()} example{" "}
        <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </aside>
  );
}

export default async function JournalEntryPage({ params }: Props) {
  const { slug } = await params;
  const entry = await journalEntry(slug);
  if (!entry) notFound();
  const path = "/journal/" + entry.slug;
  const guide = entry.kind === "guide";
  const feature = (
    <div className={guide ? "journal-guide-photo" : "editorial-feature"}>
      <Image
        src={entry.image}
        alt={guide ? entry.imageAlt : "Vesper editorial interior detail"}
        fill
        sizes={
          guide
            ? "(max-width: 800px) 94vw, (max-width: 1440px) 62vw, 860px"
            : "(max-width: 750px) 94vw, 1180px"
        }
      />
    </div>
  );

  return (
    <article className="wrap page">
      <Breadcrumbs
        items={[{ label: "Journal", href: "/journal" }, { label: entry.title }]}
      />
      <PageIntro title={entry.title} description={entry.description} />
      <StructuredData
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: entry.title,
          description: entry.description,
          image: [absolute(entry.image)],
          mainEntityOfPage: absolute(path),
          datePublished: publishedDate(entry),
          author: {
            "@type": "Organization",
            "@id": organizationId(),
            name: "Vesper",
          },
          publisher: { "@id": organizationId() },
        }}
      />
      <StructuredData
        data={crumbData([
          { name: "Journal", path: "/journal" },
          { name: entry.title, path },
        ])}
      />
      {guide ? (
        <div className="journal-guide-layout">
          <div>
            {feature}
            <div className="journal-guide-steps">
              {entry.steps.map(({ title, text }) => (
                <section key={title}>
                  <h2>{title}</h2>
                  <p>{text}</p>
                </section>
              ))}
            </div>
          </div>
          <GuideLinks sample={entry.sample} />
        </div>
      ) : (
        <>
          {feature}
          <div className="prose">
            {entry.body.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </>
      )}
      <Link href="/journal" className="arrow-link journal-back">
        <ArrowLeft size={16} aria-hidden="true" /> Back to the Journal
      </Link>
    </article>
  );
}

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import Link from "@/components/activity-link";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { crumbData, seo } from "@/lib/seo";
import { getArticles } from "@/lib/store";

export const dynamic = "force-dynamic";

const title = "Journal";
const description =
  "Practical lighting guides for reading corners, dining tables and hallways, along with notes on materials and light from Vesper.";
export const metadata = seo(
  title,
  description,
  "/journal",
  "/images/room.webp",
);

type Entry = Awaited<ReturnType<typeof getArticles>>[number];

function JournalSection({
  title,
  entries,
}: {
  title: string;
  entries: Entry[];
}) {
  if (!entries.length) return null;
  return (
    <section className="journal-section">
      <h2>{title}</h2>
      <div className="editorial-grid">
        {entries.map((entry) => (
          <Link
            className="editorial-card"
            href={"/journal/" + entry.slug}
            key={entry.slug}
          >
            <div>
              <Image
                src={entry.image}
                alt=""
                fill
                sizes="(max-width: 540px) 94vw, (max-width: 800px) 46vw, 32vw"
              />
            </div>
            <h3>
              {entry.title} <ArrowUpRight size={18} aria-hidden="true" />
            </h3>
            <p>{entry.description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function JournalPage() {
  const entries = await getArticles();
  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
      <StructuredData data={crumbData([{ name: title, path: "/journal" }])} />
      <JournalSection
        title="Lighting guides"
        entries={entries.filter(({ kind }) => kind === "guide")}
      />
      <JournalSection
        title="More from the Journal"
        entries={entries.filter(({ kind }) => kind === "article")}
      />
    </div>
  );
}

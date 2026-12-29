import { Suspense } from "react";
import Image from "next/image";
import Link from "@/components/activity-link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { Catalog, type Query } from "@/components/catalog";
import { PageIntro, Breadcrumbs, StructuredData } from "@/components/site";
import { getPartPhotos, getParts } from "@/lib/parts-store";
import { Studio } from "@/components/studio";
import LoadingSkeleton from "@/components/loading-skeleton";
import {
  products,
  getArticles,
  getCollections,
  getCategories,
} from "@/lib/store";
import { absolute, crumbData, seo } from "@/lib/seo";
import { contact } from "@/app/actions";

type Props = {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<Query & { lamp?: string; status?: string }>;
};
const pages = {
  collections: [
    "Collections",
    "Explore the Vesper collections, united by a modular system.",
  ],
  inspiration: [
    "Lighting inspiration",
    "Explore rooms, materials and the atmosphere light brings to them.",
  ],
  about: [
    "About Vesper",
    "Vesper creates architectural lighting with interchangeable parts.",
  ],
  journal: ["Journal", "Ideas for lighting your home, from the Vesper studio."],
  studio: [
    "Lamp Studio",
    "Start with a Vesper lamp and change its shade, structure or finish.",
  ],
  "room-preview": [
    "Room preview",
    "Find lamps for your space and see them in your own room photo.",
  ],
  contact: ["Contact", "Ask about a lamp, configuration or order."],
  search: [
    "Search lighting",
    "Find a Vesper lamp by name, material or category.",
  ],
} as const;
const base = (key: string) => pages[key as keyof typeof pages];
export async function generateMetadata({ params, searchParams }: Props) {
  const [key, slug, ...extra] = (await params).path;
  if (extra.length) return {};
  const filtered = Object.values(await searchParams).some(Boolean);
  if (slug) {
    if (key === "category") {
      const x = (await getCategories()).find((c) => c.slug === slug);
      if (x)
        return seo(
          x.name,
          x.description,
          "/category/" + slug,
          undefined,
          filtered,
        );
    }
    if (key === "collections") {
      const x = (await getCollections()).find((c) => c.slug === slug);
      if (x)
        return seo(
          x.name,
          x.description,
          "/collections/" + slug,
          x.image,
          filtered,
        );
    }
    if (key === "journal") {
      const x = (await getArticles()).find((a) => a.slug === slug);
      if (x) return seo(x.title, x.description, "/journal/" + slug, x.image);
    }
    return {};
  }
  const page = base(key);
  return page
    ? seo(page[0], page[1], "/" + key, undefined, key === "search" || filtered)
    : {};
}
async function StudioContent(props: { initial?: string; room: boolean }) {
  const [catalog, parts, photos] = await Promise.all([
    products(),
    getParts(),
    getPartPhotos(),
  ]);
  return (
    <Studio products={catalog} catalog={parts} partPhotos={photos} {...props} />
  );
}
function Feature({
  image,
  alt,
  children,
}: {
  image: string;
  alt: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="editorial-feature">
      <Image
        src={image}
        alt={alt}
        fill
        sizes="(max-width:750px) 94vw, 1180px"
      />
      {children}
    </div>
  );
}
export default async function Page({ params, searchParams }: Props) {
  const [key, slug, ...extra] = (await params).path;
  const query = await searchParams;
  if (extra.length) notFound();
  if (key === "category" && slug) {
    const category = (await getCategories()).find((c) => c.slug === slug);
    if (!category) notFound();
    return (
      <Catalog
        title={category.name}
        description={category.description}
        path={"/category/" + slug}
        query={query}
        category={slug}
      />
    );
  }
  if (key === "collections" && slug) {
    const collection = (await getCollections()).find((c) => c.slug === slug);
    if (!collection) notFound();
    return (
      <Catalog
        title={collection.name}
        description={collection.description}
        path={"/collections/" + slug}
        query={query}
        collection={slug}
      />
    );
  }
  if (key === "journal" && slug) {
    const article = (await getArticles()).find((a) => a.slug === slug);
    if (!article) notFound();
    return (
      <article className="wrap page">
        <Breadcrumbs
          items={[
            { label: "Journal", href: "/journal" },
            { label: article.title },
          ]}
        />
        <PageIntro title={article.title} description={article.description} />
        <StructuredData
          data={{
            "@context": "https://schema.org",
            "@type": "Article",
            headline: article.title,
            description: article.description,
            image: [absolute(article.image)],
            mainEntityOfPage: absolute("/journal/" + slug),
            author: { "@type": "Organization", name: "Vesper" },
          }}
        />
        <StructuredData
          data={crumbData([
            { name: "Journal", path: "/journal" },
            { name: article.title, path: "/journal/" + slug },
          ])}
        />
        <Feature image={article.image} alt="Vesper editorial interior detail" />
        <div className="prose">
          {article.body.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
        <Link href="/journal" className="arrow-link">
          Back to the journal <ArrowUpRight size={16} />
        </Link>
      </article>
    );
  }
  const page = base(key);
  if (!page || slug) notFound();
  const [title, description] = page;
  if (key === "search")
    return (
      <Catalog
        title={title}
        description={description}
        path="/search"
        query={query}
      />
    );
  const intro = (
    <>
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
    </>
  );
  if (key === "studio" || key === "room-preview")
    return (
      <div className="wrap page">
        {intro}
        <Suspense fallback={<LoadingSkeleton />}>
          <StudioContent initial={query.lamp} room={key === "room-preview"} />
        </Suspense>
      </div>
    );
  if (key === "collections" || key === "journal") {
    const entries =
      key === "collections" ? await getCollections() : await getArticles();
    return (
      <div className="wrap page">
        {intro}
        <div className="editorial-grid">
          {entries.map((entry) => (
            <Link
              href={"/" + key + "/" + entry.slug}
              className="editorial-card"
              key={entry.slug}
            >
              <div>
                <Image
                  src={entry.image}
                  alt=""
                  fill
                  sizes="(max-width:650px) 90vw, 34vw"
                />
              </div>
              <h2>
                {"name" in entry ? entry.name : entry.title}
                <ArrowUpRight size={19} />
              </h2>
              <p>{entry.description}</p>
            </Link>
          ))}
        </div>
      </div>
    );
  }
  if (key === "contact")
    return (
      <div className="wrap page">
        {intro}
        <form className="stack-form" action={contact}>
          {query.status && (
            <p role={query.status === "sent" ? "status" : "alert"}>
              {query.status === "sent"
                ? "Your message reached the studio inbox."
                : "Check your details and try again."}
            </p>
          )}
          <label>
            Email address
            <input required type="email" name="email" maxLength={254} />
          </label>
          <label>
            Your message
            <textarea
              name="message"
              required
              minLength={10}
              maxLength={2000}
              rows={6}
            />
          </label>
          <button className="button dark">
            Send message <ArrowUpRight size={16} />
          </button>
        </form>
      </div>
    );
  if (key === "about")
    return (
      <div className="wrap page">
        {intro}
        <Feature
          image="/images/detail.webp"
          alt="Close detail of brown fluted ceramic and linen"
        />
        <div className="prose">
          <h2>A collection with shared parts</h2>
          <p>
            Vesper begins with five lighting forms. Each uses the same family of
            shades, structures and finishes, so a new combination can change the
            character of a familiar lamp.
          </p>
          <p>
            We work with warm surfaces and soft edges. Linen, clay and bronze
            give a fixture a distinct shape when the lamp is off and change as
            the room gets darker.
          </p>
          <Link href="/studio" className="arrow-link">
            Explore the Lamp Studio <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    );
  return (
    <div className="wrap page">
      {intro}
      <Feature
        image="/images/room.webp"
        alt="A walnut sideboard beside a low armchair in a modern living room"
      />
      <div className="section-heading inspiration-line">
        <div>
          <h2>A place to read</h2>
          <p>
            Try a low table lamp beside a chair, or an arched floor lamp when
            surface space is limited.
          </p>
        </div>
        <Link href="/room-preview" className="button dark">
          Try it in your room <ArrowUpRight size={17} />
        </Link>
      </div>
      <Feature
        image="/images/hero.webp"
        alt="An amber-lit lamp on a walnut console"
      />
    </div>
  );
}

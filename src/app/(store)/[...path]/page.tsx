import Image from "next/image";
import Link from "@/components/activity-link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { Catalog } from "@/components/catalog";
import { catalogMetadata, type Query } from "@/lib/catalog-seo";
import { RoomCollectionLinks } from "@/components/room-collection-links";
import { PageIntro, Breadcrumbs } from "@/components/site";
import { getCollections, getCategories, products } from "@/lib/store";
import { getRoomScene } from "@/lib/editorial";
import {
  roomCollectionPath,
  roomCollectionSamples,
} from "@/lib/room-collections";
import { seo } from "@/lib/seo";
import { contact } from "@/app/actions";
import {
  accessibilityTopic,
  contactTopics,
  shippingReturnsTopic,
} from "@/lib/contact-topics";

type Props = {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<Query & { status?: string; topic?: string }>;
};
const pages = {
  about: [
    "About Vesper",
    "Lighting built around a system of interchangeable shades, structures and finishes.",
  ],
  contact: [
    "Contact",
    "Ask the Vesper studio about a lamp, a custom build or a replacement part.",
  ],
  search: [
    "Search lighting",
    "Find Vesper lamps, collections and Journal guides by name, material or room.",
  ],
} as const;
const base = (key: string) => pages[key as keyof typeof pages];
export async function generateMetadata({ params, searchParams }: Props) {
  const [key, slug, ...extra] = (await params).path;
  if (extra.length) return {};
  const query = await searchParams;
  if (slug) {
    if (key === "category") {
      const [categories, lamps] = await Promise.all([
        getCategories(),
        products(),
      ]);
      const x = categories.find((c) => c.slug === slug);
      if (x)
        return catalogMetadata(
          x.name,
          x.description,
          "/category/" + slug,
          query,
          lamps.filter((lamp) => lamp.category === slug).length,
        );
    }
    if (key === "collections") {
      const [collections, lamps] = await Promise.all([
        getCollections(),
        products(),
      ]);
      const x = collections.find((c) => c.slug === slug);
      if (x)
        return catalogMetadata(
          x.name,
          x.description,
          "/collections/" + slug,
          query,
          lamps.filter((lamp) => lamp.collection === slug).length,
          x.image,
        );
    }
    return {};
  }
  const page = base(key);
  return page
    ? seo(
        page[0],
        page[1],
        "/" + key,
        undefined,
        key === "search" || (key === "contact" && !!query.status),
      )
    : {};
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
    const collectionLamps = (await products()).filter(
      (lamp) => lamp.collection === slug,
    );
    const rooms = await Promise.all(
      roomCollectionSamples
        .filter((sample) =>
          collectionLamps.some((lamp) => lamp.merchandising?.rooms[sample]),
        )
        .map(async (sample) => ({
          sample,
          label: (await getRoomScene(sample)).label,
        })),
    );
    return (
      <Catalog
        title={collection.name}
        description={collection.description}
        path={"/collections/" + slug}
        query={query}
        collection={slug}
      >
        {rooms.length > 0 && (
          <section className="collection-section collection-room-products">
            <h2>Explore by room or use</h2>
            <div className="editorial-grid">
              {rooms.map(({ sample, label }) => (
                <div key={sample} className="collection-room-resources">
                  <h3>
                    <Link
                      className="collection-card-link"
                      href={roomCollectionPath(sample)}
                    >
                      {label}
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </Link>
                  </h3>
                  <RoomCollectionLinks sample={sample} />
                </div>
              ))}
            </div>
          </section>
        )}
      </Catalog>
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
  if (key === "contact")
    return (
      <div className="wrap page">
        {intro}
        {query.status === "sent" ? (
          <section className="contact-confirmation">
            <div role="status">
              <h2>Message sent</h2>
              <p>
                Your message reached the studio inbox. We’ll reply to the email
                address you provided.
              </p>
            </div>
            <Link href="/contact" className="button outline">
              Send another message
            </Link>
          </section>
        ) : (
          <form className="stack-form" action={contact}>
            {query.status === "error" && (
              <p role="alert">
                Check your details and try again. If you’ve sent several
                messages, wait before retrying.
              </p>
            )}
            {query.status === "unavailable" && (
              <p role="alert">
                We couldn’t save your message. Please try again.
              </p>
            )}
            <label>
              Topic
              <select
                name="topic"
                defaultValue={
                  contactTopics.find((topic) => topic === query.topic) ?? ""
                }
                required
              >
                <option value="" disabled>
                  Choose a topic
                </option>
                {contactTopics.map((topic) => (
                  <option key={topic}>{topic}</option>
                ))}
              </select>
            </label>
            <label>
              Email address
              <input required type="email" name="email" maxLength={254} />
            </label>
            <label>
              Your message
              <textarea
                name="message"
                aria-describedby="contact-message-hint"
                required
                minLength={10}
                maxLength={2000}
                rows={6}
              />
              <span className="form-note" id="contact-message-hint">
                {query.topic === shippingReturnsTopic
                  ? "Include your order number if you have one, or your country and postal code for a delivery estimate."
                  : query.topic === accessibilityTopic
                    ? "Include the page or feature, what you were trying to do, and what got in the way."
                    : "If you know the lamp name, selected parts or the part you need to replace, include those details."}
              </span>
            </label>
            <button className="button dark">
              Send message <ArrowUpRight size={16} />
            </button>
          </form>
        )}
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
        <section className="prose about-story">
          <h2>Designed around the light you need</h2>
          <p>
            Vesper started with familiar moments at home. A page needs light
            close to the chair, a dining table needs light where people gather,
            and a hallway needs enough light to find your way. Those different
            needs shape the Vesper collection.
          </p>
          <p>
            We work with linen, clay and bronze because a lamp is part of the
            room during the day, too. Linen softens the light when the lamp is
            on, while clay and bronze give the fixture texture and shape in
            daylight.
          </p>
          <Link href="/shop" className="button outline">
            Shop the lamps <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </section>
        <section className="about-system">
          <h2>How the interchangeable parts work</h2>
          <p>
            Start with a lamp in Lamp Studio. Its original combination gives you
            a starting point. Choose from the options shown for that lamp and
            see how each change affects its appearance and price.
          </p>
          <dl>
            <div>
              <dt>Shade</dt>
              <dd>
                Changes the silhouette and how the light spreads. Linen diffuses
                light, while an opal globe gives a soft glow.
              </dd>
            </div>
            <div>
              <dt>Structure</dt>
              <dd>
                Supports the shade and affects where it sits. The available
                structures depend on the lamp you start with.
              </dd>
            </div>
            <div>
              <dt>Finish</dt>
              <dd>
                Changes the color and surface of the build. Compare the
                available finishes with the same shade and structure.
              </dd>
            </div>
          </dl>
          <Link href="/studio" className="button dark">
            Open Lamp Studio <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </div>
    );
  notFound();
}

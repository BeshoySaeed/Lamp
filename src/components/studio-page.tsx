import { Breadcrumbs, PageIntro } from "@/components/site";
import { Studio } from "@/components/studio";
import { CatalogActivity } from "@/components/catalog-activity";
import { getPartPhotos, getParts } from "@/lib/parts-store";
import { seo } from "@/lib/seo";
import { products } from "@/lib/store";
import { configSchema, slugSchema } from "@/lib/schema";
import { partKinds } from "@/lib/part-stock";
import type { LampView } from "@/lib/lamp-build";
import { readRoomSample } from "@/lib/room-samples";
import { getFeaturedLamps } from "@/lib/merchandising";
import { getRoomScene } from "@/lib/editorial";
import Link from "@/components/activity-link";

export type StudioPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const pages = {
  "/studio": {
    title: "Lamp Studio",
    description:
      "Start with a Vesper lamp and change its shade, structure or finish.",
  },
  "/room-preview": {
    title: "Room preview",
    description:
      "Find lamps for your space and see them in your own room photo.",
  },
};
export async function studioMetadata(
  path: LampView,
  { searchParams }: StudioPageProps,
) {
  const { title, description } = pages[path];
  return seo(
    title,
    description,
    path,
    undefined,
    Object.values(await searchParams).some(Boolean),
  );
}

export async function StudioPage({
  path,
  searchParams,
}: StudioPageProps & { path: LampView }) {
  const [query, all, parts, photos] = await Promise.all([
    searchParams,
    products(),
    getParts(),
    getPartPhotos(),
  ]);
  const requestedSlug = slugSchema.safeParse(query.lamp).data;
  const room = path === "/room-preview";
  const unavailable =
    room &&
    all.find(
      (lamp) => lamp.slug === requestedSlug && lamp.previewEnabled === false,
    );
  const catalog = room
    ? all.filter(({ previewEnabled }) => previewEnabled !== false)
    : all;
  const requestedProduct = catalog.find(
    (product) => product.slug === requestedSlug,
  );
  const product =
    requestedProduct ?? getFeaturedLamps(catalog)[0] ?? catalog[0];
  const hasCustomParts = partKinds.some((kind) => query[kind] !== undefined);
  const customConfig = hasCustomParts
    ? configSchema.safeParse(query).data
    : undefined;
  const incompleteLink =
    (query.lamp !== undefined && !requestedProduct) ||
    (hasCustomParts && (!requestedProduct || !customConfig));
  const initial = product && {
    slug: product.slug,
    config: requestedProduct && customConfig ? customConfig : product.config,
  };
  const { title, description } = pages[path];
  const sample = readRoomSample(query.sample);
  const { image, alt } = await getRoomScene(sample ?? "reading");
  return (
    <div className="wrap page">
      <CatalogActivity
        viewKey={path}
        activity={{
          event: "tool_view",
          source: path === "/studio" ? "studio" : "room_preview",
        }}
      />
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
      {room && (unavailable || catalog.length === 0) ? (
        <div className="empty">
          <p>
            {unavailable
              ? "Room Preview isn’t available for " + unavailable.name + "."
              : "There are no lamps with a room preview right now."}
          </p>
          <Link
            className="arrow-link"
            href={unavailable ? "/shop/" + unavailable.slug : "/shop"}
          >
            {unavailable ? "View lamp details" : "Browse lamps"}
          </Link>
          {unavailable && catalog.length > 0 && (
            <p>
              <Link className="arrow-link" href="/room-preview">
                Preview another lamp
              </Link>
            </p>
          )}
        </div>
      ) : (
        <Studio
          key={JSON.stringify([path, initial, incompleteLink, sample])}
          products={catalog}
          catalog={parts}
          partPhotos={photos}
          initial={initial}
          incompleteLink={incompleteLink}
          room={room}
          sample={sample}
          sampleRoom={{ image, alt }}
        />
      )}
    </div>
  );
}

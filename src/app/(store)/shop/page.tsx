import { Catalog, type Query } from "@/components/catalog";
import { seo } from "@/lib/seo";
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return seo(
    "Shop lighting",
    "Explore Vesper table, floor, pendant and wall lights.",
    "/shop",
    undefined,
    Object.values(await searchParams).some(Boolean),
  );
}
export default async function Shop({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <Catalog
      title="Shop lighting"
      description="Architectural lamps with interchangeable shades, structures and finishes."
      path="/shop"
      query={await searchParams}
    />
  );
}

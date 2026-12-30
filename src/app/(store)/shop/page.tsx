import { Catalog } from "@/components/catalog";
import { catalogMetadata, type Query } from "@/lib/catalog-seo";
import { products } from "@/lib/store";

const shopDescription =
  "Explore Vesper’s modular table lamps, floor lamps, pendant lights and wall lights. Choose interchangeable shades, structures and finishes, then preview your build in your room.";
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const [query, lamps] = await Promise.all([searchParams, products()]);
  return catalogMetadata(
    "Modular Lamps & Architectural Lighting",
    shopDescription,
    "/shop",
    query,
    lamps.length,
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

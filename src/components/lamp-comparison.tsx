import { ComparisonTable } from "./comparison-table";
import { categoryName, type Product } from "@/lib/catalog";
import { lampPlacement } from "@/lib/lamp-placement";
import { getParts } from "@/lib/parts-store";
import type { specificationsForProducts } from "@/lib/store";

export async function LampComparison({
  lamps,
  specifications,
}: {
  lamps: Product[];
  specifications: Awaited<ReturnType<typeof specificationsForProducts>>;
}) {
  if (lamps.length < 2) return null;
  const parts = await getParts();
  const finishes = new Map(
    parts
      .filter(({ kind }) => kind === "finish")
      .map((finish) => [finish.id, finish]),
  );
  const columns = lamps.map((lamp) => {
    const specs =
      specifications.get(lamp.slug)?.flatMap(({ rows }) => rows) ?? [];
    const findSpec = (key: string) =>
      specs.find((row) => row.key === key)?.value;
    const dimensions = findSpec("dimensions");
    const fit = findSpec("fit");
    return {
      slug: lamp.slug,
      name: lamp.name,
      image: lamp.hasPhoto === false ? undefined : lamp.image,
      category: lamp.categoryLabel ?? categoryName(lamp.category),
      price: lamp.price,
      inStock: lamp.stock > 0,
      finish: finishes.get(lamp.config.finish),
      dimensions: dimensions || lamp.dimensions.trim(),
      dimensionsVerified: Boolean(dimensions),
      weight: findSpec("weight"),
      material: findSpec("materials"),
      fit,
      suggestedUse: lampPlacement[lamp.category]?.suggestedUse,
      customSpecs: specs.filter(({ compare }) => compare),
    };
  });
  return <ComparisonTable lamps={columns} />;
}

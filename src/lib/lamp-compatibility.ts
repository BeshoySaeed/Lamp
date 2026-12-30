import type { Configuration, Product } from "./catalog";

export type LampCompatibility = {
  allowed?: Record<keyof Configuration, string[]>;
  excludedPairs: [string, string][];
};

export function compatibleConfiguration(
  product: Pick<Product, "config" | "compatibility" | "customizable">,
  config: Configuration,
) {
  const rules = product.compatibility;
  const kinds = ["shade", "stem", "finish"] as const;
  if (
    product.customizable === false &&
    kinds.some((kind) => config[kind] !== product.config[kind])
  )
    return false;
  const allowed = rules?.allowed;
  if (
    allowed &&
    kinds.some(
      (kind) =>
        config[kind] !== product.config[kind] &&
        !allowed[kind].includes(config[kind]),
    )
  )
    return false;
  const ids = Object.values(config);
  return !rules?.excludedPairs.some(
    ([a, b]) => ids.includes(a) && ids.includes(b),
  );
}

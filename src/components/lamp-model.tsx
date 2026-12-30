import type { CSSProperties } from "react";
import type { Configuration } from "@/lib/catalog";
import { chosenParts, type LampPart } from "@/lib/part-stock";

export function LampModel({
  config,
  lit,
  category,
  catalog,
}: {
  config: Configuration;
  lit: boolean;
  category: string;
  catalog: LampPart[];
}) {
  const [shade, stem, finish] = chosenParts(catalog, config);
  return (
    <span
      className="model"
      data-shade={shade?.profile}
      data-stem={stem?.profile}
      data-lit={lit}
      data-mount={category}
      aria-hidden="true"
      style={{ "--finish": finish?.color } as CSSProperties}
    >
      <i className="model-shade" />
      <i className="model-stem" />
      <i className="model-base" />
    </span>
  );
}

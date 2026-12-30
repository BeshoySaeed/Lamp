"use client";

import Image from "next/image";
import Link from "@/components/activity-link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { money } from "@/lib/catalog";
import type { PublicSpecification } from "@/lib/product-checklist";

type ComparisonLamp = {
  slug: string;
  name: string;
  image?: string;
  category: string;
  price: number;
  inStock: boolean;
  finish?: { name: string; color: string | null };
  dimensions: string;
  dimensionsVerified: boolean;
  weight?: string;
  material?: string;
  fit?: string;
  suggestedUse?: string;
  customSpecs: PublicSpecification[];
};

const comparisonLimit = 5;

export function ComparisonTable({ lamps }: { lamps: ComparisonLamp[] }) {
  const [selection, setSelection] = useState(() =>
    lamps.slice(0, comparisonLimit).map(({ slug }) => slug),
  );
  const bySlug = new Map(lamps.map((lamp) => [lamp.slug, lamp]));
  const columns = selection.flatMap((slug) => {
    const lamp = bySlug.get(slug);
    return lamp ? [lamp] : [];
  });
  const hasImages = columns.some(({ image }) => image);
  const customRows = new Map(
    columns.flatMap(({ customSpecs }) =>
      customSpecs.map(({ key, label }) => [key, label] as const),
    ),
  );
  const rows: {
    key: string;
    label: string;
    value: (lamp: ComparisonLamp) => ReactNode;
  }[] = [
    {
      key: "price",
      label: "Standard price",
      value: (lamp) => (
        <>
          <strong>{money(lamp.price)}</strong>
          <small>{lamp.inStock ? "In stock" : "Sold out"}</small>
        </>
      ),
    },
    {
      key: "dimensions",
      label: "Dimensions",
      value: (lamp) =>
        lamp.dimensions && (
          <>
            {lamp.dimensions}
            {!lamp.dimensionsVerified && (
              <small>Unverified catalog dimensions</small>
            )}
          </>
        ),
    },
    { key: "weight", label: "Weight", value: (lamp) => lamp.weight },
    { key: "material", label: "Materials", value: (lamp) => lamp.material },
    {
      key: "finish",
      label: "Standard finish",
      value: ({ finish }) =>
        finish && (
          <>
            {finish.color && (
              <span
                className="lamp-comparison-swatch"
                style={{ backgroundColor: finish.color }}
                aria-hidden="true"
              />
            )}
            {finish.name}
          </>
        ),
    },
    {
      key: "fit",
      label: "Where it fits",
      value: (lamp) =>
        (lamp.fit || lamp.suggestedUse) && (
          <>
            {lamp.suggestedUse}
            {lamp.fit && <small>{lamp.fit}</small>}
          </>
        ),
    },
    ...[...customRows].map(([key, label]) => ({
      key,
      label,
      value: (lamp: ComparisonLamp) =>
        lamp.customSpecs.find((spec) => spec.key === key)?.value,
    })),
  ];

  return (
    <details className="lamp-comparison">
      <summary>
        <span>Compare lamps</span>
        <ChevronDown size={17} aria-hidden="true" />
      </summary>
      <div className="lamp-comparison-content">
        {lamps.length > comparisonLimit && (
          <details className="comparison-picker">
            <summary>Choose lamps to compare</summary>
            <div className="comparison-slots">
              {selection.map((slug, index) => (
                <label key={index}>
                  Lamp {index + 1}
                  <select
                    value={slug}
                    onChange={(event) => {
                      const value = event.target.value;
                      setSelection((current) =>
                        current.map((id, slot) =>
                          slot === index ? value : id,
                        ),
                      );
                    }}
                  >
                    <option value="">No lamp</option>
                    {lamps
                      .filter(
                        (lamp) =>
                          lamp.slug === slug || !selection.includes(lamp.slug),
                      )
                      .map((lamp) => (
                        <option key={lamp.slug} value={lamp.slug}>
                          {lamp.name}
                        </option>
                      ))}
                  </select>
                </label>
              ))}
            </div>
          </details>
        )}
        {columns.length < 2 ? (
          <p role="status">Choose at least two lamps to compare.</p>
        ) : (
          <>
            <p className="form-note lamp-comparison-scroll-note">
              Scroll sideways to compare the lamps.
            </p>
            <div
              className="lamp-comparison-scroll"
              role="region"
              aria-label="Scrollable lamp comparison"
              tabIndex={0}
            >
              <table
                style={
                  { "--comparison-count": columns.length } as CSSProperties
                }
              >
                <caption className="sr-only">
                  Compare Vesper lamps side by side
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Lamp</th>
                    {columns.map((lamp) => (
                      <th scope="col" key={lamp.slug}>
                        <Link
                          href={"/shop/" + lamp.slug}
                          prefetch={false}
                          className="lamp-comparison-product"
                        >
                          {hasImages &&
                            (lamp.image ? (
                              <Image
                                src={lamp.image}
                                alt=""
                                width={220}
                                height={150}
                                sizes="(max-width: 800px) 144px, 190px"
                              />
                            ) : (
                              <span className="comparison-no-image">
                                Photo unavailable
                              </span>
                            ))}
                          <span>
                            {lamp.name}{" "}
                            <ArrowUpRight size={14} aria-hidden="true" />
                          </span>
                        </Link>
                        <small>{lamp.category}</small>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ key, label, value }) => {
                    const cells = columns.map(value);
                    if (!cells.some(Boolean)) return null;
                    return (
                      <tr key={key}>
                        <th scope="row">{label}</th>
                        {cells.map((cell, index) => (
                          <td key={columns[index].slug}>
                            {cell || <small>Not listed</small>}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {columns.some(
              ({ dimensions, dimensionsVerified }) =>
                dimensions && !dimensionsVerified,
            ) && (
              <p className="form-note lamp-comparison-note">
                Confirm unverified measurements before planning installation.
              </p>
            )}
          </>
        )}
      </div>
    </details>
  );
}

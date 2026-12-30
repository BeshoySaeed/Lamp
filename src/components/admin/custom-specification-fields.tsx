"use client";

import { useState } from "react";
import { customSpecificationLimit } from "@/lib/product-checklist";

type Row = { id: number; label: string; value: string; compare: boolean };

export function CustomSpecificationFields({
  entries,
}: {
  entries: Omit<Row, "id">[];
}) {
  const [rows, setRows] = useState(() =>
    entries.map((row, id) => ({ ...row, id })),
  );

  return (
    <>
      <p className="ops-help">
        Add details specific to this lamp. Use the same label and units across
        lamps for specs that should share a comparison row.
      </p>
      {rows.map((row, index) => (
        <div className="ops-fields" key={row.id}>
          <label>
            Specification {index + 1} label
            <input
              name={"custom-label-" + index}
              defaultValue={row.label}
              maxLength={80}
            />
          </label>
          <label>
            Specification {index + 1} value
            <textarea
              name={"custom-value-" + index}
              defaultValue={row.value}
              maxLength={600}
              rows={2}
            />
          </label>
          <label className="ops-check">
            <input
              name={"custom-compare-" + index}
              type="checkbox"
              defaultChecked={row.compare}
            />
            Include specification {index + 1} in comparison
          </label>
          <div className="ops-form-actions">
            <button
              className="ops-button"
              type="button"
              onClick={() =>
                setRows((current) => current.filter(({ id }) => id !== row.id))
              }
            >
              Remove specification {index + 1}
            </button>
          </div>
        </div>
      ))}
      <div className="ops-form-actions">
        <button
          className="ops-button"
          type="button"
          disabled={rows.length >= customSpecificationLimit}
          onClick={() =>
            setRows((current) => [
              ...current,
              {
                id: (current.at(-1)?.id ?? -1) + 1,
                label: "",
                value: "",
                compare: false,
              },
            ])
          }
        >
          Add specification
        </button>
      </div>
    </>
  );
}

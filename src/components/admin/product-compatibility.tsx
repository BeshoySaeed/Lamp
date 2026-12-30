"use client";

import { useState } from "react";
import { saveCompatibility } from "@/app/admin/compatibility-actions";
import { partKinds, partNames, type LampPart } from "@/lib/part-stock";
import type { Configuration } from "@/lib/catalog";
import type { LampCompatibility } from "@/lib/lamp-compatibility";

export function ProductCompatibility({
  slug,
  config,
  compatibility,
  parts,
}: {
  slug: string;
  config: Configuration;
  compatibility?: LampCompatibility;
  parts: LampPart[];
}) {
  const [restricted, setRestricted] = useState(!!compatibility?.allowed);
  const [pairs, setPairs] = useState(compatibility?.excludedPairs ?? []);
  const partOptions = parts.filter(
    ({ active, id }) => active || pairs.some((pair) => pair.includes(id)),
  );

  return (
    <form action={saveCompatibility} className="ops-form">
      <input type="hidden" name="slug" value={slug} />
      <label>
        Allowed parts
        <select
          name="compatibilityMode"
          value={restricted ? "selected" : "all"}
          onChange={(event) => setRestricted(event.target.value === "selected")}
        >
          <option value="all">All active parts</option>
          <option value="selected">
            Only selected parts and the standard build
          </option>
        </select>
      </label>
      <div className="compatibility-parts" hidden={!restricted}>
        {partKinds.map((kind) => (
          <fieldset key={kind} className="ops-disclosure">
            <legend>{partNames[kind]}</legend>
            {parts
              .filter(
                (part) =>
                  part.kind === kind &&
                  (part.active ||
                    part.id === config[kind] ||
                    compatibility?.allowed?.[kind].includes(part.id)),
              )
              .map((part) => {
                const standard = config[kind] === part.id;
                return (
                  <label key={part.id} className="ops-check">
                    <input
                      type="checkbox"
                      name={"allow-" + kind}
                      value={part.id}
                      defaultChecked={
                        standard ||
                        compatibility?.allowed?.[kind].includes(part.id)
                      }
                      disabled={standard}
                    />
                    {part.name}
                    {standard ? " (standard)" : ""}
                    {part.active ? "" : " (archived)"}
                  </label>
                );
              })}
          </fieldset>
        ))}
      </div>
      <fieldset className="ops-disclosure">
        <legend>Incompatible pairs</legend>
        <p className="ops-help">
          Prevent two parts of different types from being selected together. The
          standard build must stay valid.
        </p>
        {pairs.map(([left, right], index) => (
          <div className="ops-fields" key={index}>
            {([left, right] as const).map((value, side) => (
              <label key={side}>
                {"Pair " + (index + 1) + ", part " + (side + 1)}
                <select
                  name={side ? "pairRight" : "pairLeft"}
                  value={value}
                  required
                  onChange={(event) => {
                    const selected = event.target.value;
                    setPairs((current) =>
                      current.map(([a, b], i) =>
                        i !== index
                          ? [a, b]
                          : side
                            ? [a, selected]
                            : [selected, b],
                      ),
                    );
                  }}
                >
                  <option value="">Choose a part</option>
                  {partOptions.map((part) => (
                    <option key={part.id} value={part.id}>
                      {partNames[part.kind]} · {part.name}
                      {part.active ? "" : " (archived)"}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <div className="ops-form-actions ops-span">
              <button
                type="button"
                className="ops-button"
                onClick={() =>
                  setPairs((current) => current.filter((_, i) => i !== index))
                }
              >
                Remove pair {index + 1}
              </button>
            </div>
          </div>
        ))}
        <div className="ops-form-actions">
          <button
            type="button"
            className="ops-button"
            onClick={() => setPairs((current) => [...current, ["", ""]])}
          >
            Add incompatible pair
          </button>
        </div>
      </fieldset>
      <div className="ops-form-actions">
        <button className="ops-button ops-primary">
          Save compatibility rules
        </button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { guideStepLimit } from "@/lib/editorial-schema";

export function GuideSteps({
  steps,
}: {
  steps: { title: string; text: string }[];
}) {
  const [rows, setRows] = useState(() =>
    (steps.length ? steps : [{ title: "", text: "" }]).map((step, id) => ({
      ...step,
      id,
    })),
  );
  return (
    <fieldset className="ops-fieldset">
      <legend>Guide steps</legend>
      {rows.map((row, index) => (
        <div className="ops-fields editorial-step" key={row.id}>
          <label className="ops-span">
            Step {index + 1} heading
            <input
              name="stepTitle"
              defaultValue={row.title}
              maxLength={100}
              required
            />
          </label>
          <label className="ops-span">
            Step {index + 1} text
            <textarea
              name="stepText"
              defaultValue={row.text}
              maxLength={2400}
              rows={3}
              required
            />
          </label>
          {rows.length > 1 && (
            <div className="ops-form-actions ops-span">
              <button
                className="ops-button"
                type="button"
                onClick={() =>
                  setRows((current) =>
                    current.filter(({ id }) => id !== row.id),
                  )
                }
              >
                Remove step {index + 1}
              </button>
            </div>
          )}
        </div>
      ))}
      <div className="ops-form-actions">
        <button
          className="ops-button"
          type="button"
          disabled={rows.length === guideStepLimit}
          onClick={() =>
            setRows((current) => [
              ...current,
              { id: (current.at(-1)?.id ?? -1) + 1, title: "", text: "" },
            ])
          }
        >
          Add a step
        </button>
      </div>
    </fieldset>
  );
}

import { saveProductChecklist } from "@/app/admin/checklist-actions";
import {
  checklistKeys,
  checklistItems,
  checklistNotes,
  readProductChecklist,
  specificationGroups,
} from "@/lib/product-checklist";
import { Badge, Feedback, Panel } from "./ui";
import { CustomSpecificationFields } from "./custom-specification-fields";

export function ProductChecklist({
  slug,
  value,
  status,
}: {
  slug: string;
  value: unknown;
  status?: string;
}) {
  const data = readProductChecklist(value);
  const checked = data?.checked ?? [];
  return (
    <div className="ops-edit-extra" id="checklist">
      <Feedback
        message={
          status === "saved"
            ? "Catalog checklist saved."
            : status === "invalid"
              ? "Check the date and field lengths. Give each additional specification a distinct label and value. Publishing requires a reviewer, date, evidence and a checked group with details."
              : undefined
        }
        error={status === "invalid"}
      />
      <Panel
        title="Catalog checklist"
        caption="Save measurements and evidence as you verify the lamp. Only checked specification groups can appear on the product page."
        action={
          <Badge>
            {checked.length} of {checklistKeys.length} checked
          </Badge>
        }
      >
        <form className="ops-form" action={saveProductChecklist}>
          <input type="hidden" name="slug" value={slug} />
          {specificationGroups.map(({ key, title, fields }) => (
            <fieldset key={key} className="ops-fieldset">
              <legend>{title}</legend>
              <div className="ops-fields">
                {fields.map(([field, label]) => (
                  <label key={field}>
                    {label}
                    <textarea
                      name={"spec-" + field}
                      rows={2}
                      maxLength={600}
                      defaultValue={data?.specs[field]}
                    />
                  </label>
                ))}
              </div>
              <label className="ops-check">
                <input
                  type="checkbox"
                  name={"check-" + key}
                  defaultChecked={checked.includes(key)}
                />
                {checklistItems[key]}
              </label>
            </fieldset>
          ))}
          <fieldset className="ops-fieldset">
            <legend>Additional specifications</legend>
            <CustomSpecificationFields
              key={JSON.stringify(data?.customSpecs)}
              entries={data?.customSpecs ?? []}
            />
            <label className="ops-check">
              <input
                type="checkbox"
                name="check-additional"
                defaultChecked={checked.includes("additional")}
              />
              {checklistItems.additional}
            </label>
          </fieldset>
          <fieldset className="ops-fieldset">
            <legend>Parts, assets & storefront</legend>
            <p className="ops-help">
              Use Product details for price and default parts, Lamp parts for
              shared stock and option prices, and Photos for uploads and
              descriptions. Record compatibility evidence here for the catalog
              team.
            </p>
            <div className="ops-fields">
              {checklistNotes.map(([field, label]) => (
                <label key={field}>
                  {label}
                  <textarea
                    name={"note-" + field}
                    rows={2}
                    maxLength={1000}
                    defaultValue={data?.notes[field]}
                  />
                </label>
              ))}
            </div>
            {checklistKeys
              .filter(
                (key) =>
                  key !== "additional" &&
                  !specificationGroups.some((group) => group.key === key),
              )
              .map((key) => (
                <label key={key} className="ops-check">
                  <input
                    type="checkbox"
                    name={"check-" + key}
                    defaultChecked={checked.includes(key)}
                  />
                  {checklistItems[key]}
                </label>
              ))}
          </fieldset>
          <fieldset className="ops-fieldset">
            <legend>Review & publish</legend>
            <div className="ops-fields">
              <label>
                Reviewer
                <input
                  name="reviewer"
                  maxLength={120}
                  defaultValue={data?.reviewer}
                />
              </label>
              <label>
                Review date
                <input name="date" type="date" defaultValue={data?.date} />
              </label>
              <label className="ops-span">
                Evidence references and revisions
                <textarea
                  name="evidence"
                  rows={3}
                  maxLength={1600}
                  defaultValue={data?.evidence}
                />
              </label>
            </div>
            <label className="ops-check">
              <input
                type="checkbox"
                name="published"
                defaultChecked={data?.published}
              />
              Show checked specifications on the product page
            </label>
          </fieldset>
          <div className="ops-form-actions">
            <button className="ops-button ops-primary">Save checklist</button>
          </div>
        </form>
      </Panel>
    </div>
  );
}

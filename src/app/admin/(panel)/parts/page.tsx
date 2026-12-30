import Link from "@/components/activity-link";
import { notFound } from "next/navigation";
import { ArrowLeft, Info, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { PermanentDelete } from "@/components/admin/permanent-delete";
import { deletionBlockers } from "@/lib/catalog-deletion";
import { PhotoGallery } from "@/components/admin/photo-gallery";
import { listPhotos } from "@/lib/gallery";
import { readParts } from "@/lib/parts-store";
import {
  partKinds,
  partNames,
  previewProfiles,
  type PartKind,
} from "@/lib/part-stock";
import { money } from "@/lib/catalog";
import {
  AdminTitle,
  Badge,
  Feedback,
  Panel,
  adminMeta,
} from "@/components/admin/ui";
import { savePart, setPartActive } from "@/app/admin/parts/actions";
import { savePartVerification } from "@/app/admin/checklist-actions";
import { partVerificationSchema } from "@/lib/product-checklist";

export const metadata = adminMeta("Lamp parts");
const labels = { shade: "Shades", stem: "Structures", finish: "Finishes" };
const messages: Record<string, string> = {
  saved: "Part updated.",
  deleted: "Part permanently deleted.",
  invalid: "Check the price, stock, and preview settings.",
  duplicate: "A part already uses that ID. Choose a different ID.",
  "in-use":
    "This part is a default on a published lamp. Change the lamp’s default before archiving this part.",
};
function isPartKind(value?: string): value is PartKind {
  return partKinds.some((kind) => kind === value);
}

export default async function PartsAdmin({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    kind?: string;
    edit?: string;
    new?: string;
    photo?: string;
    verification?: string;
  }>;
}) {
  const [db, query] = await Promise.all([requireAdmin(), searchParams]);
  const parts = await readParts(db);
  const part = query.edit ? parts.find((p) => p.id === query.edit) : undefined;
  if (query.edit && !part) notFound();
  const target =
    part && !part.active ? { kind: "part" as const, id: part.id } : null;
  const blockers = target ? await deletionBlockers(db, target) : null;
  const kind = part?.kind ?? (isPartKind(query.new) ? query.new : undefined);
  const filter = isPartKind(query.kind) ? query.kind : undefined;
  const status = query.status && messages[query.status];
  const count = parts.filter((p) => !filter || p.kind === filter);
  const photos = part
    ? await listPhotos(db, { kind: "part", ownerId: part.id })
    : [];
  const record =
    part &&
    (await db.lampPart.findUnique({
      where: { id: part.id },
      select: { verification: true },
    }));
  const verification = partVerificationSchema.safeParse(
    record && record.verification,
  ).data;
  if (kind)
    return (
      <>
        <Link className="ops-text-link ops-back" href="/admin/parts">
          <ArrowLeft size={16} aria-hidden="true" /> All lamp parts
        </Link>
        <AdminTitle
          title={part ? "Edit " + part.name : "Add lamp part"}
          description="Set the option that appears in the Lamp Studio and how many units are available."
          action={
            part ? (
              <a className="ops-button" href="#photos">
                Part photos
              </a>
            ) : undefined
          }
        />
        <Feedback
          message={status}
          error={query.status !== "saved" && query.status !== "deleted"}
        />
        {part && (
          <div className="ops-edit-extra" id="verification">
            <Feedback
              message={
                query.verification === "saved"
                  ? "Part verification saved."
                  : query.verification === "invalid"
                    ? "Check the evidence fields and date."
                    : undefined
              }
              error={query.verification === "invalid"}
            />
            <Panel
              title="Part verification"
              caption="Record physical checks and supporting references for this shared part."
            >
              <form className="ops-form" action={savePartVerification}>
                <input name="id" type="hidden" value={part.id} />
                <div className="ops-fields">
                  <label>
                    Checked models
                    <input
                      name="models"
                      maxLength={400}
                      defaultValue={verification?.models}
                    />
                  </label>
                  <label>
                    Pairing restrictions
                    <textarea
                      name="restrictions"
                      rows={2}
                      maxLength={1000}
                      defaultValue={verification?.restrictions}
                    />
                  </label>
                  <label className="ops-span">
                    Photo, drawing or supplier reference
                    <textarea
                      name="reference"
                      rows={2}
                      maxLength={1000}
                      defaultValue={verification?.reference}
                    />
                  </label>
                  <label>
                    Reviewer
                    <input
                      name="reviewer"
                      maxLength={120}
                      defaultValue={verification?.reviewer}
                    />
                  </label>
                  <label>
                    Review date
                    <input
                      name="date"
                      type="date"
                      defaultValue={verification?.date}
                    />
                  </label>
                </div>
                <div className="ops-form-actions">
                  <button className="ops-button">Save part verification</button>
                </div>
              </form>
            </Panel>
          </div>
        )}
        <Panel title={part ? partNames[kind] + " details" : "Part details"}>
          {!part && (
            <nav className="ops-tabs" aria-label="Choose part type">
              {partKinds.map((key) => (
                <Link
                  key={key}
                  href={"/admin/parts?new=" + key}
                  aria-current={kind === key ? "page" : undefined}
                >
                  {partNames[key]}
                </Link>
              ))}
            </nav>
          )}
          <form action={savePart} className="ops-form">
            <input type="hidden" name="mode" value={part ? "edit" : "create"} />
            <input type="hidden" name="kind" value={kind} />
            <div className="ops-fields">
              <label>
                Display name
                <input
                  name="name"
                  maxLength={80}
                  minLength={2}
                  defaultValue={part?.name}
                  required
                />
              </label>
              <label>
                Part ID
                <input
                  name="id"
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  maxLength={60}
                  defaultValue={part?.id}
                  readOnly={!!part}
                  required
                />
              </label>
              <label>
                Price adjustment (EGP)
                <input
                  name="extra"
                  type="number"
                  min="0"
                  max="1000"
                  step="0.01"
                  defaultValue={((part?.extra ?? 0) / 100).toFixed(2)}
                  required
                />
              </label>
              <label>
                Units in stock
                <input
                  name="stock"
                  type="number"
                  min="0"
                  max="100000"
                  defaultValue={part?.stock ?? 0}
                  required
                />
              </label>
              {kind === "finish" ? (
                <>
                  <input type="hidden" name="profile" value="finish" />
                  <label>
                    Preview color
                    <input
                      name="color"
                      type="color"
                      defaultValue={part?.color ?? "#755142"}
                      required
                    />
                  </label>
                </>
              ) : (
                <label>
                  Preview shape
                  <select defaultValue={part?.profile} name="profile">
                    {previewProfiles[kind].map((profile) => (
                      <option key={profile}>{profile}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <p className="ops-help">
              The adjustment is relative to the option this part replaces. A
              lamp with its default parts keeps its listed price.
            </p>
            <div className="ops-form-actions">
              <button className="ops-button ops-primary">
                {part ? "Save part" : "Add part"}
              </button>
              <Link className="ops-button" href="/admin/parts">
                Cancel
              </Link>
            </div>
            {!part && <p className="ops-help">Save the part to add photos.</p>}
          </form>
        </Panel>
        {part && (
          <PhotoGallery
            owner={{ kind: "part", ownerId: part.id }}
            photos={photos}
            status={query.photo}
          />
        )}
        {part && (
          <div className="ops-edit-extra">
            <Panel title={part.active ? "Archive part" : "Restore part"}>
              <form action={setPartActive} className="ops-form">
                <input type="hidden" name="id" value={part.id} />
                <input
                  type="hidden"
                  name="active"
                  value={part.active ? "0" : "1"}
                />
                <div className="ops-form-actions">
                  <button
                    className={
                      "ops-button" + (part.active ? " ops-destructive" : "")
                    }
                  >
                    {part.active ? "Archive part" : "Restore part"}
                  </button>
                </div>
              </form>
            </Panel>
          </div>
        )}
        {part && target && blockers && (
          <div className="ops-edit-extra">
            <Panel title="Permanent deletion">
              <PermanentDelete
                target={target}
                name={part.name}
                blockers={blockers}
              />
            </Panel>
          </div>
        )}
      </>
    );
  return (
    <>
      <AdminTitle
        title="Lamp parts"
        description="Manage the shades, structures, and finishes shared across your lamps."
        action={
          <Link
            className="ops-button ops-primary"
            href={"/admin/parts?new=" + (filter ?? "shade")}
          >
            <Plus size={18} aria-hidden="true" /> Add part
          </Link>
        }
      />
      <Feedback
        message={status}
        error={query.status !== "saved" && query.status !== "deleted"}
      />
      <p className="ops-hint">
        <Info size={18} aria-hidden="true" /> Stock is shared across every lamp
        that uses the same part.
      </p>
      <Panel
        title="Parts inventory"
        caption={count.length + (count.length === 1 ? " part" : " parts")}
      >
        <nav className="ops-tabs" aria-label="Filter parts by type">
          <Link href="/admin/parts" aria-current={filter ? undefined : "page"}>
            All parts
          </Link>
          {partKinds.map((k) => (
            <Link
              key={k}
              href={"/admin/parts?kind=" + k}
              aria-current={filter === k ? "page" : undefined}
            >
              {labels[k]}
            </Link>
          ))}
        </nav>
        {count.length ? (
          <div
            className="ops-table-wrap"
            role="region"
            tabIndex={0}
            aria-label="Lamp parts table"
          >
            <table className="ops-table">
              <thead>
                <tr>
                  <th scope="col">Part</th>
                  <th className="ops-optional" scope="col">
                    Type
                  </th>
                  <th scope="col">Adjustment</th>
                  <th scope="col">Stock</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {count.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">
                      <Link
                        className="ops-product"
                        href={"/admin/parts?edit=" + encodeURIComponent(p.id)}
                      >
                        {p.color && (
                          <i
                            className="ops-swatch"
                            aria-hidden="true"
                            style={{ background: p.color }}
                          />
                        )}
                        <span>
                          {p.name}
                          <small>{p.id}</small>
                        </span>
                      </Link>
                    </th>
                    <td className="ops-optional">{partNames[p.kind]}</td>
                    <td>{money(p.extra)}</td>
                    <td>{p.stock}</td>
                    <td>
                      <Badge
                        tone={
                          !p.active
                            ? "neutral"
                            : p.stock > 0
                              ? "good"
                              : "warning"
                        }
                      >
                        {!p.active
                          ? "Archived"
                          : p.stock > 0
                            ? "Active"
                            : "Sold out"}
                      </Badge>
                    </td>
                    <td>
                      <Link
                        className="ops-text-link"
                        href={"/admin/parts?edit=" + encodeURIComponent(p.id)}
                        aria-label={"Edit " + p.name}
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="ops-empty">No parts in this view.</p>
        )}
      </Panel>
    </>
  );
}

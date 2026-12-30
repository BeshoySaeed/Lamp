import Image from "next/image";
import Link from "@/components/activity-link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus, Search } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { PermanentDelete } from "@/components/admin/permanent-delete";
import { deletionBlockers } from "@/lib/catalog-deletion";
import { PhotoGallery } from "@/components/admin/photo-gallery";
import { ProductChecklist } from "@/components/admin/product-checklist";
import { ProductMerchandising } from "@/components/admin/product-merchandising";
import { ProductCompatibility } from "@/components/admin/product-compatibility";
import { listPhotos } from "@/lib/gallery";
import { readParts } from "@/lib/parts-store";
import { partKinds, partNames } from "@/lib/part-stock";
import { money } from "@/lib/catalog";
import { configSchema, readCompatibility, slugSchema } from "@/lib/schema";
import {
  AdminTitle,
  Badge,
  Feedback,
  Panel,
  adminMeta,
} from "@/components/admin/ui";
import {
  archiveProduct,
  saveProduct,
  saveProductSearchMetadata,
  saveStock,
} from "@/app/admin/actions";

export const metadata = adminMeta("Products");
const messages: Record<string, string> = {
  saved: "Product saved.",
  inventory: "Inventory updated.",
  archived: "Product archived.",
  deleted: "Product permanently deleted.",
  "invalid-parts": "Select an active shade, structure, and finish.",
  invalid: "Check the product details and try again.",
  missing: "This product is no longer in the catalog.",
  "seo-saved": "Search metadata saved.",
  "invalid-seo": "Check the search title and description lengths.",
  duplicate: "A product already uses that slug. Choose another slug.",
  merchandising: "Storefront placement saved.",
  "invalid-merchandising":
    "Check the homepage position and room preview values.",
  compatibility: "Compatibility rules saved.",
  "invalid-compatibility":
    "Choose active parts and use two different part types in each incompatible pair.",
  "default-conflict":
    "The standard build contains an incompatible pair. Change the pair or the standard parts before saving.",
};
const include = {
  inventory: true,
  category: true,
  images: { orderBy: { position: "asc" as const }, take: 1 },
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string;
    edit?: string;
    status?: string;
    q?: string;
    state?: string;
    photo?: string;
    checklist?: string;
  }>;
}) {
  const [db, query] = await Promise.all([requireAdmin(), searchParams]);
  const edit = slugSchema.safeParse(query.edit).data;
  const create = query.view === "new" && !edit;
  const message = query.status && messages[query.status];
  const isError = query.status
    ? ![
        "saved",
        "inventory",
        "archived",
        "deleted",
        "merchandising",
        "compatibility",
        "seo-saved",
      ].includes(query.status)
    : false;
  if (query.edit && !edit) notFound();

  if (edit || create) {
    const [p, categories, collections, parts, photos] = await Promise.all([
      edit ? db.product.findUnique({ where: { slug: edit }, include }) : null,
      db.category.findMany({ orderBy: { name: "asc" } }),
      db.collection.findMany({ orderBy: { name: "asc" } }),
      readParts(db),
      edit ? listPhotos(db, { kind: "lamp", ownerId: edit }) : [],
    ]);
    if (edit && !p) notFound();
    const target =
      p && !p.active ? { kind: "product" as const, id: p.slug } : null;
    const blockers = target ? await deletionBlockers(db, target) : null;
    const selections = p ? configSchema.parse(p.config) : undefined;
    return (
      <>
        <Link className="ops-text-link ops-back" href="/admin/products">
          <ArrowLeft size={16} aria-hidden="true" /> All products
        </Link>
        <AdminTitle
          title={p ? "Edit " + p.name : "Add product"}
          description="Set the listing details, stock, and default lamp configuration."
          action={
            p ? (
              <a className="ops-button" href="#checklist">
                Catalog checklist
              </a>
            ) : undefined
          }
        />
        <Feedback message={message} error={isError} />
        <Panel title="Product details">
          <form action={saveProduct} className="ops-form">
            <input name="mode" type="hidden" value={p ? "edit" : "new"} />
            <div className="ops-fields">
              <label>
                Name
                <input
                  name="name"
                  defaultValue={p?.name}
                  minLength={2}
                  maxLength={80}
                  required
                />
              </label>
              <label>
                Slug
                <input
                  name="slug"
                  defaultValue={p?.slug}
                  required
                  readOnly={!!p}
                  maxLength={60}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                />
              </label>
              <label className="ops-span">
                Summary
                <textarea
                  name="summary"
                  defaultValue={p?.summary}
                  minLength={2}
                  maxLength={500}
                  rows={3}
                  required
                />
              </label>
              <label>
                Category
                <select
                  name="categorySlug"
                  defaultValue={p?.categorySlug}
                  required
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Collection
                <select
                  name="collectionSlug"
                  defaultValue={p?.collectionSlug}
                  required
                >
                  {collections.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Price (EGP)
                <input
                  type="number"
                  min="50"
                  max="100000"
                  step="0.01"
                  name="price"
                  defaultValue={p ? (p.price / 100).toFixed(2) : undefined}
                  required
                />
              </label>
              <label>
                Inventory
                <input
                  type="number"
                  min="0"
                  max="100000"
                  name="stock"
                  defaultValue={p?.inventory?.quantity ?? 0}
                  required
                />
              </label>
              <label>
                Materials
                <input
                  name="material"
                  defaultValue={p?.material}
                  maxLength={150}
                />
              </label>
              <label>
                Dimensions
                <input
                  name="dimensions"
                  defaultValue={p?.dimensions}
                  maxLength={100}
                />
              </label>
            </div>
            <fieldset className="ops-fieldset">
              <legend>Default configuration</legend>
              <div className="ops-fields">
                {partKinds.map((kind) => (
                  <label key={kind}>
                    Default {partNames[kind].toLowerCase()}
                    <select
                      name={kind}
                      defaultValue={
                        selections?.[kind] ??
                        parts.find((part) => part.kind === kind && part.active)
                          ?.id
                      }
                      required
                    >
                      {parts
                        .filter(
                          (part) =>
                            part.kind === kind &&
                            (part.active || part.id === selections?.[kind]),
                        )
                        .map((part) => (
                          <option key={part.id} value={part.id}>
                            {part.name}
                            {part.active ? "" : " (archived)"}
                          </option>
                        ))}
                    </select>
                  </label>
                ))}
              </div>
              <label className="ops-check">
                <input
                  type="checkbox"
                  name="customizable"
                  defaultChecked={p?.customizable ?? true}
                />{" "}
                Allow shoppers to customize this lamp
              </label>
              <input type="hidden" name="preview-setting" value="present" />
              <label className="ops-check">
                <input
                  type="checkbox"
                  name="previewEnabled"
                  defaultChecked={p?.previewEnabled ?? true}
                />
                Enable interactive previews
              </label>
              <p className="ops-help">
                Turn this off if the lamp does not have a suitable preview.
                Customers can still view product photos and configure available
                parts.
              </p>
            </fieldset>
            <div className="ops-form-actions">
              <button className="ops-button ops-primary">
                Save and publish lamp
              </button>
              <Link className="ops-button" href="/admin/products">
                Cancel
              </Link>
            </div>
            {!p && (
              <p className="ops-help">
                Save the lamp to add photos, set its storefront placement, or
                edit its catalog checklist.
              </p>
            )}
          </form>
        </Panel>
        {p && (
          <PhotoGallery
            owner={{ kind: "lamp", ownerId: p.slug }}
            photos={photos}
            status={query.photo}
          />
        )}
        {p && <ProductMerchandising slug={p.slug} value={p.merchandising} />}
        {p && (
          <div className="ops-edit-extra" id="search-metadata">
            <Panel
              title="Search metadata"
              caption="Leave either field blank to use the product’s title or summary. Vesper is added to the search title automatically."
            >
              <form action={saveProductSearchMetadata} className="ops-form">
                <input type="hidden" name="slug" value={p.slug} />
                <label>
                  Search title{" "}
                  <input
                    name="seoTitle"
                    maxLength={70}
                    defaultValue={p.seoTitle ?? ""}
                  />
                </label>
                <label>
                  Search description{" "}
                  <textarea
                    name="seoDescription"
                    maxLength={170}
                    rows={3}
                    defaultValue={p.seoDescription ?? ""}
                  />
                </label>
                <div className="ops-form-actions">
                  <button className="ops-button">Save search metadata</button>
                </div>
              </form>
            </Panel>
          </div>
        )}
        {p && selections && (
          <div className="ops-edit-extra" id="compatibility">
            <Panel
              title="Part compatibility"
              caption="These rules apply in Lamp Studio, Room Preview and the bag."
            >
              <ProductCompatibility
                key={JSON.stringify([p.slug, p.compatibility, selections])}
                slug={p.slug}
                config={selections}
                compatibility={readCompatibility(p.compatibility)}
                parts={parts}
              />
            </Panel>
          </div>
        )}
        {p && (
          <ProductChecklist
            slug={p.slug}
            value={p.checklist}
            status={query.checklist}
          />
        )}
        {p && (
          <div className="ops-overview ops-edit-extra">
            <Panel title="Quick inventory update">
              <form action={saveStock} className="ops-form">
                <input type="hidden" name="slug" value={p.slug} />
                <label>
                  Quick stock update
                  <input
                    name="stock"
                    type="number"
                    min="0"
                    max="100000"
                    defaultValue={p.inventory?.quantity ?? 0}
                    required
                  />
                </label>
                <div className="ops-form-actions">
                  <button className="ops-button">Update inventory</button>
                </div>
              </form>
            </Panel>
            {p.active && (
              <Panel
                title="Archive product"
                caption="An archived product is hidden from the storefront. You can publish it again from this editor."
              >
                <form action={archiveProduct} className="ops-form">
                  <input type="hidden" name="slug" value={p.slug} />
                  <div className="ops-form-actions">
                    <button className="ops-button ops-destructive">
                      Archive product
                    </button>
                  </div>
                </form>
              </Panel>
            )}
          </div>
        )}
        {p && target && blockers && (
          <div className="ops-edit-extra">
            <Panel title="Permanent deletion">
              <PermanentDelete
                target={target}
                name={p.name}
                blockers={blockers}
              />
            </Panel>
          </div>
        )}
      </>
    );
  }

  const term = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const state =
    query.state === "published" || query.state === "archived"
      ? query.state
      : "";
  const products = await db.product.findMany({
    where: {
      ...(term
        ? {
            OR: [
              { name: { contains: term, mode: "insensitive" } },
              { slug: { contains: term.toLowerCase() } },
            ],
          }
        : {}),
      ...(state ? { active: state === "published" } : {}),
    },
    include,
    orderBy: { name: "asc" },
  });
  return (
    <>
      <AdminTitle
        title="Products"
        description="Find a lamp, update inventory, or edit what shoppers can customize."
        action={
          <Link
            className="ops-button ops-primary"
            href="/admin/products?view=new"
          >
            <Plus size={18} aria-hidden="true" /> Add product
          </Link>
        }
      />
      <Feedback message={message} error={isError} />
      <Panel
        title="Product list"
        caption={
          products.length + (products.length === 1 ? " product" : " products")
        }
      >
        <form className="ops-filters" action="/admin/products">
          <label>
            Search products
            <input
              name="q"
              type="search"
              defaultValue={term}
              maxLength={80}
              placeholder="Name or slug"
            />
          </label>
          <label>
            Publication status
            <select name="state" defaultValue={state}>
              <option value="">All statuses</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <button className="ops-button">
            <Search size={17} aria-hidden="true" /> Filter
          </button>
          {(term || state) && (
            <Link className="ops-text-link" href="/admin/products">
              Clear filters
            </Link>
          )}
        </form>
        {products.length ? (
          <div
            className="ops-table-wrap"
            role="region"
            tabIndex={0}
            aria-label="Products table"
          >
            <table className="ops-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col" className="ops-optional">
                    Category
                  </th>
                  <th scope="col">Price</th>
                  <th scope="col">Stock</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.slug}>
                    <th scope="row">
                      <Link
                        className="ops-product"
                        href={
                          "/admin/products?edit=" + encodeURIComponent(p.slug)
                        }
                      >
                        {p.images[0] && (
                          <Image
                            src={p.images[0].url}
                            alt=""
                            width={46}
                            height={46}
                          />
                        )}
                        <span>
                          {p.name}
                          <small>{p.slug}</small>
                        </span>
                      </Link>
                    </th>
                    <td className="ops-optional">{p.category.name}</td>
                    <td>{money(p.price)}</td>
                    <td>{p.inventory?.quantity ?? 0}</td>
                    <td>
                      <Badge tone={p.active ? "good" : "neutral"}>
                        {p.active ? "Published" : "Archived"}
                      </Badge>
                    </td>
                    <td>
                      <Link
                        className="ops-text-link"
                        href={
                          "/admin/products?edit=" + encodeURIComponent(p.slug)
                        }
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
          <p className="ops-empty">No products match these filters.</p>
        )}
      </Panel>
    </>
  );
}

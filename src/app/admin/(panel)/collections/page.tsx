import { requireAdmin } from "@/lib/admin";
import { AdminTitle, Feedback, Panel, adminMeta } from "@/components/admin/ui";
import { saveCategory, saveCollection } from "@/app/admin/actions";

export const metadata = adminMeta("Categories and collections");
export default async function CollectionsAdmin({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const [db, query] = await Promise.all([requireAdmin(), searchParams]);
  const [categories, collections] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.collection.findMany({ orderBy: { name: "asc" } }),
  ]);
  const groups = [
    {
      label: "Categories",
      item: "category",
      action: saveCategory,
      entries: categories,
    },
    {
      label: "Collections",
      item: "collection",
      action: saveCollection,
      entries: collections,
    },
  ];
  return (
    <>
      <AdminTitle
        title="Categories and collections"
        description="Organize how lamps are grouped in the storefront."
      />
      <Feedback
        message={
          query.status === "saved"
            ? "Changes saved."
            : query.status === "invalid"
              ? "Check the details and try again."
              : undefined
        }
        error={query.status === "invalid"}
      />
      <div className="ops-overview ops-taxonomy">
        {groups.map((group) => (
          <Panel key={group.item} title={group.label}>
            {[null, ...group.entries].map((entry) => (
              <details className="ops-disclosure" key={entry?.slug ?? "new"}>
                <summary>{entry?.name ?? "Add " + group.item}</summary>
                <form className="ops-form" action={group.action}>
                  <div className="ops-fields">
                    <label>
                      Name
                      <input
                        name="name"
                        defaultValue={entry?.name}
                        minLength={2}
                        maxLength={80}
                        required
                      />
                    </label>
                    <label>
                      Slug
                      <input
                        name="slug"
                        defaultValue={entry?.slug}
                        readOnly={!!entry}
                        pattern="[a-z0-9]+(-[a-z0-9]+)*"
                        maxLength={60}
                        required
                      />
                    </label>
                    <label className="ops-span">
                      Description
                      <textarea
                        name="description"
                        defaultValue={entry?.description}
                        minLength={2}
                        maxLength={250}
                        rows={3}
                        required
                      />
                    </label>
                    {group.item === "collection" && (
                      <label className="ops-span">
                        Image path
                        <input
                          name="image"
                          defaultValue={
                            entry && "image" in entry
                              ? String(entry.image)
                              : "/images/room.webp"
                          }
                          required
                        />
                      </label>
                    )}
                  </div>
                  <div className="ops-form-actions">
                    <button className="ops-button ops-primary">
                      Save {group.item}
                    </button>
                  </div>
                </form>
              </details>
            ))}
          </Panel>
        ))}
      </div>
    </>
  );
}

import Image from "next/image";
import Link from "@/components/activity-link";
import {
  saveHomeContent,
  saveJournalGuide,
  saveRoomContent,
  saveServicePolicy,
} from "@/app/admin/content-actions";
import { GuideSteps } from "@/components/admin/guide-steps";
import { AdminTitle, Feedback, Panel, adminMeta } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin";
import {
  getHomeContent,
  getRoomScene,
  getServicePolicy,
  servicePolicyFields,
} from "@/lib/editorial";
import { guideStepsSchema, homeFields, roomKeys } from "@/lib/editorial-schema";
import type { BlogPost } from "@/generated/prisma/client";

export const metadata = adminMeta("Storefront content");

const feedback: Record<string, string> = {
  saved: "Content saved.",
  invalid: "Check the required fields and their lengths.",
  duplicate: "That Journal URL already exists. Choose a different slug.",
  missing: "This guide could not be found.",
  "photo-saved": "Photo updated.",
  "photo-reset": "Default photo restored.",
  "invalid-photo":
    "Choose a readable JPEG, PNG, WebP or AVIF photo up to 12 MB.",
  "photo-error": "The photo could not be saved. Try again.",
};

export default async function ContentAdmin({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; section?: string }>;
}) {
  const db = await requireAdmin();
  const [query, home, rooms, guides, policy] = await Promise.all([
    searchParams,
    getHomeContent(),
    Promise.all(
      roomKeys.map(async (key) => ({ key, ...(await getRoomScene(key)) })),
    ),
    db.blogPost.findMany({
      where: { sample: { not: null } },
      orderBy: [{ publishedAt: "desc" }, { slug: "asc" }],
    }),
    getServicePolicy(),
  ]);
  const homeKeys = Object.keys(homeFields) as (keyof typeof homeFields)[];
  return (
    <>
      <AdminTitle
        title="Storefront content"
        description="Edit the homepage, room scenes, Journal guides and service policies."
      />
      <Feedback
        message={query.status && feedback[query.status]}
        error={
          !!query.status &&
          !["saved", "photo-saved", "photo-reset"].includes(query.status)
        }
      />
      <nav
        className="ops-form-actions editorial-nav"
        aria-label="Content sections"
      >
        <a className="ops-button" href="#home">
          Homepage
        </a>
        <a className="ops-button" href="#rooms">
          Room scenes
        </a>
        <a className="ops-button" href="#guides">
          Journal guides
        </a>
        <a className="ops-button" href="#service-policy">
          Service policies
        </a>
      </nav>
      <div id="service-policy" className="editorial-admin-section">
        <Panel
          title="Service policies"
          caption="Publish the approved delivery, return and warranty terms for customers."
        >
          <form action={saveServicePolicy} className="ops-form">
            {Object.entries(servicePolicyFields).map(([key, label]) => (
              <label key={key}>
                {label}
                <textarea
                  name={key}
                  rows={4}
                  maxLength={2000}
                  defaultValue={
                    policy?.[key as keyof typeof servicePolicyFields] ?? ""
                  }
                />
              </label>
            ))}
            <label className="ops-check">
              <input
                type="checkbox"
                name="published"
                defaultChecked={policy?.published}
              />{" "}
              Publish on Shipping &amp; Returns
            </label>
            <div className="ops-form-actions">
              <button className="ops-button">Save service policies</button>
            </div>
          </form>
        </Panel>
      </div>
      <div id="home" className="editorial-admin-section">
        <Panel
          title="Homepage"
          caption="Changes are published when saved. Featured products are set in each product’s Storefront placement panel."
        >
          <form className="ops-form" action={saveHomeContent}>
            <div className="ops-fields">
              {homeKeys.map((key) => {
                const long = key.endsWith("Copy");
                return (
                  <label key={key} className={long ? "ops-span" : undefined}>
                    {homeFields[key]}
                    {long ? (
                      <textarea
                        name={key}
                        rows={3}
                        required
                        maxLength={600}
                        defaultValue={home[key]}
                      />
                    ) : (
                      <input
                        name={key}
                        required={key !== "heroAlt"}
                        maxLength={key === "heroAlt" ? 180 : 100}
                        defaultValue={home[key]}
                      />
                    )}
                  </label>
                );
              })}
            </div>
            <div className="ops-form-actions">
              <button className="ops-button ops-primary">Save homepage</button>
            </div>
          </form>
          <EditorialPhoto
            target="home"
            label="Homepage hero photo"
            image={home.image}
            alt={home.heroAlt}
            fallback="A featured lamp’s primary photo is used when no hero photo is uploaded."
          />
        </Panel>
      </div>
      <div id="rooms" className="editorial-admin-section">
        <Panel
          title="Inspiration room scenes"
          caption="Room photos also appear in Room Preview, room collections and linked guides. Assign lamps in the Products editor."
        >
          {rooms.map((room) => (
            <details
              className="ops-disclosure"
              key={room.key}
              id={room.key}
              open={query.section === room.key || undefined}
            >
              <summary>{room.label}</summary>
              <form
                action={saveRoomContent}
                className="ops-form editorial-room-form"
              >
                <input type="hidden" name="key" value={room.key} />
                <div className="ops-fields">
                  <label>
                    Room label
                    <input
                      name="label"
                      defaultValue={room.label}
                      required
                      maxLength={60}
                    />
                  </label>
                  <label>
                    Scene heading
                    <input
                      name="title"
                      defaultValue={room.title}
                      required
                      maxLength={100}
                    />
                  </label>
                  <label className="ops-span">
                    Scene description
                    <textarea
                      name="description"
                      defaultValue={room.description}
                      required
                      maxLength={600}
                      rows={3}
                    />
                  </label>
                  <label className="ops-span">
                    Room image description
                    <input
                      name="alt"
                      defaultValue={room.alt}
                      required
                      maxLength={180}
                    />
                  </label>
                </div>
                <div className="ops-form-actions">
                  <button className="ops-button ops-primary">Save room</button>
                </div>
              </form>
              <EditorialPhoto
                target={room.key}
                label={room.label + " photo"}
                image={room.image}
                alt={room.alt}
              />
            </details>
          ))}
        </Panel>
      </div>
      <div id="guides" className="editorial-admin-section">
        <Panel
          title="Journal guides"
          caption="Published guides appear in the Journal, storefront search and the sitemap. The selected room supplies the cover photo and lamp links."
        >
          {[null, ...guides].map((guide) => (
            <details
              className="ops-disclosure"
              key={guide?.slug ?? "new"}
              id={guide ? "guide-" + guide.slug : "new-guide"}
              open={
                query.section ===
                  (guide ? "guide-" + guide.slug : "new-guide") || undefined
              }
            >
              <summary>
                {guide
                  ? guide.title +
                    (guide.published ? " · Published" : " · Draft")
                  : "Add a guide"}
              </summary>
              <GuideForm guide={guide} rooms={rooms} />
            </details>
          ))}
        </Panel>
      </div>
    </>
  );
}

function EditorialPhoto({
  target,
  label,
  image,
  alt,
  fallback,
}: {
  target: string;
  label: string;
  image?: string;
  alt: string;
  fallback?: string;
}) {
  return (
    <div className="editorial-photo">
      {image ? (
        <Image src={image} alt={alt} width={280} height={180} />
      ) : (
        <p className="ops-help">{fallback}</p>
      )}
      <form
        className="ops-form"
        method="post"
        encType="multipart/form-data"
        action="/api/admin/editorial-photo"
      >
        <input type="hidden" name="key" value={target} />
        <label>
          {label}
          <input
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            required
          />
        </label>
        <div className="ops-form-actions">
          <button className="ops-button">Upload photo</button>
          {image?.startsWith("/media/") && (
            <button
              className="ops-button"
              name="operation"
              value="reset"
              formNoValidate
            >
              Restore default photo
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function GuideForm({
  guide,
  rooms,
}: {
  guide: BlogPost | null;
  rooms: { key: string; label: string }[];
}) {
  const steps = guideStepsSchema.safeParse(guide?.body).data ?? [];
  return (
    <form action={saveJournalGuide} className="ops-form editorial-room-form">
      {guide && <input type="hidden" name="existingSlug" value={guide.slug} />}
      <div className="ops-fields">
        <label>
          Guide title
          <input
            name="title"
            defaultValue={guide?.title}
            required
            maxLength={100}
          />
        </label>
        <label>
          URL slug
          <input
            name="slug"
            defaultValue={guide?.slug}
            readOnly={!!guide}
            required
            maxLength={60}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
          />
        </label>
        <label className="ops-span">
          Guide summary
          <textarea
            name="description"
            defaultValue={guide?.description}
            required
            maxLength={600}
            rows={3}
          />
        </label>
        <label>
          Linked room
          <select
            name="sample"
            defaultValue={guide?.sample ?? rooms[0].key}
            required
          >
            {rooms.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <GuideSteps key={JSON.stringify(steps)} steps={steps} />
      <label className="ops-check">
        <input
          type="checkbox"
          name="published"
          defaultChecked={guide?.published}
        />{" "}
        Publish guide
      </label>
      <div className="ops-form-actions">
        <button className="ops-button ops-primary">Save guide</button>
        {guide?.published && (
          <Link className="ops-button" href={"/journal/" + guide.slug}>
            View guide
          </Link>
        )}
      </div>
    </form>
  );
}

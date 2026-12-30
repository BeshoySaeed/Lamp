import { saveMerchandising } from "@/app/admin/actions";
import { Panel } from "@/components/admin/ui";
import { getRoomScene } from "@/lib/editorial";
import { merchandisingSchema } from "@/lib/merchandising";
import { roomCollectionSamples } from "@/lib/room-collections";
import { defaultRoomPlacement } from "@/lib/room-samples";

const placementFields = [
  ["x", "Horizontal position (%)", 5, 95],
  ["y", "Vertical position (%)", 25, 95],
  ["size", "Preview size (%)", 12, 75],
] as const;

export async function ProductMerchandising({
  slug,
  value,
}: {
  slug: string;
  value: unknown;
}) {
  const settings = merchandisingSchema.safeParse(value).data;
  const rooms = await Promise.all(
    roomCollectionSamples.map(async (sample) => ({
      sample,
      label: (await getRoomScene(sample)).label,
    })),
  );
  return (
    <div className="ops-edit-extra" id="merchandising">
      <Panel
        title="Storefront placement"
        caption="Choose where this lamp appears when published."
      >
        <form action={saveMerchandising} className="ops-form">
          <input type="hidden" name="slug" value={slug} />
          <div className="ops-fields">
            <label>
              Homepage position
              <input
                type="number"
                name="homeOrder"
                min={1}
                max={999}
                defaultValue={settings?.homeOrder}
              />
            </label>
            <p className="ops-help">
              Lower numbers are shown first. The first featured lamp’s primary
              photo is used in the hero. Leave blank to skip featuring this
              lamp.
            </p>
            <label className="ops-span">
              Homepage caption
              <textarea
                name="homeStory"
                maxLength={300}
                rows={2}
                defaultValue={settings?.homeStory}
              />
            </label>
          </div>
          {rooms.map(({ sample, label }) => {
            const room = settings?.rooms[sample];
            const placement = room ?? defaultRoomPlacement;
            return (
              <details className="ops-disclosure" key={sample} open={!!room}>
                <summary>
                  {label}
                  {room ? " · assigned" : ""}
                </summary>
                <label className="ops-check">
                  <input
                    type="checkbox"
                    name={sample + "-enabled"}
                    defaultChecked={!!room}
                  />
                  Show in {label.toLowerCase()}
                </label>
                <div className="ops-fields">
                  <label className="ops-span">
                    Placement advice
                    <textarea
                      name={sample + "-caption"}
                      maxLength={300}
                      rows={2}
                      defaultValue={room?.caption}
                    />
                  </label>
                  {placementFields.map(([key, name, min, max]) => (
                    <label key={key}>
                      {name}
                      <input
                        type="number"
                        name={sample + "-" + key}
                        min={min}
                        max={max}
                        defaultValue={placement[key]}
                      />
                    </label>
                  ))}
                </div>
              </details>
            );
          })}
          <p className="ops-help">
            Room assignments appear in Collections, Inspiration, and Journal
            guides. Position and size apply to the sample room in Room Preview.
          </p>
          <div className="ops-form-actions">
            <button className="ops-button ops-primary">
              Save storefront placement
            </button>
          </div>
        </form>
      </Panel>
    </div>
  );
}

import Image from "next/image";
import { updateGalleryPhoto } from "@/app/admin/photo-actions";
import type { GalleryPhoto, PhotoOwner } from "@/lib/media-types";
import { Badge, Feedback, Panel } from "./ui";
import { PhotoUpload, RemovePhotoButton } from "./photo-upload";

const messages: Record<string, string> = {
  describe: "Photo description updated.",
  primary: "Primary photo updated.",
  remove: "Photo removed.",
  invalid: "Enter a description with 1 to 180 characters.",
};
export function PhotoGallery({
  owner,
  photos,
  status,
}: {
  owner: PhotoOwner;
  photos: GalleryPhoto[];
  status?: string;
}) {
  return (
    <div className="ops-edit-extra" id="photos">
      <Feedback
        message={status ? messages[status] : undefined}
        error={status === "invalid"}
      />
      <Panel
        title="Photos"
        caption={
          owner.kind === "lamp"
            ? "The primary photo appears in listings and opens the lamp gallery."
            : "The primary photo appears next to this option in the Lamp Studio."
        }
      >
        <PhotoUpload owner={owner} />
        {photos.length ? (
          <ul className="ops-photo-grid" aria-label="Uploaded photos">
            {photos.map((photo, index) => (
              <li key={photo.id} className="ops-photo-card">
                <div className="ops-photo-image">
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    sizes="(max-width: 520px) 90vw, 260px"
                  />
                  {index === 0 && <Badge tone="good">Primary photo</Badge>}
                </div>
                <form action={updateGalleryPhoto} className="ops-form">
                  <input type="hidden" name="kind" value={owner.kind} />
                  <input type="hidden" name="ownerId" value={owner.ownerId} />
                  <input type="hidden" name="photoId" value={photo.id} />
                  <label>
                    Photo {index + 1} description
                    <input
                      name="alt"
                      defaultValue={photo.alt}
                      maxLength={180}
                      required
                    />
                  </label>
                  <div className="ops-form-actions">
                    <button
                      type="submit"
                      name="action"
                      value="describe"
                      className="ops-button"
                    >
                      Save description
                    </button>
                    {index !== 0 && (
                      <button
                        type="submit"
                        name="action"
                        value="primary"
                        formNoValidate
                        className="ops-button"
                      >
                        Set as primary
                      </button>
                    )}
                    <RemovePhotoButton />
                  </div>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ops-empty">No photos yet.</p>
        )}
      </Panel>
    </div>
  );
}

"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { beginActivity } from "@/lib/site-activity";
import { Upload } from "lucide-react";
import {
  maximumPhotoBytes,
  photoAccept,
  type PhotoOwner,
} from "@/lib/media-types";

export function PhotoUpload({ owner }: { owner: PhotoOwner }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const selected = new FormData(form);
    const files = selected
      .getAll("files")
      .filter(
        (value): value is File => value instanceof File && value.size > 0,
      );
    if (!files.length) {
      setErrors(["Choose one or more photos to upload."]);
      return;
    }

    const failed: string[] = [];
    let uploaded = 0;
    setErrors([]);
    setNotice("");
    setBusy("Preparing photos…");
    const finish = beginActivity();
    try {
      for (const [index, file] of files.entries()) {
        if (file.size > maximumPhotoBytes) {
          failed.push(file.name + " exceeds 12 MB.");
          continue;
        }
        setBusy("Uploading " + (index + 1) + " of " + files.length + "…");
        const payload = new FormData();
        payload.set("kind", owner.kind);
        payload.set("ownerId", owner.ownerId);
        payload.set("file", file);
        try {
          const response = await fetch("/api/admin/photos", {
            method: "POST",
            body: payload,
          });
          const result = await response.json();
          if (!response.ok)
            failed.push(file.name + " · " + (result.error ?? "Upload failed."));
          else uploaded++;
        } catch {
          failed.push(file.name + " could not be uploaded. Try again.");
        }
      }
      if (uploaded) {
        form.reset();
        setNotice(
          uploaded === 1 ? "1 photo uploaded." : uploaded + " photos uploaded.",
        );
        router.refresh();
      }
      setErrors(failed);
    } finally {
      finish();
      setBusy("");
    }
  }

  return (
    <form className="ops-form ops-photo-upload" onSubmit={upload}>
      <label>
        Choose photos
        <input
          type="file"
          name="files"
          multiple
          accept={photoAccept}
          disabled={!!busy}
          aria-describedby="photo-format-help"
          required
        />
      </label>
      <p className="ops-help" id="photo-format-help">
        JPEG, PNG, WebP or AVIF. Up to 12 MB per photo.
      </p>
      <div className="ops-form-actions">
        <button
          type="submit"
          className="ops-button ops-primary"
          disabled={!!busy}
        >
          <Upload size={16} aria-hidden="true" /> Upload photos
        </button>
      </div>
      {(busy || notice) && (
        <p role="status" className="ops-help">
          {busy || notice}
        </p>
      )}
      {errors.length > 0 && (
        <ul className="ops-photo-errors" role="alert">
          {errors.map((error, index) => (
            <li key={index}>{error}</li>
          ))}
        </ul>
      )}
    </form>
  );
}

export function RemovePhotoButton() {
  return (
    <button
      type="submit"
      name="action"
      value="remove"
      formNoValidate
      className="ops-button ops-destructive"
      onClick={(event) => {
        if (!window.confirm("Remove this photo from the gallery?"))
          event.preventDefault();
      }}
    >
      Remove photo
    </button>
  );
}

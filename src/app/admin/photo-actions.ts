"use server";
import { notFound, redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { z } from "zod";
import { adminDatabase } from "@/lib/admin";
import { listPhotos, lockGallery } from "@/lib/gallery";
import { photoAltSchema, photoOwnerSchema } from "@/lib/media-types";

export async function updateGalleryPhoto(form: FormData) {
  const db = await adminDatabase();
  const owner = photoOwnerSchema.parse(Object.fromEntries(form));
  const id = z.cuid().parse(form.get("photoId"));
  const action = z
    .enum(["describe", "primary", "remove"])
    .parse(form.get("action"));
  const alt =
    action === "describe" ? photoAltSchema.safeParse(form.get("alt")) : null;
  const editor = owner.kind === "lamp" ? "/admin/products" : "/admin/parts";
  const returnTo = editor + "?edit=" + encodeURIComponent(owner.ownerId);
  if (alt && !alt.success) redirect(returnTo + "&photo=invalid#photos");

  const changed = await db.$transaction(async (tx) => {
    if (!(await lockGallery(tx, owner))) return false;
    const images = await listPhotos(tx, owner);
    const current = images.find((photo) => photo.id === id);
    if (!current) return false;
    if (action === "remove") {
      if (owner.kind === "lamp")
        await tx.productImage.delete({ where: { id } });
      else await tx.lampPartImage.delete({ where: { id } });
      if (current.mediaId)
        await tx.mediaAsset.delete({ where: { id: current.mediaId } });
      return true;
    }
    const update = (
      recordId: string,
      data: { position?: number; alt?: string },
    ) =>
      owner.kind === "lamp"
        ? tx.productImage.update({ where: { id: recordId }, data })
        : tx.lampPartImage.update({ where: { id: recordId }, data });
    if (alt?.success) await update(id, { alt: alt.data });
    const primary = images[0];
    if (action === "primary" && id !== primary.id) {
      await update(id, { position: -1 });
      await update(primary.id, { position: current.position });
      await update(id, { position: primary.position });
    }
    return true;
  });
  if (!changed) notFound();
  updateTag("catalog");
  redirect(returnTo + "&photo=" + action + "#photos");
}

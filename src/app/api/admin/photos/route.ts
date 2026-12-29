import { revalidateTag } from "next/cache";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { listPhotos, lockGallery } from "@/lib/gallery";
import { PhotoInputError, preparePhoto, readPhotoForm } from "@/lib/media";
import { photoAltSchema, photoOwnerSchema, photoURL } from "@/lib/media-types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!db || user?.role !== "ADMIN") {
    return Response.json(
      { error: "Sign in as an administrator to upload photos." },
      { status: 403 },
    );
  }
  const allowedOrigin = new URL(process.env.APP_URL ?? request.url).origin;
  if (
    request.headers.get("origin") !== allowedOrigin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    return Response.json(
      { error: "Use the dashboard to upload photos." },
      { status: 403 },
    );
  }
  try {
    const form = await readPhotoForm(request);
    const parsed = photoOwnerSchema.safeParse(Object.fromEntries(form));
    const file = form.get("file");
    const alt = form.get("alt");
    if (
      !parsed.success ||
      !(file instanceof File) ||
      (alt && !photoAltSchema.safeParse(alt).success)
    ) {
      throw new PhotoInputError(
        "Select a photo and use up to 180 characters for its description.",
      );
    }
    const owner = parsed.data;
    const prepared = await preparePhoto(file);
    const created = await db.$transaction(async (tx) => {
      const parent = await lockGallery(tx, owner);
      if (!parent) return null;
      const photos = await listPhotos(tx, owner);
      const position = (photos.at(-1)?.position ?? -1) + 1;
      const media = await tx.mediaAsset.create({
        data: prepared,
        select: { id: true },
      });
      const description =
        typeof alt === "string" && alt.trim()
          ? alt.trim()
          : parent.name + " photo " + (position + 1);
      if (owner.kind === "lamp") {
        await tx.productImage.create({
          data: {
            productSlug: owner.ownerId,
            mediaId: media.id,
            url: photoURL(media.id),
            alt: description,
            position,
          },
        });
      } else {
        await tx.lampPartImage.create({
          data: {
            partId: owner.ownerId,
            mediaId: media.id,
            alt: description,
            position,
          },
        });
      }
      return media.id;
    });
    if (!created)
      return Response.json(
        { error: "Save the lamp or part before uploading photos." },
        { status: 404 },
      );
    revalidateTag("catalog", { expire: 0 });
    return Response.json({ id: created }, { status: 201 });
  } catch (error) {
    if (error instanceof PhotoInputError)
      return Response.json({ error: error.message }, { status: 400 });
    console.error("Catalog photo upload failed", error);
    return Response.json(
      { error: "The photo could not be saved. Try again." },
      { status: 500 },
    );
  }
}

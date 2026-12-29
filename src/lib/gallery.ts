import type { Prisma } from "@/generated/prisma/client";
import { photoURL, type PhotoOwner } from "./media-types";

type GalleryConnection = Pick<
  Prisma.TransactionClient,
  "productImage" | "lampPartImage"
>;

export async function listPhotos(
  connection: GalleryConnection,
  owner: PhotoOwner,
) {
  if (owner.kind === "lamp") {
    const images = await connection.productImage.findMany({
      where: { productSlug: owner.ownerId },
      orderBy: { position: "asc" },
      select: { id: true, url: true, alt: true, position: true, mediaId: true },
    });
    return images.map(({ url, ...image }) => ({ ...image, src: url }));
  }
  const images = await connection.lampPartImage.findMany({
    where: { partId: owner.ownerId },
    orderBy: { position: "asc" },
    select: { id: true, alt: true, position: true, mediaId: true },
  });
  return images.map((image) => ({ ...image, src: photoURL(image.mediaId) }));
}

export async function lockGallery(
  connection: Prisma.TransactionClient,
  owner: PhotoOwner,
) {
  const rows =
    owner.kind === "lamp"
      ? await connection.$queryRaw<
          { name: string }[]
        >`SELECT name FROM "Product" WHERE slug = ${owner.ownerId} FOR UPDATE`
      : await connection.$queryRaw<
          { name: string }[]
        >`SELECT name FROM "LampPart" WHERE id = ${owner.ownerId} FOR UPDATE`;
  return rows[0];
}

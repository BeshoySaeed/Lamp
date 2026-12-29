import { z } from "zod";
import { slugSchema } from "./schema";

export const photoOwnerSchema = z.object({
  kind: z.enum(["lamp", "part"]),
  ownerId: slugSchema,
});
export type PhotoOwner = z.infer<typeof photoOwnerSchema>;
export type GalleryPhoto = {
  id: string;
  src: string;
  alt: string;
  position: number;
};
export const photoAltSchema = z.string().trim().min(1).max(180);
export const maximumPhotoBytes = 12 * 1024 * 1024;
export const photoAccept = "image/jpeg,image/png,image/webp,image/avif";
export const photoURL = (id: string) => "/media/" + id;

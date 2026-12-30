import { z } from "zod";
import type { Product } from "./catalog";
import type { RoomSample } from "./room-samples";

const room = z.object({
  caption: z.string().trim().max(300),
  x: z.number().int().min(5).max(95),
  y: z.number().int().min(25).max(95),
  size: z.number().int().min(12).max(75),
});

export const merchandisingSchema = z.object({
  homeOrder: z.number().int().min(1).max(999).optional(),
  homeStory: z.string().trim().max(300).optional(),
  rooms: z.object({
    reading: room.optional(),
    dining: room.optional(),
    hallway: room.optional(),
  }),
});

export type Merchandising = z.infer<typeof merchandisingSchema>;

export function getFeaturedLamps(catalog: Product[]) {
  return catalog
    .filter((lamp) => lamp.merchandising?.homeOrder !== undefined)
    .sort(
      (a, b) =>
        (a.merchandising?.homeOrder ?? 0) - (b.merchandising?.homeOrder ?? 0),
    );
}

export function getRoomLamps(catalog: Product[], sample: RoomSample) {
  return catalog.flatMap((lamp) => {
    const room = lamp.merchandising?.rooms[sample];
    return room ? [{ lamp, placement: room.caption || lamp.summary }] : [];
  });
}

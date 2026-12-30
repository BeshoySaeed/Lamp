import { inspirationStories } from "./inspiration";
import type { RoomSample } from "./room-samples";

export const roomCollectionSamples = Object.keys(
  inspirationStories,
) as RoomSample[];

export function roomCollectionPath(sample: RoomSample) {
  return "/collections/room/" + sample;
}

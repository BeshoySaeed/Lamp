import type { RoomSample } from "./room-samples";

type RoomStory = {
  label: string;
  title: string;
  description: string;
};

export const inspirationStories = {
  reading: {
    label: "Reading corner",
    title: "A corner for reading",
    description:
      "Bring the light close to the chair. Start with the surface you have, then decide whether the lamp belongs on the table or on the floor.",
  },
  dining: {
    label: "Dining table",
    title: "Light over the table",
    description:
      "Let the table set the position of the lamp. A pendant draws attention to the people gathered beneath it.",
  },
  hallway: {
    label: "Hallway",
    title: "A softer welcome",
    description:
      "Give the entry a point of light without crowding the passage. Start at the console or use an empty corner to light the wall.",
  },
} satisfies Record<RoomSample, RoomStory>;

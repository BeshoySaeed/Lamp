export type RoomPlacement = { x: number; y: number; size: number };

export const defaultRoomPlacement: RoomPlacement = { x: 66, y: 72, size: 44 };

type RoomSampleData = {
  image: string;
  alt: string;
};

const roomSamples = {
  reading: {
    image: "/images/room.webp",
    alt: "Reading corner with a low walnut sideboard and an armchair",
  },
  dining: {
    image: "/images/room-dining.webp",
    alt: "Oval walnut dining table and chairs against a limewash wall",
  },
  hallway: {
    image: "/images/room-hallway.webp",
    alt: "Walnut console against a plaster wall beside an open hallway",
  },
} satisfies Record<string, RoomSampleData>;

export type RoomSample = keyof typeof roomSamples;

export function readRoomSample(value: unknown): RoomSample | undefined {
  if (typeof value === "string" && Object.hasOwn(roomSamples, value))
    return value as RoomSample;
}

export function getRoomSample(sample: RoomSample): RoomSampleData {
  return roomSamples[sample];
}

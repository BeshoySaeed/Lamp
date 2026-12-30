import "server-only";
import { cache } from "react";
import { db } from "./db";
import {
  defaultHomeContent,
  homeContentSchema,
  roomContentSchema,
} from "./editorial-schema";
import { inspirationStories } from "./inspiration";
import { getRoomSample, type RoomSample } from "./room-samples";
import { photoURL } from "./media-types";

const editorialRows = cache(async () =>
  db ? await db.editorialContent.findMany() : [],
);

export async function getHomeContent() {
  const row = (await editorialRows()).find(({ key }) => key === "home");
  const content =
    homeContentSchema.safeParse(row?.value).data ?? defaultHomeContent;
  return {
    ...content,
    image: row?.mediaId ? photoURL(row.mediaId) : undefined,
  };
}

export const getRoomScene = cache(async (sample: RoomSample) => {
  const row = (await editorialRows()).find(({ key }) => key === sample);
  const defaultPhoto = getRoomSample(sample);
  const content = roomContentSchema.safeParse(row?.value).data;
  return {
    ...inspirationStories[sample],
    alt: defaultPhoto.alt,
    ...content,
    image: row?.mediaId ? photoURL(row.mediaId) : defaultPhoto.image,
  };
});

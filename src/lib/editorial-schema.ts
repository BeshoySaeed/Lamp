import { z } from "zod";

export const roomKeys = ["reading", "dining", "hallway"] as const;
export const editorialKeys = ["home", ...roomKeys] as const;
export const editorialKeySchema = z.enum(editorialKeys);
export const roomKeySchema = z.enum(roomKeys);
export const guideStepLimit = 12;
const title = z.string().trim().min(1).max(100);
const copy = z.string().trim().min(1).max(600);

export const homeFields = {
  heroTitle: "Hero heading",
  heroAccent: "Hero heading second line",
  heroCopy: "Hero introduction",
  heroAlt: "Hero image description",
  collectionTitle: "Collection heading",
  collectionCopy: "Collection introduction",
  studioTitle: "Lamp Studio heading",
  studioCopy: "Lamp Studio introduction",
  roomTitle: "Room Preview heading",
  roomAccent: "Room Preview accented text",
  roomCopy: "Room Preview introduction",
  categoryTitle: "Category heading",
  journalTitle: "Journal heading",
  newsletterTitle: "Newsletter heading",
  newsletterCopy: "Newsletter introduction",
} as const;

export const homeContentSchema = z.object({
  heroTitle: title,
  heroAccent: title,
  heroCopy: copy,
  heroAlt: z.string().trim().max(180).default(""),
  collectionTitle: title,
  collectionCopy: copy,
  studioTitle: title,
  studioCopy: copy,
  roomTitle: title,
  roomAccent: title,
  roomCopy: copy,
  categoryTitle: title,
  journalTitle: title,
  newsletterTitle: title,
  newsletterCopy: copy,
});

export const defaultHomeContent: z.infer<typeof homeContentSchema> = {
  heroTitle: "Light, shaped",
  heroAccent: "for living.",
  heroCopy:
    "Find a light for the way you use a room. Choose a lamp, change its shade, structure or finish, then see your build in your own space.",
  heroAlt: "",
  collectionTitle: "The lamp collection",
  collectionCopy: "Start with a place that could use a little light.",
  studioTitle: "A different shade changes the lamp.",
  studioCopy:
    "Keep the shape you love and try a different shade, structure or finish. Lamp Studio shows the selected parts and updates the price as you build.",
  roomTitle: "See the lamp",
  roomAccent: "in your room.",
  roomCopy:
    "Try the sample room or use your own photo. Move the lamp around to get a sense of scale, then return to Studio to try another finish.",
  categoryTitle: "Find your light",
  journalTitle: "Living with light",
  newsletterTitle: "New light, occasionally.",
  newsletterCopy: "Collection releases and ideas for lighting your home.",
};

export const roomContentSchema = z.object({
  label: z.string().trim().min(1).max(60),
  title,
  description: copy,
  alt: z.string().trim().min(1).max(180),
});
export const guideStepsSchema = z
  .array(
    z.object({
      title,
      text: z.string().trim().min(1).max(2400),
    }),
  )
  .min(1)
  .max(guideStepLimit);
export const guideContentSchema = z.object({
  title,
  description: copy,
  sample: roomKeySchema,
  steps: guideStepsSchema,
});

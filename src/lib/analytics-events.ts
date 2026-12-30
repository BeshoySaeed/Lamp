import { z } from "zod";
import { slugSchema } from "./schema";

const shopSource = z.enum(["shop", "search", "category", "collection"]);
const toolSource = z.enum(["studio", "room_preview"]);
const bagSource = z.enum(["lamp_card", "product", "studio", "room_preview"]);
export type BagAnalyticsSource = z.infer<typeof bagSource>;

export const analyticsEventSchema = z.discriminatedUnion("event", [
  z.strictObject({
    event: z.literal("catalog_view"),
    source: shopSource,
    search: z
      .discriminatedUnion("result", [
        z.strictObject({ result: z.literal("found") }),
        z.strictObject({
          result: z.literal("empty"),
          reason: z.enum(["filters", "no_match"]),
          term: z.string().max(64).optional(),
        }),
      ])
      .optional(),
  }),
  z.strictObject({
    event: z.enum(["product_view", "quick_view"]),
    slug: slugSchema,
  }),
  z.strictObject({ event: z.literal("tool_view"), source: toolSource }),
  z.strictObject({
    event: z.literal("build_changed"),
    source: toolSource,
    slug: slugSchema,
  }),
  z.strictObject({
    event: z.enum(["room_photo_ready", "room_adjusted", "room_suggestions"]),
  }),
  z.strictObject({
    event: z.literal("room_recommendation_selected"),
    slug: slugSchema,
  }),
  z.strictObject({
    event: z.literal("added_to_bag"),
    source: bagSource,
    slug: slugSchema,
  }),
]);

export type AnalyticsEvent = z.infer<typeof analyticsEventSchema>;

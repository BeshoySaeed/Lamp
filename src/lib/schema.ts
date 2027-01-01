import { z } from "zod";
import type { LampCompatibility } from "./lamp-compatibility";
export const emailSchema = z
  .email()
  .max(254)
  .transform((x) => x.toLowerCase());
export const slugSchema = z
  .string()
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const configSchema = z.object({
  shade: slugSchema,
  stem: slugSchema,
  finish: slugSchema,
});
export const compatibilitySchema = z.object({
  allowed: z
    .object({
      shade: z.array(slugSchema),
      stem: z.array(slugSchema),
      finish: z.array(slugSchema),
    })
    .optional(),
  excludedPairs: z.array(z.tuple([slugSchema, slugSchema])),
});

export function readCompatibility(
  value: unknown,
): LampCompatibility | undefined {
  if (value == null) return undefined;
  return (
    compatibilitySchema.safeParse(value).data ?? {
      allowed: { shade: [], stem: [], finish: [] },
      excludedPairs: [],
    }
  );
}
export const cartLine = z.object({
  slug: slugSchema,
  config: configSchema,
  quantity: z.number().int().min(1).max(10),
});
export const cartSchema = z.array(cartLine).max(12);
export type CartLine = z.infer<typeof cartLine>;
export const orderItemsSchema = z.array(
  z.object({
    slug: slugSchema,
    name: z.string(),
    configuration: z.string(),
    config: z.unknown().optional(),
    quantity: z.number().int().positive(),
    unit: z.number().int().nonnegative(),
  }),
);
export const checkoutSchema = z.object({
  token: z.uuid(),
  quote: z.string().min(2).max(7000),
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  address: z.string().trim().min(5).max(180),
  city: z.string().trim().min(2).max(100),
  postal: z.string().trim().min(3).max(15),
  discount: z.string().max(32).optional(),
});
export const accountSchema = z.object({
  email: emailSchema,
  password: z.string().min(12).max(128),
});

export const moneyInput = z
  .string()
  .regex(/^\d{1,6}(?:\.\d{1,2})?$/)
  .transform((value) => {
    const [whole, fractional = ""] = value.split(".");
    return Number(whole) * 100 + Number(fractional.padEnd(2, "0"));
  });

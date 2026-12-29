import { z } from "zod";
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
export const cartLine = z.object({
  slug: slugSchema,
  config: configSchema,
  quantity: z.number().int().min(1).max(10),
});
export const cartSchema = z.array(cartLine).max(12);
export type CartLine = z.infer<typeof cartLine>;
export const checkoutSchema = z.object({
  token: z.uuid(),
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

export const dollarInput = z
  .string()
  .regex(/^\d{1,6}(?:\.\d{1,2})?$/)
  .transform((value) => {
    const [dollars, cents = ""] = value.split(".");
    return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
  });

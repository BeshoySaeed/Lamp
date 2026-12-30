"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDatabase } from "@/lib/admin";
import { moneyInput } from "@/lib/schema";
import { Prisma } from "@/generated/prisma/client";

const countryCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/);
const switchOn = (form: FormData, key: string) => form.get(key) === "on";

function deliveryError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") redirect("/admin/delivery?status=duplicate");
    if (error.code === "P2025" || error.code === "P2003")
      redirect("/admin/delivery?status=invalid");
  }
  throw error;
}

function refreshDelivery(): never {
  revalidatePath("/checkout");
  revalidatePath("/shipping-returns");
  redirect("/admin/delivery?status=saved");
}

export async function saveDeliveryCountry(form: FormData) {
  const db = await adminDatabase();
  const input = z
    .object({
      code: countryCode,
      name: z.string().trim().min(2).max(80),
      defaultFee: z.union([moneyInput, z.literal("").transform(() => null)]),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/admin/delivery?status=invalid");
  const { code, ...fields } = input.data;
  const data = {
    ...fields,
    active: switchOn(form, "active"),
    cash: switchOn(form, "cash"),
    card: switchOn(form, "card"),
  };
  try {
    if (form.get("edit") === "1")
      await db.deliveryCountry.update({ where: { code }, data });
    else await db.deliveryCountry.create({ data: { code, ...data } });
  } catch (error) {
    deliveryError(error);
  }
  refreshDelivery();
}

export async function saveDeliveryCity(form: FormData) {
  const db = await adminDatabase();
  const input = z
    .object({
      id: z.cuid().optional(),
      countryCode,
      city: z.string().trim().min(2).max(80),
      region: z.string().trim().max(80),
      fee: moneyInput,
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/admin/delivery?status=invalid");
  const { id, ...fields } = input.data;
  const data = { ...fields, active: switchOn(form, "active") };
  try {
    if (id) await db.deliveryCity.update({ where: { id }, data });
    else await db.deliveryCity.create({ data });
  } catch (error) {
    deliveryError(error);
  }
  refreshDelivery();
}

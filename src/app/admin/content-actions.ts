"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { adminDatabase } from "@/lib/admin";
import { servicePolicySchema } from "@/lib/editorial";
import {
  guideContentSchema,
  guideStepLimit,
  homeContentSchema,
  roomContentSchema,
  roomKeySchema,
} from "@/lib/editorial-schema";
import { slugSchema } from "@/lib/schema";
import { Prisma } from "@/generated/prisma/client";

export async function saveServicePolicy(form: FormData) {
  const db = await adminDatabase();
  const value = servicePolicySchema.safeParse({
    delivery: form.get("delivery"),
    returns: form.get("returns"),
    warranty: form.get("warranty"),
    published: form.get("published") === "on",
  });
  if (!value.success) redirect("/admin/content?status=invalid#service-policy");
  await db.editorialContent.upsert({
    where: { key: "service-policy" },
    create: { key: "service-policy", value: value.data },
    update: { value: value.data },
  });
  revalidatePath("/shipping-returns");
  redirect("/admin/content?status=saved#service-policy");
}
export async function saveHomeContent(form: FormData) {
  const db = await adminDatabase();
  const parsed = homeContentSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/admin/content?status=invalid#home");
  await db.editorialContent.upsert({
    where: { key: "home" },
    create: { key: "home", value: parsed.data },
    update: { value: parsed.data },
  });
  updateTag("storefront-search");
  revalidatePath("/", "layout");
  redirect("/admin/content?status=saved#home");
}

export async function saveRoomContent(form: FormData) {
  const db = await adminDatabase();
  const key = roomKeySchema.safeParse(form.get("key")).data;
  if (!key) redirect("/admin/content?status=invalid#rooms");
  const parsed = roomContentSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    redirect("/admin/content?status=invalid&section=" + key + "#" + key);
  await db.editorialContent.upsert({
    where: { key },
    create: { key, value: parsed.data },
    update: { value: parsed.data },
  });
  updateTag("storefront-search");
  revalidatePath("/", "layout");
  redirect("/admin/content?status=saved&section=" + key + "#" + key);
}

export async function saveJournalGuide(form: FormData) {
  const db = await adminDatabase();
  const slug = slugSchema.safeParse(form.get("slug")).data;
  const existingSlug = slugSchema.safeParse(form.get("existingSlug")).data;
  const section = existingSlug ? "guide-" + existingSlug : "new-guide";
  const fail = (status: string) =>
    redirect(
      "/admin/content?status=" + status + "&section=" + section + "#" + section,
    );
  if (!slug || (form.has("existingSlug") && existingSlug !== slug))
    return fail("invalid");
  const stepTitles = form.getAll("stepTitle");
  const stepTexts = form.getAll("stepText");
  if (
    stepTitles.length !== stepTexts.length ||
    stepTitles.length > guideStepLimit
  )
    return fail("invalid");
  const parsed = guideContentSchema.safeParse({
    title: form.get("title"),
    description: form.get("description"),
    sample: form.get("sample"),
    steps: stepTitles.map((title, index) => ({
      title,
      text: stepTexts[index],
    })),
  });
  if (!parsed.success) return fail("invalid");
  const { steps, ...fields } = parsed.data;
  const data = {
    ...fields,
    body: steps,
    published: form.get("published") === "on",
  };
  if (existingSlug) {
    const changed = await db.blogPost.updateMany({
      where: { slug, sample: { not: null } },
      data,
    });
    if (!changed.count) return fail("missing");
  } else {
    try {
      await db.blogPost.create({ data: { ...data, slug, image: "" } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        return fail("duplicate");
      throw error;
    }
  }
  updateTag("storefront-search");
  revalidatePath("/", "layout");
  redirect(
    "/admin/content?status=saved&section=guide-" + slug + "#guide-" + slug,
  );
}

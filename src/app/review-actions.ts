"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/limit";
import { hasShippedLamp } from "@/lib/review-eligibility";
import { slugSchema } from "@/lib/schema";

export async function submitReview(form: FormData) {
  const parsedSlug = slugSchema.safeParse(form.get("slug"));
  if (!parsedSlug.success) redirect("/shop");
  const slug = parsedSlug.data;
  const path = "/shop/" + slug;
  const user = await currentUser();
  if (!db || !user) redirect("/account");
  const input = z
    .object({
      rating: z.enum(["1", "2", "3", "4", "5"]).transform(Number),
      body: z.string().trim().min(10).max(1500),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) redirect(path + "?review=invalid#reviews");
  if (!(await rateLimit("review", user.id, 12)))
    redirect(path + "?review=limited#reviews");
  const status = await db.$transaction(async (tx) => {
    const [product] = await tx.$queryRaw<{ slug: string }[]>`
      SELECT slug FROM "Product" WHERE slug = ${slug} AND active FOR SHARE
    `;
    if (!product || !(await hasShippedLamp(tx, user.id, slug)))
      return "ineligible";
    const result = await tx.review.createMany({
      data: { userId: user.id, productSlug: slug, ...input.data },
      skipDuplicates: true,
    });
    return result.count ? "submitted" : "duplicate";
  });
  revalidatePath(path);
  revalidatePath("/admin/reviews");
  redirect(path + "?review=" + status + "#reviews");
}

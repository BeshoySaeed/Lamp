"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDatabase } from "@/lib/admin";

export async function moderateReview(form: FormData) {
  const db = await adminDatabase();
  const input = z
    .object({
      id: z.cuid(),
      action: z.enum(["publish", "hide"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/admin/reviews?status=error");
  const published = input.data.action === "publish";
  const review = await db.review.updateManyAndReturn({
    where: { id: input.data.id, published: !published },
    data: { published },
    select: { productSlug: true },
  });
  if (!review.length) redirect("/admin/reviews?status=error");
  revalidatePath("/shop/" + review[0].productSlug);
  revalidatePath("/admin/reviews");
  redirect(
    published
      ? "/admin/reviews?status=published"
      : "/admin/reviews?view=published&status=hidden",
  );
}

"use server";

import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { adminDatabase } from "@/lib/admin";
import { slugSchema } from "@/lib/schema";
import {
  checklistKeys,
  checklistNotes,
  partVerificationSchema,
  productChecklistSchema,
  specificationGroups,
  customSpecificationLimit,
} from "@/lib/product-checklist";

export async function saveProductChecklist(form: FormData) {
  const db = await adminDatabase();
  const slug = slugSchema.safeParse(form.get("slug")).data;
  if (!slug) redirect("/admin/products");
  const editor = "/admin/products?edit=" + encodeURIComponent(slug);
  const customSpecs = Array.from(
    { length: customSpecificationLimit },
    (_, index) => ({
      label: String(form.get("custom-label-" + index) ?? "").trim(),
      value: String(form.get("custom-value-" + index) ?? "").trim(),
      compare: form.get("custom-compare-" + index) === "on",
    }),
  ).filter(({ label, value }) => label || value);
  const checklist = productChecklistSchema.safeParse({
    customSpecs,
    specs: Object.fromEntries(
      specificationGroups.flatMap(({ fields }) =>
        fields.map(([key]) => [key, form.get("spec-" + key)]),
      ),
    ),
    notes: Object.fromEntries(
      checklistNotes.map(([key]) => [key, form.get("note-" + key)]),
    ),
    checked: checklistKeys.filter((key) => form.get("check-" + key) === "on"),
    reviewer: form.get("reviewer"),
    date: form.get("date"),
    evidence: form.get("evidence"),
    published: form.get("published") === "on",
  });
  if (!checklist.success) redirect(editor + "&checklist=invalid#checklist");
  const result = await db.product.updateMany({
    where: { slug },
    data: { checklist: checklist.data },
  });
  if (!result.count) redirect("/admin/products?status=missing");
  updateTag("catalog");
  revalidatePath("/shop/" + slug);
  redirect(editor + "&checklist=saved#checklist");
}

export async function savePartVerification(form: FormData) {
  const db = await adminDatabase();
  const id = slugSchema.safeParse(form.get("id")).data;
  if (!id) redirect("/admin/parts");
  const editor = "/admin/parts?edit=" + encodeURIComponent(id);
  const verification = partVerificationSchema.safeParse(
    Object.fromEntries(form),
  );
  if (!verification.success)
    redirect(editor + "&verification=invalid#verification");
  const result = await db.lampPart.updateMany({
    where: { id },
    data: { verification: verification.data },
  });
  if (!result.count) redirect("/admin/parts?status=invalid");
  redirect(editor + "&verification=saved#verification");
}

"use server";

import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { signIn } from "@/auth";
import { localSetupDatabase, setupId } from "@/lib/local-admin";
import { hashPassword } from "@/lib/password";
import { accountSchema } from "@/lib/schema";
import { rateLimit } from "@/lib/limit";

export async function createFirstAdmin(form: FormData) {
  const db = await localSetupDatabase();
  if (!db) notFound();
  const result = accountSchema
    .extend({
      name: z.string().trim().min(2).max(90),
      confirmation: z.string().max(128),
    })
    .safeParse(Object.fromEntries(form));
  if (
    !result.success ||
    result.data.password !== result.data.confirmation ||
    !(await rateLimit("admin-setup", "local", 12))
  )
    redirect("/admin/setup?status=invalid");

  const { name, email, password } = result.data;
  const passwordHash = hashPassword(password);
  try {
    await db.$transaction(async (tx) => {
      await tx.adminBootstrap.create({ data: { id: setupId } });
      if (
        await tx.user.findFirst({
          where: { role: "ADMIN" },
          select: { id: true },
        })
      ) {
        throw Error("Administrator already exists.");
      }
      await tx.user.create({
        data: { email, name, passwordHash, role: "ADMIN" },
      });
    });
  } catch {
    redirect("/admin/setup?status=retry");
  }
  await signIn("credentials", { email, password, redirectTo: "/admin" });
}

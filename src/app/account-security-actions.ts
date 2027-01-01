"use server";

import { createHash, createHmac, randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import {
  emailDeliveryConfig,
  sendTransactionalEmail,
} from "@/lib/transactional-email";
import { hashPasswordAsync } from "@/lib/password";
import { emailSchema } from "@/lib/schema";
import { rateLimit } from "@/lib/limit";

const route = "/account/security";
const digestOf = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const validToken = z.string().regex(/^[a-f0-9]{64}$/);

async function emailAccountLink(
  user: { id: string; email: string },
  purpose: "reset" | "verify",
) {
  const config = emailDeliveryConfig();
  if (!db || !config) return;
  const token = randomBytes(32).toString("hex");
  const digest = digestOf(token);
  const expiresAt = new Date(
    Date.now() + (purpose === "reset" ? 30 : 60) * 60000,
  );
  await db.accountLink.create({
    data: { digest, userId: user.id, purpose, expiresAt },
  });
  await sendTransactionalEmail(config, {
    to: user.email,
    subject:
      purpose === "reset"
        ? "Reset your Vesper password"
        : "Verify your Vesper email",
    text:
      "Open this link to finish the request.\n\n" +
      config.origin +
      route +
      "?mode=" +
      purpose +
      "#" +
      token +
      "\n\nYou can ignore this message if you did not make the request.",
    idempotencyKey: "account-" + digest,
  });
}

export async function requestPasswordReset(form: FormData) {
  const email = emailSchema.safeParse(form.get("email")).data;
  const key = process.env.AUTH_SECRET;
  if (!db || !emailDeliveryConfig() || !key)
    redirect(route + "?status=unavailable");
  if (
    email &&
    (await rateLimit("account-reset", "all", 50)) &&
    (await rateLimit(
      "account-reset",
      createHmac("sha256", key).update(email).digest("hex"),
      3,
    ))
  ) {
    const accounts = db.user;
    after(async () => {
      try {
        const user = await accounts.findUnique({
          where: { email },
          select: { id: true, email: true },
        });
        if (user) await emailAccountLink(user, "reset");
      } catch {
        console.warn("account_reset_delivery_failed");
      }
    });
  }
  redirect(route + "?status=requested");
}

export async function requestEmailVerification() {
  const user = await currentUser();
  if (!user) redirect("/account");
  if (!emailDeliveryConfig()) redirect(route + "?status=unavailable");
  if (
    !user.emailVerifiedAt &&
    (await rateLimit("account-verify", user.id, 3))
  ) {
    after(async () => {
      try {
        await emailAccountLink(user, "verify");
      } catch {
        console.warn("account_verification_delivery_failed");
      }
    });
  }
  redirect(route + "?status=requested");
}

export async function useAccountLink(form: FormData) {
  const input = z
    .object({
      token: validToken,
      purpose: z.enum(["reset", "verify"]),
      password: z.string().min(12).max(128).optional(),
      confirmPassword: z.string().max(128).optional(),
    })
    .refine(
      ({ purpose, password, confirmPassword }) =>
        purpose === "verify" || (!!password && password === confirmPassword),
    )
    .safeParse(Object.fromEntries(form));
  if (!db || !input.success) redirect(route + "?status=invalid");
  const { token, purpose, password } = input.data;
  const digest = digestOf(token);
  const link = await db.accountLink.findUnique({ where: { digest } });
  if (!link || link.purpose !== purpose || link.expiresAt <= new Date())
    redirect(route + "?status=invalid");
  const passwordHash =
    purpose === "reset" && password ? await hashPasswordAsync(password) : null;
  const accepted = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${link.userId} FOR UPDATE`;
    const now = new Date();
    const used = await tx.accountLink.deleteMany({
      where: { digest, expiresAt: { gt: now } },
    });
    if (!used.count) return false;
    if (passwordHash) {
      await tx.user.update({
        where: { id: link.userId },
        data: {
          passwordHash,
          sessionVersion: { increment: 1 },
        },
      });
      await tx.accountLink.deleteMany({
        where: { userId: link.userId, purpose: "reset" },
      });
    }
    await tx.user.updateMany({
      where: { id: link.userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: now },
    });
    return true;
  });
  redirect(
    route +
      "?status=" +
      (accepted ? (purpose === "reset" ? "reset" : "verified") : "invalid"),
  );
}

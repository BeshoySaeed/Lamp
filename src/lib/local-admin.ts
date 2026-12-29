import { headers } from "next/headers";
import { db } from "./db";

export const setupId = "first-administrator";

export async function localSetupDatabase() {
  if (
    !db ||
    !process.env.AUTH_SECRET ||
    process.env.VESPER_LOCAL_ADMIN_SETUP !== "1" ||
    !process.env.APP_URL
  )
    return null;
  const url = new URL(process.env.APP_URL);
  if (
    url.protocol !== "http:" ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
  )
    return null;
  const request = await headers();
  if (
    request.get("host") !== url.host ||
    (request.get("x-forwarded-host") &&
      request.get("x-forwarded-host") !== url.host)
  )
    return null;
  const [completed, administrator] = await Promise.all([
    db.adminBootstrap.findUnique({ where: { id: setupId } }),
    db.user.findFirst({ where: { role: "ADMIN" }, select: { id: true } }),
  ]);
  return completed || administrator ? null : db;
}

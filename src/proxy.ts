import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

const serviceRoutes = new Set([
  "/api/health",
  "/api/health/ready",
  "/api/paymob/webhook",
  "/api/paymob/return",
]);
const stageHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export function proxy(request: NextRequest) {
  const password = process.env.STAGING_ACCESS_PASSWORD;
  if (!password) return NextResponse.next();
  if (password.length < 20 || !process.env.APP_URL?.startsWith("https://")) {
    return new NextResponse("Staging access is unavailable.", {
      status: 503,
      headers: stageHeaders,
    });
  }
  if (serviceRoutes.has(request.nextUrl.pathname))
    return NextResponse.next({ headers: stageHeaders });

  const received =
    /^Basic ([A-Za-z0-9+/=]+)$/i.exec(
      request.headers.get("authorization") ?? "",
    )?.[1] ?? "";
  const expected = Buffer.from("vesper:" + password).toString("base64");
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(digest(received), digest(expected))) {
    return new NextResponse("Vesper staging requires access credentials.", {
      status: 401,
      headers: {
        ...stageHeaders,
        "WWW-Authenticate": 'Basic realm="Vesper staging", charset="UTF-8"',
      },
    });
  }
  const headers = new Headers(request.headers);
  headers.delete("authorization");
  return NextResponse.next({ request: { headers }, headers: stageHeaders });
}

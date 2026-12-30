import { analyticsEventSchema } from "@/lib/analytics-events";
import { recordCatalogActivity } from "@/lib/catalog-analytics";
import { db } from "@/lib/db";
import { product } from "@/lib/store";

const maximumBytes = 1024;

async function readEvent(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > maximumBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) return JSON.parse(body + decoder.decode());
      size += next.value.byteLength;
      if (size > maximumBytes) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(next.value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && origin !== new URL(process.env.APP_URL ?? request.url).origin)
  ) {
    return new Response(null, { status: 403 });
  }
  if (
    !db ||
    process.env.CATALOG_ANALYTICS === "off" ||
    request.headers.get("sec-gpc") === "1" ||
    request.headers.get("dnt") === "1"
  )
    return new Response(null, { status: 204 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 415 });
  }
  const input = analyticsEventSchema.safeParse(await readEvent(request));
  if (!input.success) return new Response(null, { status: 400 });
  if ("slug" in input.data && !(await product(input.data.slug))) {
    return new Response(null, { status: 400 });
  }
  await recordCatalogActivity(input.data);
  return new Response(null, { status: 204 });
}

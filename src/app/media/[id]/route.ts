import { z } from "zod";
import { db } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const parsed = z.uuid().safeParse((await params).id);
  if (!db || !parsed.success) return new Response(null, { status: 404 });
  const photo = await db.mediaAsset.findUnique({
    where: { id: parsed.data },
    select: { data: true },
  });
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(photo.data.byteLength),
      "Cache-Control": "public, max-age=3600",
    },
  });
}

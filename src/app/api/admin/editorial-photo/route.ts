import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { editorialKeySchema } from "@/lib/editorial-schema";
import { PhotoInputError, preparePhoto, readPhotoForm } from "@/lib/media";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!db || (await currentUser())?.role !== "ADMIN")
    return new Response(null, { status: 403 });
  const origin = new URL(process.env.APP_URL ?? request.url).origin;
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 403 });

  let anchor = "home";
  function back(status: string) {
    return NextResponse.redirect(
      new URL(
        "/admin/content?status=" + status + "&section=" + anchor + "#" + anchor,
        origin,
      ),
      303,
    );
  }
  try {
    const form = await readPhotoForm(request);
    const key = editorialKeySchema.safeParse(form.get("key")).data;
    if (!key) return back("invalid-photo");
    anchor = key;
    const file = form.get("file");
    const reset = form.get("operation") === "reset";
    if (!reset && (!(file instanceof File) || !file.size))
      return back("invalid-photo");
    const prepared =
      !reset && file instanceof File ? await preparePhoto(file) : null;
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`INSERT INTO "EditorialContent" ("key", "value") VALUES (${key}, '{}'::jsonb) ON CONFLICT ("key") DO NOTHING`;
      const [row] = await tx.$queryRaw<
        { mediaId: string | null }[]
      >`SELECT "mediaId" FROM "EditorialContent" WHERE "key" = ${key} FOR UPDATE`;
      const media =
        prepared &&
        (await tx.mediaAsset.create({ data: prepared, select: { id: true } }));
      await tx.editorialContent.update({
        where: { key },
        data: { mediaId: media?.id ?? null },
      });
      if (row.mediaId)
        await tx.mediaAsset.delete({ where: { id: row.mediaId } });
    });
    revalidatePath("/", "layout");
    return back(reset ? "photo-reset" : "photo-saved");
  } catch (error) {
    if (error instanceof PhotoInputError) return back("invalid-photo");
    console.error("Editorial photo update failed", error);
    return back("photo-error");
  }
}

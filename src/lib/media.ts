import sharp from "sharp";
import { maximumPhotoBytes } from "./media-types";

export class PhotoInputError extends Error {}

function isPhotoBuffer(data: Buffer) {
  if (data.length < 16) return false;
  const png = data
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = data[0] === 255 && data[1] === 216 && data[2] === 255;
  const webp =
    data.toString("ascii", 0, 4) === "RIFF" &&
    data.toString("ascii", 8, 12) === "WEBP";
  const avif =
    data.toString("ascii", 4, 8) === "ftyp" &&
    data.toString("ascii", 8, Math.min(data.length, 40)).includes("avif");
  return png || jpeg || webp || avif;
}

export async function preparePhoto(file: File) {
  if (file.size > maximumPhotoBytes)
    throw new PhotoInputError("Choose photos of 12 MB or less.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const invalid = "Choose a readable JPEG, PNG, WebP or AVIF photo.";
  if (!isPhotoBuffer(bytes)) throw new PhotoInputError(invalid);

  try {
    const image = sharp(bytes, {
      failOn: "error",
      limitInputPixels: 50_000_000,
    });
    const metadata = await image.metadata();
    if ((metadata.pages ?? 1) > 1)
      throw new PhotoInputError("Choose a still photo.");
    const { data, info } = await image
      .autoOrient()
      .resize({
        width: 1800,
        height: 1800,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 87 })
      .toBuffer({ resolveWithObject: true });
    return {
      data: new Uint8Array(data),
      width: info.width,
      height: info.height,
    };
  } catch (error) {
    if (error instanceof PhotoInputError) throw error;
    throw new PhotoInputError(invalid);
  }
}

export async function readPhotoForm(request: Request) {
  const maximum = maximumPhotoBytes + 64 * 1024;
  if (Number(request.headers.get("content-length")) > maximum) {
    throw new PhotoInputError("Choose photos of 12 MB or less.");
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  if (!reader) throw new PhotoInputError("Select a photo to upload.");
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > maximum) {
        await reader.cancel();
        throw new PhotoInputError("Choose photos of 12 MB or less.");
      }
      chunks.push(next.value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return await new Response(body, {
      headers: { "Content-Type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    throw new PhotoInputError(
      "The upload could not be read. Select the photo again.",
    );
  }
}

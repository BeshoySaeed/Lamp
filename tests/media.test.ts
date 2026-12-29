import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { preparePhoto, readPhotoForm } from "../src/lib/media";
import { maximumPhotoBytes } from "../src/lib/media-types";

test("photo processing resizes large images and preserves transparency", async () => {
  const png = await sharp({
    create: {
      width: 2100,
      height: 300,
      channels: 4,
      background: { r: 150, g: 80, b: 30, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();
  const photo = await preparePhoto(
    new File([new Uint8Array(png)], "part.png", { type: "image/png" }),
  );
  assert.equal(photo.width, 1800);
  const output = await sharp(photo.data).metadata();
  assert.equal(output.format, "webp");
  assert.equal(output.hasAlpha, true);
});
test("photo processing rejects a fake raster upload", async () => {
  await assert.rejects(
    preparePhoto(
      new File(["<svg>invalid</svg>"], "wrong.png", { type: "image/png" }),
    ),
    /readable JPEG/,
  );
});
test("upload request size is checked before buffering the body", async () => {
  const request = new Request("http://localhost/api/admin/photos", {
    method: "POST",
    body: "oversized",
    headers: { "Content-Length": String(maximumPhotoBytes + 65 * 1024) },
  });
  await assert.rejects(readPhotoForm(request), /12 MB/);
});

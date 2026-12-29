import { expect, test } from "@playwright/test";

test("catalog uploads reject guests", async ({ request, baseURL }) => {
  const result = await request.post("/api/admin/photos", {
    headers: { Origin: new URL(baseURL!).origin },
    multipart: {
      kind: "lamp",
      ownerId: "forma",
      file: {
        name: "test.webp",
        mimeType: "image/webp",
        buffer: Buffer.from("not an image"),
      },
    },
  });
  expect(result.status()).toBe(403);
});

test("admin can upload lamp and part galleries and manage their primary photos", async ({
  page,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(!email || !password, "Requires a disposable administrator.");
  await page.goto("/account");
  const signIn = page
    .locator("form")
    .filter({
      has: page.getByRole("heading", { name: "Sign in", exact: true }),
    });
  await signIn.getByLabel("Email").fill(email!);
  await signIn.getByLabel("Password").fill(password!);
  await signIn.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Admin dashboard" }).click();

  const blocked = await page.request.post("/api/admin/photos", {
    headers: { Origin: "https://example.test" },
  });
  expect(blocked.status()).toBe(403);
  await page.goto("/admin/products?edit=forma#photos");
  await page
    .getByLabel("Choose photos")
    .setInputFiles(["public/images/room.webp", "public/images/detail.webp"]);
  await page.getByRole("button", { name: "Upload photos" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "2 photos uploaded." }),
  ).toBeVisible();

  const gallery = page.getByRole("list", { name: "Uploaded photos" });
  await expect(gallery.getByRole("listitem")).toHaveCount(3);
  const uploaded = gallery
    .getByRole("listitem")
    .filter({ has: page.getByRole("img", { name: "Forma photo 2" }) });
  await uploaded.getByRole("button", { name: "Set as primary" }).click();
  await expect(
    gallery
      .getByRole("listitem")
      .first()
      .getByRole("img", { name: "Forma photo 2" }),
  ).toBeVisible();
  const originalURL = new URL(
    (await gallery
      .getByRole("listitem")
      .first()
      .getByRole("img")
      .getAttribute("src")) ?? "",
    page.url(),
  );
  const mediaPath = originalURL.searchParams.get("url") ?? originalURL.pathname;
  const image = await page.request.get(mediaPath);
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toBe("image/webp");

  await gallery
    .getByRole("listitem")
    .first()
    .getByLabel("Photo 1 description")
    .fill("Forma beside a walnut table");
  await gallery
    .getByRole("listitem")
    .first()
    .getByRole("button", { name: "Save description" })
    .click();
  await expect(
    gallery.getByRole("img", { name: "Forma beside a walnut table" }),
  ).toBeVisible();
  await page.goto("/shop/forma");
  const cover = page.getByRole("img", { name: "Forma beside a walnut table" });
  await expect(cover).toBeVisible();
  await expect
    .poll(() =>
      cover.evaluate((node) => (node as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);

  await page.goto("/admin/products?edit=forma#photos");
  page.once("dialog", (dialog) => dialog.accept());
  await gallery
    .getByRole("listitem")
    .first()
    .getByRole("button", { name: "Remove photo" })
    .click();
  await expect(gallery.getByRole("listitem")).toHaveCount(2);
  expect((await page.request.get(mediaPath)).status()).toBe(404);

  await page.goto("/admin/parts?edit=dome#photos");
  await page.getByLabel("Choose photos").setInputFiles({
    name: "misleading.png",
    mimeType: "image/png",
    buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
  });
  await page.getByRole("button", { name: "Upload photos" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "readable JPEG" }),
  ).toBeVisible();
  await page
    .getByLabel("Choose photos")
    .setInputFiles("public/images/forma.webp");
  await page.getByRole("button", { name: "Upload photos" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "1 photo uploaded." }),
  ).toBeVisible();
  await expect(
    gallery.getByRole("img", { name: "Linen dome photo 1" }),
  ).toBeVisible();
  await page.goto("/studio?lamp=forma");
  const option = page.getByRole("button", { name: "Linen dome", exact: true });
  await expect(option.locator("img")).toBeVisible();
  await expect
    .poll(() =>
      option
        .locator("img")
        .evaluate((node) => (node as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
});

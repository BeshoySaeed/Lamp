import { expect, test } from "@playwright/test";

test("admin edits homepage and rooms and publishes or withdraws a Journal guide", async ({
  page,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(
    process.env.TEST_EDITORIAL_CONTENT !== "1" || !email || !password,
    "Requires a disposable database because the test changes public content.",
  );
  const unauthorized = await page.request.post("/api/admin/editorial-photo", {
    multipart: { key: "reading" },
  });
  expect(unauthorized.status()).toBe(403);
  await page.goto("/account");
  const login = page.locator("form").filter({
    has: page.getByRole("heading", { name: "Sign in", exact: true }),
  });
  await login.getByLabel("Email").fill(email!);
  await login.getByLabel("Password").fill(password!);
  await login.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Admin dashboard" }).click();
  await page
    .getByRole("navigation", { name: "Admin navigation" })
    .getByRole("link", { name: "Storefront content" })
    .click();

  const home = page.locator("#home");
  await home
    .getByLabel("Hero heading", { exact: true })
    .fill("Light for quiet evenings");
  await home.getByLabel("Collection heading").fill("The evening collection");
  await home
    .getByLabel("Hero image description")
    .fill("QA homepage lamp photograph");
  await home.getByRole("button", { name: "Save homepage" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Content saved." }),
  ).toBeVisible();
  await home
    .getByLabel("Homepage hero photo")
    .setInputFiles("public/images/detail.webp");
  await home.getByRole("button", { name: "Upload photo" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Photo updated." }),
  ).toBeVisible();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Light for quiet evenings/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "The evening collection" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "QA homepage lamp photograph" }),
  ).toHaveAttribute("src", /media/);

  await page.goto("/admin/content#rooms");
  const room = page.locator("#reading");
  await room.locator("summary").click();
  await room.getByLabel("Room label").fill("Reading nook");
  await room.getByLabel("Scene heading").fill("A brighter reading nook");
  await room
    .getByLabel("Room image description")
    .fill("QA reading room background");
  await room.getByRole("button", { name: "Save room" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Content saved." }),
  ).toBeVisible();
  await room
    .getByLabel("Reading nook photo")
    .setInputFiles("public/images/room-hallway.webp");
  await room.getByRole("button", { name: "Upload photo" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Photo updated." }),
  ).toBeVisible();
  await page.goto("/inspiration#reading");
  await expect(
    page.getByRole("heading", { name: "A brighter reading nook" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "QA reading room background" }),
  ).toHaveAttribute("src", /media/);
  await page.goto("/room-preview?sample=reading&lamp=forma");
  await expect(
    page.getByRole("img", { name: "QA reading room background" }),
  ).toBeVisible();

  const slug = "qa-evening-reading-" + Date.now();
  const title = "Preparing a quiet reading space";
  await page.goto("/admin/content#guides");
  const newGuide = page.locator("#new-guide");
  await newGuide.locator("summary").click();
  await newGuide.getByLabel("Guide title").fill(title);
  await newGuide.getByLabel("URL slug").fill(slug);
  await newGuide
    .getByLabel("Guide summary")
    .fill("Choose where to put the reading lamp.");
  await newGuide.getByLabel("Step 1 heading").fill("Start with a chair");
  await newGuide
    .getByLabel("Step 1 text")
    .fill("Sit in the chair and see where the light should reach.");
  await newGuide.getByRole("button", { name: "Add a step" }).click();
  await newGuide.getByLabel("Step 2 heading").fill("Check from your seat");
  await newGuide
    .getByLabel("Step 2 text")
    .fill("Adjust the position to keep the bulb out of view.");
  await newGuide.getByRole("button", { name: "Save guide" }).click();
  const savedGuide = page.locator("#guide-" + slug);
  await expect(savedGuide.locator("summary")).toContainText("Draft");
  expect((await page.request.get("/journal/" + slug)).status()).toBe(404);
  expect(
    await (await page.request.get("/api/search?q=quiet+reading")).json(),
  ).not.toContainEqual(expect.objectContaining({ href: "/journal/" + slug }));

  await savedGuide.getByLabel("Publish guide").check();
  await savedGuide.getByRole("button", { name: "Save guide" }).click();
  await expect(savedGuide.locator("summary")).toContainText("Published");
  await page.goto("/collections/room/reading");
  await page.getByRole("link", { name: title }).click();
  await expect(
    page.getByRole("heading", { name: title, level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Check from your seat" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "View Forma" })).toBeVisible();
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain(
    "/journal/" + slug + "</loc>",
  );
  expect(
    await (await page.request.get("/api/search?q=quiet+reading")).json(),
  ).toContainEqual(expect.objectContaining({ href: "/journal/" + slug }));

  await page.goto("/admin/content?section=guide-" + slug + "#guide-" + slug);
  await savedGuide.getByLabel("Publish guide").uncheck();
  await savedGuide.getByRole("button", { name: "Save guide" }).click();
  await expect(savedGuide.locator("summary")).toContainText("Draft");
  expect((await page.request.get("/journal/" + slug)).status()).toBe(404);
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain(
    "/journal/" + slug + "</loc>",
  );
  expect(
    await (await page.request.get("/api/search?q=quiet+reading")).json(),
  ).not.toContainEqual(expect.objectContaining({ href: "/journal/" + slug }));
});

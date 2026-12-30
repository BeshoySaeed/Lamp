import { expect, test, type Page } from "@playwright/test";

function eventFrom(page: Page, name: string) {
  return page.waitForResponse((response) => {
    const request = response.request();
    return (
      request.url().endsWith("/api/analytics") &&
      request.method() === "POST" &&
      request.postDataJSON()?.event === name
    );
  });
}

test("records browsing and tool activity with a protected aggregate report", async ({
  page,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(
    !email || !password,
    "Requires a disposable PostgreSQL administrator.",
  );

  await page.goto("/admin/analytics");
  await expect(page).toHaveURL(/\/account/);

  const search = eventFrom(page, "catalog_view");
  await page.goto("/shop?q=saffron%20tulip");
  expect((await search).request().postDataJSON()).toMatchObject({
    source: "shop",
    search: { result: "empty", reason: "no_match", term: "saffron tulip" },
  });
  const privateSearch = eventFrom(page, "catalog_view");
  await page.goto("/shop?q=someone%40example.test");
  expect((await privateSearch).request().postDataJSON()?.search.term).toBe("");
  const filteredSearch = eventFrom(page, "catalog_view");
  await page.goto("/shop?category=floor&q=Forma");
  expect((await filteredSearch).request().postDataJSON()?.search.reason).toBe(
    "filters",
  );

  const view = eventFrom(page, "product_view");
  await page.goto("/shop/forma");
  expect((await view).status()).toBe(204);

  const studio = eventFrom(page, "tool_view");
  await page.goto("/studio?lamp=forma");
  expect((await studio).request().postDataJSON()).toEqual({
    event: "tool_view",
    source: "studio",
  });
  const choice = eventFrom(page, "build_changed");
  await page.getByRole("button", { name: "Opal globe", exact: true }).click();
  expect((await choice).status()).toBe(204);

  const room = eventFrom(page, "tool_view");
  await page
    .getByRole("link", { name: "Preview this build in your room" })
    .click();
  expect((await room).request().postDataJSON()?.source).toBe("room_preview");
  const photo = eventFrom(page, "room_photo_ready");
  await page
    .getByLabel("Upload a room photo")
    .setInputFiles("public/images/room.webp");
  expect((await photo).request().postDataJSON()).toEqual({
    event: "room_photo_ready",
  });
  const suggestions = eventFrom(page, "room_suggestions");
  await page.getByRole("button", { name: "Suggest lamps" }).click();
  expect((await suggestions).status()).toBe(204);

  const add = eventFrom(page, "added_to_bag");
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  expect((await add).request().postDataJSON()).toEqual({
    event: "added_to_bag",
    source: "room_preview",
    slug: "forma",
  });
  expect((await add).status()).toBe(204);

  const optOut = await page.request.post("/api/analytics", {
    headers: { "Sec-GPC": "1" },
    data: {
      event: "catalog_view",
      source: "shop",
      search: { result: "empty", reason: "no_match", term: "privacy opt out" },
    },
  });
  expect(optOut.status()).toBe(204);
  const unexpected = await page.request.post("/api/analytics", {
    data: { event: "room_photo_ready", photo: "anything" },
  });
  expect(unexpected.status()).toBe(400);

  await page.goto("/account");
  const login = page
    .locator("form")
    .filter({
      has: page.getByRole("heading", { name: "Sign in", exact: true }),
    });
  await login.getByLabel("Email").fill(email!);
  await login.getByLabel("Password").fill(password!);
  await login.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Admin dashboard" }).click();
  await page.getByRole("link", { name: "Analytics", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Catalog analytics" }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /saffron tulip.*No matching lamp/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /forma.*Outside current filters/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /Search term withheld/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /privacy opt out|someone@example/ }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "Activity by lamp" })
      .getByRole("row", { name: /Forma/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Last 7 days" }).click();
  await expect(page.getByRole("link", { name: "Last 7 days" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

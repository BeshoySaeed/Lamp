import { expect, test } from "@playwright/test";

test("carries the selected parts, room placement and quoted price across both tools and into the bag", async ({
  page,
}) => {
  await page.goto("/studio?lamp=forma");
  for (const name of ["Opal globe", "Curved stem", "Aged bronze"]) {
    await page.getByRole("button", { name, exact: true }).click();
  }
  await expect(page.locator(".studio-total")).toContainText("EGP 390");
  await page
    .getByRole("link", { name: "Preview this build in your room" })
    .click();
  await expect(page).toHaveURL(
    /room-preview\?lamp=forma&shade=orbit&stem=arc&finish=bronze$/,
  );
  for (const name of ["Opal globe", "Curved stem", "Aged bronze"]) {
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.locator(".studio-total")).toContainText("EGP 390");
  await page
    .getByLabel("Upload a room photo")
    .setInputFiles("public/images/room.webp");
  const photo = page.getByRole("img", { name: "Your room photo" });
  await expect(photo).toHaveAttribute("src", /^blob:/);
  await page.getByRole("slider", { name: "Horizontal" }).press("ArrowLeft");
  await page.getByRole("button", { name: "Suggest lamps" }).click();
  await expect(
    page.getByRole("button", { name: "Forma · EGP 280" }),
  ).toBeVisible();
  await expect(page.locator(".studio-total")).toContainText("EGP 390");

  await page.getByRole("link", { name: "Edit this build in Studio" }).click();
  await page.getByRole("button", { name: "Soft ivory", exact: true }).click();
  await expect(page.locator(".studio-total")).toContainText("EGP 365");
  await page
    .getByRole("link", { name: "Preview this build in your room" })
    .click();
  await expect(photo).toHaveAttribute("src", /^blob:/);
  await expect(page.getByRole("slider", { name: "Horizontal" })).toHaveValue(
    "65",
  );
  await expect(page.locator(".studio-build-parts")).toHaveText(
    "Opal globe / Curved stem / Soft ivory",
  );
  const request = page.waitForRequest(
    (request) =>
      request.url().endsWith("/api/cart") && request.method() === "POST",
  );
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  expect((await request).postDataJSON()).toEqual({
    operation: "add",
    expectedUnit: 36500,
    line: {
      slug: "forma",
      config: { shade: "orbit", stem: "arc", finish: "ivory" },
      quantity: 1,
    },
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Added to shopping bag" }),
  ).toBeAttached();
  await page.reload();
  await expect(page.locator(".studio-total")).toContainText("EGP 365");
  await expect(photo).toHaveCount(0);
  await page.goto("/cart");
  await expect(
    page.getByText("Opal globe / Curved stem / Soft ivory"),
  ).toBeVisible();
  await expect(page.locator(".subtotal")).toContainText("EGP 365");
});

test("requires a new selection for incomplete links and rejects a stale price without adding a line", async ({
  page,
}) => {
  await page.goto("/room-preview?lamp=forma&shade=orbit");
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "This build link is incomplete" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to bag" })).toHaveCount(0);
  await page.getByRole("button", { name: "Use standard build" }).click();
  await expect(page.locator(".studio-total")).toContainText("EGP 280");

  const response = await page.request.post("/api/cart", {
    data: {
      operation: "add",
      expectedUnit: 27900,
      line: {
        slug: "forma",
        config: { shade: "dome", stem: "short", finish: "umber" },
        quantity: 1,
      },
    },
  });
  expect(response.status()).toBe(409);
  expect(await response.json()).toEqual({
    error: expect.stringContaining("The price changed"),
  });
  await page.goto("/cart");
  await expect(page.getByText("Your bag is empty.")).toBeVisible();
});

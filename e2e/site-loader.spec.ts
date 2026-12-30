import { expect, test } from "@playwright/test";

const loader = '[data-vesper-loader="global"]';

test("loading bar shows during navigation and hides when the route arrives", async ({
  page,
}) => {
  const held = Promise.withResolvers<void>();
  await page.route(
    (url) => url.pathname === "/account",
    async (route) => {
      const headers = route.request().headers();
      if (
        !headers["next-router-prefetch"] &&
        !headers["next-router-segment-prefetch"]
      )
        await held.promise;
      await route.continue();
    },
  );
  try {
    await page.goto("/");
    await expect(page.locator(loader)).toBeHidden();
    await page.locator(loader).evaluate((bar) => {
      bar.addEventListener("transitionrun", (event) => {
        if (
          (event as TransitionEvent).propertyName === "opacity" &&
          bar.hasAttribute("data-active")
        ) {
          bar.setAttribute("data-fade-in", "yes");
        }
      });
    });
    await page
      .getByRole("link", { name: "Customer account" })
      .click({ noWaitAfter: true });
    await expect(page.locator(loader)).toBeVisible();
    await expect(page.locator(loader)).toHaveAttribute("data-fade-in", "yes");
    if (process.env.LOADER_QA_SCREENSHOT) {
      await page.screenshot({
        path: "../../work/vesper-loader-preview.png",
        animations: "disabled",
      });
    }
    await page.locator(loader).evaluate((bar) => {
      bar.addEventListener("transitionrun", (event) => {
        if ((event as TransitionEvent).propertyName === "opacity") {
          const { display } = getComputedStyle(bar);
          bar.setAttribute("data-fade-display", display);
        }
      });
    });
    held.resolve();
    await expect(page.locator(loader)).toHaveAttribute(
      "data-fade-display",
      "block",
    );
    await expect(
      page.getByRole("heading", { name: "Your account" }),
    ).toBeVisible();
    await expect(page.locator(loader)).toBeHidden();
  } finally {
    held.resolve();
  }
});

test("loading bar stays above the bag dialog while overlapping API requests finish", async ({
  page,
}) => {
  const get = Promise.withResolvers<void>();
  const post = Promise.withResolvers<void>();
  const postStarted = Promise.withResolvers<void>();
  await page.route("**/api/cart", async (route) => {
    if (route.request().method() === "POST") {
      postStarted.resolve();
      await post.promise;
      await route.abort("failed");
    } else {
      await get.promise;
      await route.fulfill({ json: { items: [], total: 0 } });
    }
  });
  try {
    await page.goto("/");
    await page.getByRole("button", { name: "Open shopping bag" }).click();
    await expect(page.locator(loader)).toBeVisible();
    await expect(
      page.getByRole("dialog", { name: "Shopping bag" }),
    ).toBeVisible();
    expect(
      await page.locator(loader).evaluate((el) => el.matches(":popover-open")),
    ).toBe(true);
    expect((await page.locator(loader).boundingBox())?.height).toBe(3);
    const sweep = page.locator(".vesper-activity-bar > span");
    await expect(sweep).toHaveCSS("animation-timing-function", "linear");
    await expect(sweep).toHaveCSS("filter", /drop-shadow/);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(sweep).toHaveCSS("animation-name", "none");
    await expect(page.locator(loader)).toHaveCSS("transition-property", "none");

    await page.evaluate(() => {
      void fetch("/api/cart", { method: "POST" }).catch(() => undefined);
    });
    await postStarted.promise;
    get.resolve();
    await expect(page.getByText("Your bag is empty.")).toBeVisible();
    await expect(page.locator(loader)).toBeVisible();
    post.resolve();
    await expect(page.locator(loader)).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Close dialog" }),
    ).toBeEnabled();
  } finally {
    get.resolve();
    post.resolve();
  }
});

test("loading bar tracks a form submission handled by a server action", async ({
  page,
}) => {
  const post = Promise.withResolvers<void>();
  await page.route(
    (url) => url.pathname === "/contact",
    async (route) => {
      if (route.request().method() === "POST") await post.promise;
      await route.continue();
    },
  );
  try {
    await page.goto("/contact");
    await page.getByLabel("Topic").selectOption("Replacement parts");
    await page
      .getByLabel("Email address")
      .fill("loader-" + Date.now() + "@example.test");
    await page
      .getByLabel("Your message")
      .fill("Testing the site activity indicator.");
    await page
      .getByRole("button", { name: /send message/i })
      .click({ noWaitAfter: true });
    await expect(page.locator(loader)).toBeVisible();
    post.resolve();
    await expect(
      page.getByRole("status").getByText("Message sent"),
    ).toBeVisible();
    await expect(page.locator(loader)).toBeHidden();
  } finally {
    post.resolve();
  }
});

test("loading bar appears during a native product filter navigation", async ({
  page,
}) => {
  const response = Promise.withResolvers<void>();
  let shown = false;
  await page.exposeFunction("reportVesperNavigationLoader", () => {
    shown = true;
  });
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (
        document.querySelector(
          '[data-vesper-loader="global"][data-active="true"]',
        )
      ) {
        void (
          window as typeof window & {
            reportVesperNavigationLoader: () => Promise<void>;
          }
        ).reportVesperNavigationLoader();
      }
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-active"],
    });
  });
  await page.route(
    (url) =>
      url.pathname === "/shop" && url.searchParams.get("category") === "table",
    async (route) => {
      if (route.request().isNavigationRequest()) await response.promise;
      await route.continue();
    },
  );
  try {
    await page.goto("/shop");
    await page.getByText("Filter and sort", { exact: true }).click();
    await page.getByLabel("Category").selectOption("table");
    await page
      .getByRole("button", { name: "Apply filters" })
      .click({ noWaitAfter: true });
    await expect.poll(() => shown).toBe(true);
    response.resolve();
    await expect(page.getByText("1 lamp", { exact: true })).toBeVisible();
    await expect(page.locator(loader)).toBeHidden();
  } finally {
    response.resolve();
  }
});

import { defineConfig } from "@playwright/test";
const url = process.env.TEST_URL ?? "http://127.0.0.1:3127";
const stagingPassword = process.env.TEST_STAGING_PASSWORD;
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: url,
    httpCredentials: stagingPassword && new URL(url).protocol === "https:"
      ? { username: "vesper", password: stagingPassword, origin: new URL(url).origin }
      : undefined,
    headless: true,
    ignoreHTTPSErrors:
      process.env.TEST_HTTPS_FIXTURE === "1" &&
      new URL(url).hostname === "127.0.0.1",
    trace: "retain-on-failure",
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : undefined,
  },
  webServer: process.env.TEST_URL
    ? undefined
    : {
        command: "npm run start -- -p 3127",
        url,
        reuseExistingServer: true,
        timeout: 75000,
        env: { VESPER_DATA_DIR: ".data/playwright" },
      },
});

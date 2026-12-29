import { defineConfig } from "@playwright/test";
const url = process.env.TEST_URL ?? "http://127.0.0.1:3127";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: url,
    headless: true,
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

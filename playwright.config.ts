import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  // The dev server compiles each page on its first visit.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: process.env.APP_ORIGIN ?? "http://localhost:3000",
    ...devices["Pixel 7"],
    locale: "id-ID",
    launchOptions: { executablePath: process.env.CHROME_PATH },
  },
  projects: [
    { name: "sign in", testMatch: "*.setup.ts" },
    { name: "tests", testMatch: "*.spec.ts", dependencies: ["sign in"] },
  ],
  webServer: {
    command: "pnpm run dev",
    url: "http://localhost:3000/login",
    reuseExistingServer: true,
  },
});

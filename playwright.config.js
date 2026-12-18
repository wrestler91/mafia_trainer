import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: "http://127.0.0.1:8000" },
  webServer: {
    command: "npm run build:drafts && npm run serve",
    url: "http://127.0.0.1:8000/data/index.json",
    reuseExistingServer: !process.env.CI,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});

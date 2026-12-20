import { test, expect } from "@playwright/test";

const SPOT_URL = "/trainer?spot=peaceful-critical-round-003";

test("spot screen renders, answers and records history", async ({ page }) => {
  const analysisRequests = [];
  page.on("request", (req) => { if (req.url().includes("/data/analysis/")) { analysisRequests.push(req.url()); } });
  await page.goto(SPOT_URL);

  await expect(page.locator(".pos")).toHaveCount(10);
  await expect(page.locator(".option")).toHaveCount(3);
  await expect(page.locator(".option__head").nth(0)).toContainText("Голосовать в 3");
  await expect(page.locator(".option__head").nth(1)).toContainText("Голосовать в 6");
  await expect(page.locator(".option__head").nth(2)).toContainText("Голосовать в 10");
  await expect(page.locator("#q-title")).toHaveText("В кого голосуете?");
  expect(analysisRequests).toHaveLength(0);

  await page.keyboard.press("B");
  await page.locator("#submit").click();
  await expect(page.locator("#analysis")).toHaveAttribute("open", "");
  await expect(page.locator("#verdict-grade")).toHaveText("Лучший");
  await expect(page.locator("#evals li")).toHaveCount(3);
  await expect(page.locator("#disclaimer")).toBeVisible();

  const history = await page.evaluate(() => localStorage.getItem("mafia-trainer:history"));
  expect(history).toContain("peaceful-critical-round-003");
});

test("unknown spot shows a load error", async ({ page }) => {
  await page.goto("/trainer?spot=unknown");
  await expect(page.locator("#load-error")).toBeVisible();
});

test("missing spot in a session offers a skip link", async ({ page }) => {
  await page.goto("/trainer?s=unknown,peaceful-critical-round-003&i=0");
  await expect(page.locator("#load-error")).toBeVisible();
  await expect(page.locator("#skip")).toBeVisible();
  await expect(page.locator("#skip")).toHaveAttribute("href", /i=1$/);
});

test("analysis server error keeps the dialog closed and re-enables submit", async ({ page }) => {
  await page.route("**/data/analysis/**", (route) => route.fulfill({ status: 500 }));
  await page.goto(SPOT_URL);
  await page.keyboard.press("B");
  await page.locator("#submit").click();
  await expect(page.locator("#load-error")).toBeVisible();
  await expect(page.locator("#analysis")).not.toHaveAttribute("open", "");
  await expect(page.locator("#submit")).toBeEnabled();
});

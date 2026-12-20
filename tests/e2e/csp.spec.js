import { test, expect } from "@playwright/test";

const PAGES = ["/", "/library", "/trainer?spot=peaceful-critical-round-003"];

for (const url of PAGES) {
  test(`no CSP violations or external requests on ${url}`, async ({ page }) => {
    const problems = [];
    page.on("console", (msg) => { if (msg.text().includes("Content Security Policy")) { problems.push(msg.text()); } });
    page.on("pageerror", (err) => problems.push(err.message));
    page.on("request", (req) => { if (!req.url().startsWith("http://127.0.0.1")) { problems.push(`external: ${req.url()}`); } });

    await page.goto(url);
    if (url.startsWith("/trainer")) {
      await page.keyboard.press("B");
      await page.locator("#submit").click();
      await expect(page.locator("#analysis")).toHaveAttribute("open", "");
    }
    await page.waitForLoadState("networkidle");
    expect(problems).toEqual([]);
  });
}

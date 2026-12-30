import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ROUTES = [
  "/",
  "/calculators",
  "/privacy",
  "/terms",
  "/design",
  "/app",
  "/app/workout",
  "/app/programs",
  "/app/analytics",
  "/app/muscles",
  "/app/nutrition",
  "/app/coaching",
  "/app/limitations",
  "/app/exercises",
  "/app/history",
  "/app/settings",
];

for (const route of ROUTES) {
  test(`smoke and WCAG 2.2 AA audit on ${route}`, async ({ page }) => {
    const consoleErrors: string[] = [];
    const failed5xx: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("response", (res) => {
      if (res.status() >= 500) {
        failed5xx.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto(route);
    await page.waitForLoadState("networkidle");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    const interactiveElements = page.locator("button:visible, a[class*='min-h-11']:visible");
    const count = await interactiveElements.count();
    for (let i = 0; i < count; i += 1) {
      const box = await interactiveElements.nth(i).boundingBox();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }

    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();

    const blockingViolations = axeResults.violations.filter(
      (violation) => violation.impact === "critical" || violation.impact === "serious",
    );
    expect(blockingViolations).toEqual([]);
    expect(failed5xx).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
}

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("Phase 4 SEO: OpenGraph PNG, robots.txt, sitemap.xml, noindex on /app/*, and compact mobile viewports", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  // 1. Validate static OpenGraph PNG endpoint
  const ogRes = await page.request.get("/opengraph-image");
  expect(ogRes.status()).toBe(200);
  expect(ogRes.headers()["content-type"]).toContain("image/png");
  const ogBytes = await ogRes.body();
  expect(ogBytes.byteLength).toBeGreaterThan(1000);

  // 2. Validate robots.txt & sitemap.xml
  const robotsRes = await page.request.get("/robots.txt");
  expect(robotsRes.status()).toBe(200);
  const robotsText = await robotsRes.text();
  expect(robotsText).toContain("Disallow: /app/");
  expect(robotsText).toContain("Allow: /calculators");
  expect(robotsText).toContain("Allow: /privacy");
  expect(robotsText).toContain("Allow: /terms");

  const sitemapRes = await page.request.get("/sitemap.xml");
  expect(sitemapRes.status()).toBe(200);
  const sitemapText = await sitemapRes.text();
  expect(sitemapText).toContain("/calculators");
  expect(sitemapText).toContain("/privacy");
  expect(sitemapText).toContain("/terms");

  // 3. Validate OG meta tag & zero horizontal overflow at 360x800 and 393x852 on /
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const ogMeta = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(ogMeta).toBeTruthy();

  const overflow360 = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow360).toBe(false);

  const axe360 = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(
    axe360.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    ),
  ).toEqual([]);

  await page.setViewportSize({ width: 393, height: 852 });
  const overflow393 = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow393).toBe(false);

  // 4. Verify noindex robots meta on private /app/* routes
  await page.goto("/app/workout");
  await page.waitForLoadState("networkidle");
  const robotsMeta = await page.locator('meta[name="robots"]').getAttribute("content");
  expect(robotsMeta).toContain("noindex");

  expect(consoleErrors).toEqual([]);
});

test("Phase 4 Gym Stress: rapid double-click lock (BUG-001), 75+ char accented exercise at 360x800, and mid-session reload", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  await page.goto("/app/workout");
  await page.getByTestId("start-template-starter-upper-strength").waitFor({
    state: "visible",
  });
  await page.getByTestId("start-template-starter-upper-strength").click();
  await page
    .getByTestId("exercise-card-barbell-bench-press-medium-grip")
    .waitFor({ state: "visible" });

  // 1. Rapid double-click on confirm set must persist exactly ONE set (BUG-001)
  await page
    .getByTestId("weight-input-barbell-bench-press-medium-grip")
    .fill("100");
  await page.getByTestId("reps-input-barbell-bench-press-medium-grip").fill("5");
  await page
    .getByTestId("effort-input-barbell-bench-press-medium-grip")
    .fill("2");

  const confirmBtn = page.getByTestId(
    "confirm-set-btn-barbell-bench-press-medium-grip",
  );
  await confirmBtn.evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });

  const benchSets = page
    .getByLabel("Series registradas de Barbell Bench Press - Medium Grip")
    .locator("li");
  await expect(benchSets).toHaveCount(1);

  // 2. Create 75+ char accented custom exercise and verify clean wrap at 360x800
  const longExerciseName =
    "Press inclinado unilateral con mancuerna y pausa isométrica profunda en banco";
  await page.getByTestId("open-exercise-picker-btn").click();
  await page
    .getByPlaceholder("Ej. Sentadilla Zercher")
    .fill(longExerciseName);
  await page.getByRole("dialog").getByRole("button", { name: "Crear" }).click();

  await expect(
    page.getByRole("heading", { name: longExerciseName }),
  ).toBeVisible();

  const customCard = page.locator("article").filter({ hasText: longExerciseName });
  await customCard.locator('[data-testid^="weight-input-"]').fill("24");
  await customCard.locator('[data-testid^="reps-input-"]').fill("10");
  await customCard.locator('[data-testid^="effort-input-"]').fill("2");
  await customCard.locator('[data-testid^="confirm-set-btn-"]').click();

  await expect(
    page.getByLabel(`Series registradas de ${longExerciseName}`).locator("li"),
  ).toHaveCount(1);

  await page.setViewportSize({ width: 360, height: 800 });
  const overflow360 = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow360).toBe(false);

  const axeStress = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(
    axeStress.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    ),
  ).toEqual([]);

  // 3. Reload mid-session and confirm both logged sets survive intact
  await page.reload({ waitUntil: "networkidle" });
  await expect(
    page.getByLabel("Series registradas de Barbell Bench Press - Medium Grip").locator("li"),
  ).toHaveCount(1);
  await expect(
    page.getByLabel(`Series registradas de ${longExerciseName}`).locator("li"),
  ).toHaveCount(1);

  expect(consoleErrors).toEqual([]);
});

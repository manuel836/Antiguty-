import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("Slice 4A & 5: public SSR SEO calculators (INV-05) and periodized program immutability (INV-02)", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  // 1. Public SSR SEO calculators (/calculators)
  await page.goto("/calculators");
  await page.waitForLoadState("networkidle");

  const jsonLdText = await page
    .locator('script[type="application/ld+json"]')
    .textContent();
  expect(jsonLdText).toContain("WebApplication");

  // 1RM valid input: 100 kg x 5 reps @ 2 RIR -> > 115 kg
  await page.getByTestId("calc-1rm-weight").fill("100");
  await page.getByTestId("calc-1rm-reps").fill("5");
  await page.getByTestId("calc-1rm-rir").fill("2");
  await expect(page.getByTestId("calc-1rm-result")).toContainText("kg");

  // INV-05 error state: reps = 15 (> 12 effective reps)
  await page.getByTestId("calc-1rm-reps").fill("15");
  await expect(page.getByTestId("calc-1rm-error")).toContainText("12");

  // Restore valid value for clean axe audit
  await page.getByTestId("calc-1rm-reps").fill("5");

  // Barbell plate loader: 100 kg target, 20 kg bar -> 40 kg per side (1 x 25 kg + 1 x 15 kg)
  await page.getByTestId("calc-plates-target").fill("100");
  await page.getByTestId("calc-plates-bar").fill("20");
  await expect(page.getByTestId("calc-plates-result")).toContainText("40 kg");
  await expect(page.getByTestId("calc-plates-result")).toContainText("1 × 25 kg");
  await expect(page.getByTestId("calc-plates-result")).toContainText("1 × 15 kg");

  const calcAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(
    calcAxe.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    ),
  ).toEqual([]);

  // 2. Periodized Program Builder (/app/programs) & INV-02 immutability
  await page.goto("/app/programs");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("seed-starter-program-btn").click();

  const programCards = page.locator('[data-testid^="program-card-"]');
  await expect(programCards).toHaveCount(1);

  const cloneBtn = page.locator('[data-testid^="clone-program-btn-"]').first();
  await cloneBtn.click();
  await expect(programCards).toHaveCount(2);

  // Start Day 1 of the first program
  const firstDayCard = programCards
    .first()
    .locator('[data-testid^="template-card-"]')
    .first();
  const firstDayTestId = await firstDayCard.getAttribute("data-testid");
  const dayTemplateId = firstDayTestId!.replace("template-card-", "");
  const originalDayTitle = await firstDayCard.locator("h4").textContent();

  await page.getByTestId(`start-program-day-btn-${dayTemplateId}`).click();
  await page.waitForURL("**/app/workout");
  await page
    .getByTestId("exercise-card-barbell-bench-press-medium-grip")
    .waitFor({ state: "visible" });

  await page
    .getByTestId("weight-input-barbell-bench-press-medium-grip")
    .fill("100");
  await page.getByTestId("reps-input-barbell-bench-press-medium-grip").fill("6");
  await page
    .getByTestId("effort-input-barbell-bench-press-medium-grip")
    .fill("2");
  await page
    .getByTestId("confirm-set-btn-barbell-bench-press-medium-grip")
    .click();
  await page.getByTestId("finish-session-btn").click();
  await page.getByTestId("session-summary-card").waitFor({ state: "visible" });

  // Return to /app/programs and rename that Day 1 template
  await page.goto("/app/programs");
  await page.waitForLoadState("networkidle");
  await page.getByTestId(`edit-template-btn-${dayTemplateId}`).click();
  await page
    .getByTestId(`rename-template-input-${dayTemplateId}`)
    .fill("Día 1 Editado Posteriormente");
  await page.getByTestId(`save-template-name-btn-${dayTemplateId}`).click();
  await expect(page.getByText("Día 1 Editado Posteriormente")).toBeVisible();

  const programsAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(
    programsAxe.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    ),
  ).toEqual([]);

  // INV-02: /app/history must still show original snapshot name and 100 kg x 6 set
  await page.goto("/app/history");
  await page.waitForLoadState("networkidle");
  if (originalDayTitle) {
    await expect(page.getByText(originalDayTitle)).toBeVisible();
  }
  await expect(page.getByText("Día 1 Editado Posteriormente")).toHaveCount(0);

  expect(consoleErrors).toEqual([]);
});

test("Slice 5 (AC-05.1): 200-row Strong CSV import normalized to kg and JSON/CSV export", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  // Build 200-row Strong-format CSV in lb
  const header =
    "Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE";
  const rows: string[] = [header];
  for (let i = 0; i < 200; i += 1) {
    const sessionIdx = Math.floor(i / 10) + 1;
    const day = String(Math.min(28, sessionIdx)).padStart(2, "0");
    const isCustom = i % 10 === 9;
    const exerciseName = isCustom ? "Cable Viking Press" : "Barbell Squat";
    const setOrder = i % 10 === 0 ? "W" : String(i % 10);
    rows.push(
      `2026-11-${day} 18:00:00,Strong Import ${sessionIdx},45m,${exerciseName},${setOrder},225,5,0,0,,,8`,
    );
  }
  const csvBuffer = Buffer.from(rows.join("\n"), "utf-8");

  await page.goto("/app/settings");
  await page.waitForLoadState("networkidle");

  await page.getByTestId("csv-unit-lb").click();
  await page.getByTestId("csv-file-input").setInputFiles({
    name: "strong-200.csv",
    mimeType: "text/csv",
    buffer: csvBuffer,
  });

  const preview = page.getByTestId("csv-import-preview");
  await expect(preview).toBeVisible();
  await expect(preview).toContainText("200");
  await expect(preview).toContainText("102.06 kg");

  const settingsAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(
    settingsAxe.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    ),
  ).toEqual([]);

  await page.getByTestId("confirm-csv-import-btn").click();
  const successBanner = page.getByTestId("csv-import-success");
  await expect(successBanner).toBeVisible();
  await expect(successBanner).toContainText("200 series");

  // Verify JSON and CSV downloads
  const [jsonDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-json-btn").click(),
  ]);
  expect(jsonDownload.suggestedFilename()).toMatch(/^ironledger-backup-.*\.json$/);

  const [csvDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-csv-btn").click(),
  ]);
  expect(csvDownload.suggestedFilename()).toMatch(/^ironledger-sets-.*\.csv$/);

  // Confirm imported sessions appear in history
  await page.goto("/app/history");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Strong Import 1", { exact: true }).first()).toBeVisible();

  expect(consoleErrors).toEqual([]);
});

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

function todayIsoDate(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

test("Fase 2.1: bodyweight EMA trendline, body fat, and 4/4/9 macros on /app/nutrition", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  await page.goto("/app/nutrition");
  await page.waitForLoadState("networkidle");

  // Day 1: 81 kg
  await page.getByTestId("body-metric-date-input").fill("2026-12-10");
  await page.getByTestId("body-metric-weight-input").fill("81");
  await page.getByTestId("save-body-metric-btn").click();
  await expect(page.getByTestId("latest-bodyweight-value")).toContainText("81 kg");

  // Day 2: 80 kg, 15.5% body fat -> EMA (alpha=0.2) = 0.2*80 + 0.8*81 = 80.8 kg
  await page.getByTestId("body-metric-date-input").fill("2026-12-18");
  await page.getByTestId("body-metric-weight-input").fill("80");
  await page.getByTestId("body-metric-fat-input").fill("15.5");
  await page.getByTestId("save-body-metric-btn").click();

  await expect(page.getByTestId("latest-bodyweight-value")).toContainText("80 kg");
  await expect(page.getByTestId("ema-trend-value")).toContainText("80.8 kg");
  await expect(page.getByTestId("latest-bodyfat-value")).toContainText("15.5 %");
  await expect(page.getByTestId("bodyweight-ema-chart").locator("svg").first()).toBeVisible();

  // Macros: 180*4 + 250*4 + 70*9 = 720 + 1000 + 630 = 2350 kcal
  await page.getByTestId("macro-protein-input").fill("180");
  await page.getByTestId("macro-carbs-input").fill("250");
  await page.getByTestId("macro-fat-input").fill("70");
  await page.getByTestId("save-nutrition-log-btn").click();
  await expect(page.getByTestId("macro-summary-card")).toContainText("2350 kcal");

  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(
    axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
  ).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test("Fase 2.2: evidence-based nutrition assessment targets and eating-disorder safety stop", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  await page.goto("/app/nutrition");
  await page.waitForLoadState("networkidle");

  // Healthy adult flow -> computed targets applied
  await page.getByTestId("open-nutrition-assessment-btn").click();
  await page.getByTestId("nutrition-consent-checkbox").check();
  await page.getByTestId("accept-nutrition-consent-btn").click();

  await page.getByTestId("assess-age-input").fill("30");
  await page.getByTestId("assess-height-input").fill("178");
  await page.getByTestId("assess-weight-input").fill("80");
  await page.getByTestId("assess-sex-select").selectOption("male");
  await page.getByTestId("assess-goal-select").selectOption("fat_loss");
  await page.getByTestId("assess-resistance-select").selectOption("3_4");
  await page.getByTestId("assess-cardio-select").selectOption("30m_2h");
  await page.getByTestId("submit-assessment-part1-btn").click();

  await page.getByTestId("submit-assessment-part2-btn").click();
  await page.getByTestId("apply-assessment-targets-btn").waitFor({ state: "visible" });
  await page.getByTestId("apply-assessment-targets-btn").click();
  await expect(page.getByTestId("target-kcal-input")).not.toHaveValue("");
  await expect(page.getByTestId("target-protein-input")).not.toHaveValue("");

  // Trigger eating-disorder safety stop -> no logging, no numeric forms
  await page.getByTestId("health-changed-btn").click();
  await page.getByTestId("nutrition-consent-checkbox").check();
  await page.getByTestId("accept-nutrition-consent-btn").click();
  await page.getByTestId("assess-age-input").fill("30");
  await page.getByTestId("assess-height-input").fill("178");
  await page.getByTestId("assess-weight-input").fill("80");
  await page.getByTestId("assess-ed-select").selectOption("yes");
  await page.getByTestId("submit-assessment-part1-btn").click();

  await expect(page.getByTestId("nutrition-safety-banner")).toContainText(
    "Gracias por decirlo. Contar no es la mejor ayuda ahora. Habla con un médico o con un profesional de salud mental.",
  );
  await expect(page.getByTestId("body-metric-weight-input")).toHaveCount(0);
  await expect(page.getByTestId("macro-protein-input")).toHaveCount(0);

  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(
    axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
  ).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test("Fase 2.3: offline readiness check-in, weighted calisthenics (+20 kg), and e1RM snapshot in history", async ({
  page,
  context,
}) => {
  try {
    // Seed 80 kg bodyweight snapshot online
    await page.goto("/app/nutrition");
    await page.waitForLoadState("networkidle");
    await page.getByTestId("body-metric-date-input").fill(todayIsoDate());
    await page.getByTestId("body-metric-weight-input").fill("80");
    await page.getByTestId("save-body-metric-btn").click();
    await expect(page.getByTestId("latest-bodyweight-value")).toContainText("80 kg");

    // Warm SW on /app/workout
    await page.goto("/app/workout");
    await page.getByTestId("start-template-starter-full-body").waitFor({ state: "visible" });
    await page.evaluate(async () => {
      if ("serviceWorker" in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    const hasController = await page.evaluate(
      () => Boolean(navigator.serviceWorker && navigator.serviceWorker.controller),
    );
    if (!hasController) {
      await page.reload({ waitUntil: "networkidle" });
      await page.evaluate(async () => {
        if ("serviceWorker" in navigator) {
          await navigator.serviceWorker.ready;
        }
      });
    }

    // Go offline
    await context.setOffline(true);
    await page.getByTestId("start-template-starter-full-body").click();
    const pullupsCard = page.getByTestId("exercise-card-pullups");
    await pullupsCard.waitFor({ state: "visible" });
    await expect(pullupsCard).toContainText("Lastre (+kg)");

    // Readiness check-in: 4/4/5 -> score 83% -> Óptimo
    await page.getByTestId("session-readiness-toggle").click();
    await page.getByTestId("readiness-sleep-select").selectOption("4");
    await page.getByTestId("readiness-energy-select").selectOption("4");
    await page.getByTestId("readiness-soreness-select").selectOption("5");
    await page
      .getByTestId("readiness-reflection-input")
      .fill("Sensación sólida en dominadas lastradas");
    await page.getByTestId("save-readiness-btn").click();
    await expect(page.getByTestId("session-readiness-toggle")).toContainText("Óptimo");

    // Weighted pullups: +20 kg x 5 @ 1 RIR (6 effective reps)
    // With 80 kg bodyweight snapshot: (80+20) -> ~117.8 kg total - 80 kg = 37.8 kg added 1RM
    // (without bodyweight snapshot it would only be ~23.56 kg).
    await page.getByTestId("weight-input-pullups").fill("20");
    await page.getByTestId("reps-input-pullups").fill("5");
    await page.getByTestId("effort-input-pullups").fill("1");
    await page.getByTestId("confirm-set-btn-pullups").click();
    await expect(pullupsCard).toContainText("+20 kg");

    await page.getByTestId("finish-session-btn").click();
    await page.getByTestId("session-summary-card").waitFor({ state: "visible" });

    // Inspect history offline
    await page.goto("/app/history", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Óptimo").first()).toBeVisible();
    await expect(
      page.getByText("Sensación sólida en dominadas lastradas"),
    ).toBeVisible();
    await page.getByRole("button", { name: /Ver desglose de series y e1RM/i }).click();
    await expect(page.getByText("+20 kg × 5")).toBeVisible();

    const e1rmText = await page.locator("text=/e1RM\\s+[0-9.]+\\s+kg/").first().textContent();
    const match = e1rmText?.match(/([0-9.]+)\s+kg/);
    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBeCloseTo(37.8, 1);
  } finally {
    await context.setOffline(false);
  }
});

test("Fase 2.4: offline coaching desk with INV-02 independent program clone, check-in, and feedback", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  await page.goto("/app/coaching");
  await page.waitForLoadState("networkidle");

  await page.getByTestId("coach-athlete-name-input").fill("Lucía Gómez");
  await page.getByTestId("coach-athlete-goal-input").fill("Fuerza en básicos");
  await page.getByTestId("coach-athlete-notes-input").fill("Control de fatiga");
  await page.getByTestId("create-athlete-btn").click();

  await page.getByTestId("coach-seed-program-btn").click();
  await page.getByTestId("assign-program-btn").waitFor({ state: "visible" });
  await page.getByTestId("assign-program-btn").click();

  await expect(page.getByTestId("athlete-assignments-list")).toContainText(
    "Torso / Pierna Periodizado (4 semanas) · Lucía Gómez",
  );

  // Verify INV-02 isolation in /app/programs
  await page.goto("/app/programs");
  await page.waitForLoadState("networkidle");
  const programCards = page.locator('[data-testid^="program-card-"]');
  await expect(programCards).toHaveCount(2);

  const masterCard = programCards.filter({ hasNotText: "Lucía Gómez" }).first();
  const luciaCard = programCards.filter({ hasText: "Lucía Gómez" }).first();
  await masterCard.locator('[data-testid^="edit-template-btn-"]').first().click();
  const renameInput = masterCard
    .locator('[data-testid^="rename-template-input-"]')
    .first();
  await renameInput.fill("Día 1 Maestro Editado");
  await masterCard
    .locator('[data-testid^="save-template-name-btn-"]')
    .first()
    .click();

  await expect(masterCard).toContainText("Día 1 Maestro Editado");
  await expect(luciaCard).not.toContainText("Día 1 Maestro Editado");

  // Return to /app/coaching and log check-in + feedback
  await page.goto("/app/coaching");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("athlete-assignments-list")).toContainText(
    "Torso / Pierna Periodizado (4 semanas) · Lucía Gómez",
  );

  await page.getByTestId("checkin-sleep-select").selectOption("4");
  await page.getByTestId("checkin-energy-select").selectOption("4");
  await page.getByTestId("checkin-soreness-select").selectOption("4");
  await page.getByTestId("checkin-adherence-input").fill("92");
  await page.getByTestId("checkin-weight-input").fill("62.5");
  await page.getByTestId("checkin-note-input").fill("Buena adherencia semanal");
  await page.getByTestId("save-checkin-btn").click();
  await expect(page.getByText("Buena adherencia semanal")).toBeVisible();
  await expect(page.getByText("92 % adh.")).toBeVisible();

  await page
    .getByTestId("coach-feedback-input")
    .fill("Subir 2.5 kg en sentadilla la semana 2");
  await page.getByTestId("save-coach-feedback-btn").click();
  await expect(page.getByTestId("coach-feedback-list")).toContainText(
    "Subir 2.5 kg en sentadilla la semana 2",
  );

  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(
    axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
  ).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

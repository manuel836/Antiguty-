import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("AC-02.1 & AC-02.2: offline Double Progression, sequential Net Progression, and Recharts e1RM analytics", async ({
  page,
  context,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  const addBarbellRow = async () => {
    await page.getByTestId("open-exercise-picker-btn").click();
    await page
      .getByPlaceholder("Buscar por nombre, músculo o equipo...")
      .fill("Bent Over Barbell Row");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Bent Over Barbell Row/i })
      .first()
      .click();
    await page
      .getByTestId("exercise-card-bent-over-barbell-row")
      .waitFor({ state: "visible" });
  };

  try {
    // 1. Load online and guarantee Serwist SW controls the page
    await page.goto("/app/workout");
    await page.getByTestId("start-template-starter-lower-hypertrophy").waitFor({
      state: "visible",
    });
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

    // 2. Session 1 (baseline): RDL 3x12 @ 1 RIR, Bent Over Barbell Row S1 80x8@2, S2 80x8@1
    await page.getByTestId("start-template-starter-lower-hypertrophy").click();
    await page
      .getByTestId("exercise-card-romanian-deadlift")
      .waitFor({ state: "visible" });

    for (let i = 0; i < 3; i += 1) {
      await page.getByTestId("weight-input-romanian-deadlift").fill("80");
      await page.getByTestId("reps-input-romanian-deadlift").fill("12");
      await page.getByTestId("effort-input-romanian-deadlift").fill("1");
      await page.getByTestId("confirm-set-btn-romanian-deadlift").click();
    }

    await addBarbellRow();
    await page.getByTestId("weight-input-bent-over-barbell-row").fill("80");
    await page.getByTestId("reps-input-bent-over-barbell-row").fill("8");
    await page.getByTestId("effort-input-bent-over-barbell-row").fill("2");
    await page.getByTestId("confirm-set-btn-bent-over-barbell-row").click();

    await page.getByTestId("weight-input-bent-over-barbell-row").fill("80");
    await page.getByTestId("reps-input-bent-over-barbell-row").fill("8");
    await page.getByTestId("effort-input-bent-over-barbell-row").fill("1");
    await page.getByTestId("confirm-set-btn-bent-over-barbell-row").click();

    await page.getByTestId("finish-session-btn").click();
    await page.getByTestId("session-summary-card").waitFor({ state: "visible" });
    await page.waitForLoadState("networkidle");

    // 3. Switch browser context to OFFLINE (airplane mode)
    await context.setOffline(true);

    // 4. Session 2 offline: verify AC-02.2 Double Progression & AC-02.1 Net Progression
    await page.getByTestId("start-template-starter-lower-hypertrophy").click();
    await page
      .getByTestId("exercise-card-romanian-deadlift")
      .waitFor({ state: "visible" });

    const dpBanner = page.getByTestId("double-progression-banner-romanian-deadlift");
    await expect(dpBanner).toContainText("+2.5 kg");
    await expect(dpBanner).toContainText("82.5 kg");
    await expect(dpBanner).toContainText("8 reps");

    await page.getByTestId("apply-progression-btn-romanian-deadlift").click();
    await expect(page.getByTestId("weight-input-romanian-deadlift")).toHaveValue("82.5");
    await expect(page.getByTestId("reps-input-romanian-deadlift")).toHaveValue("8");

    await page.getByTestId("effort-input-romanian-deadlift").fill("2");
    await page.getByTestId("confirm-set-btn-romanian-deadlift").click();

    await addBarbellRow();
    await page.getByTestId("weight-input-bent-over-barbell-row").fill("82.5");
    await page.getByTestId("reps-input-bent-over-barbell-row").fill("8");
    await page.getByTestId("effort-input-bent-over-barbell-row").fill("2");
    await page.getByTestId("confirm-set-btn-bent-over-barbell-row").click();

    await page.getByTestId("weight-input-bent-over-barbell-row").fill("80");
    await page.getByTestId("reps-input-bent-over-barbell-row").fill("7");
    await page.getByTestId("effort-input-bent-over-barbell-row").fill("1");
    await page.getByTestId("confirm-set-btn-bent-over-barbell-row").click();

    const netBadge = page.getByTestId("net-progression-badge-bent-over-barbell-row");
    await expect(netBadge).toContainText("0 =");
    await expect(netBadge).toContainText("1 mejora");
    await expect(netBadge).toContainText("1 retroceso");

    await page.getByTestId("finish-session-btn").click();
    await page.getByTestId("session-summary-card").waitFor({ state: "visible" });

    // 5. Navigate offline to /app/analytics and verify Recharts SVG + kg->lb toggle + WCAG
    await page.getByRole("link", { name: "Ver progresión" }).click();
    await page
      .getByTestId("e1rm-progression-chart")
      .waitFor({ state: "visible" });
    await expect(
      page.locator('[data-testid="e1rm-progression-chart"] svg').first(),
    ).toBeVisible();

    const peakEl = page.getByTestId("analytics-peak-e1rm");
    await expect(peakEl).toContainText("kg");

    await page.getByTestId("unit-toggle-btn").click();
    await expect(peakEl).toContainText("lb");

    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    const blocking = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(blocking).toEqual([]);
    expect(consoleErrors).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("AC-03.1 & AC-04.1: weighted 2D muscle analytics, keyboard navigation, limitations, and Smart Swap", async ({
  page,
  context,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  try {
    // 1. Load online and guarantee Serwist SW controls the page
    await page.goto("/app/workout");
    await page.getByTestId("start-template-starter-upper-strength").waitFor({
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

    // 2. AC-03.1: Log 1 warmup + 4 working sets on incline-dumbbell-press (chest 1.0, shoulders/triceps 0.5)
    await page.getByTestId("start-template-starter-upper-strength").click();
    await page
      .getByTestId("exercise-card-incline-dumbbell-press")
      .waitFor({ state: "visible" });

    // Warmup set (excluded by INV-03)
    await page.getByTestId("toggle-warmup-btn-incline-dumbbell-press").click();
    await page.getByTestId("weight-input-incline-dumbbell-press").fill("16");
    await page.getByTestId("reps-input-incline-dumbbell-press").fill("10");
    await page.getByTestId("effort-input-incline-dumbbell-press").fill("5");
    await page.getByTestId("confirm-set-btn-incline-dumbbell-press").click();

    // Switch back to working sets
    await page.getByTestId("toggle-warmup-btn-incline-dumbbell-press").click();
    for (let i = 0; i < 4; i += 1) {
      await page.getByTestId("weight-input-incline-dumbbell-press").fill("24");
      await page.getByTestId("reps-input-incline-dumbbell-press").fill("10");
      await page.getByTestId("effort-input-incline-dumbbell-press").fill("2");
      await page.getByTestId("confirm-set-btn-incline-dumbbell-press").click();
    }

    // Add Lying Triceps Press (triceps 1.0 primary, no secondary) and log 3 working sets
    await page.getByTestId("open-exercise-picker-btn").click();
    await page
      .getByPlaceholder("Buscar por nombre, músculo o equipo...")
      .fill("Lying Triceps Press");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Lying Triceps Press/i })
      .first()
      .click();
    await page
      .getByTestId("exercise-card-lying-triceps-press")
      .waitFor({ state: "visible" });

    for (let i = 0; i < 3; i += 1) {
      await page.getByTestId("weight-input-lying-triceps-press").fill("30");
      await page.getByTestId("reps-input-lying-triceps-press").fill("12");
      await page.getByTestId("effort-input-lying-triceps-press").fill("1");
      await page.getByTestId("confirm-set-btn-lying-triceps-press").click();
    }

    await page.getByTestId("finish-session-btn").click();
    await page.getByTestId("session-summary-card").waitFor({ state: "visible" });
    await expect(page.getByTestId("summary-working-sets")).toHaveText("7");
    await expect(page.getByTestId("summary-warmup-sets")).toHaveText("1");

    // 3. Navigate to /app/muscles and verify 1.0 / 0.5 weighting + deduplicated session frequency
    await page.goto("/app/muscles");
    await page.waitForLoadState("networkidle");

    const chestChip = page.getByTestId("muscle-chip-chest");
    const tricepsChip = page.getByTestId("muscle-chip-triceps");
    await expect(chestChip).toContainText("4.0 eff");
    await expect(chestChip).toContainText("1 sesión");
    await expect(tricepsChip).toContainText("5.0 eff");
    await expect(tricepsChip).toContainText("1 sesión");

    // Keyboard navigation flips SVG view to back and updates detail card
    await tricepsChip.focus();
    await page.keyboard.press("Enter");
    await expect(tricepsChip).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("muscle-svg-container")).toHaveAttribute(
      "data-side",
      "back",
    );
    await expect(page.getByTestId("selected-muscle-effective")).toHaveText("5.0");
    await expect(page.getByTestId("selected-muscle-sessions")).toHaveText("1");

    const musclesAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(
      musclesAxe.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      ),
    ).toEqual([]);

    // 4. Create an "avoid" shoulder limitation on /app/limitations
    await page.goto("/app/limitations");
    await page.waitForLoadState("networkidle");
    await page
      .getByTestId("limitation-title-input")
      .fill("Pinzamiento de hombro anterior");
    await page.getByTestId("limitation-severity-select").selectOption("avoid");
    await page.getByTestId("limitation-target-type-select").selectOption("joint");
    await page.getByTestId("limitation-target-value-input").selectOption("shoulder");
    await page.getByTestId("save-limitation-btn").click();

    await expect(
      page.getByText("Pinzamiento de hombro anterior"),
    ).toBeVisible();

    const limitationsAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(
      limitationsAxe.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      ),
    ).toEqual([]);

    // 5. Switch to offline mode and verify non-blocking warning + Smart Swap (INV-06)
    await context.setOffline(true);
    await page.goto("/app/workout");
    await page.getByTestId("start-template-starter-upper-strength").waitFor({
      state: "visible",
    });
    await page.getByTestId("start-template-starter-upper-strength").click();

    const benchWarning = page.getByTestId(
      "limitation-warning-barbell-bench-press-medium-grip",
    );
    await expect(benchWarning).toBeVisible();
    await expect(benchWarning).toContainText("Evitar");
    await expect(benchWarning).toContainText("Hombro");

    // Non-blocking: user can still type weight if they choose to override
    await expect(
      page.getByTestId("weight-input-barbell-bench-press-medium-grip"),
    ).toBeEnabled();

    // Open Smart Swap dialog
    await page
      .getByTestId("open-smart-swap-btn-barbell-bench-press-medium-grip")
      .click();
    const dialog = page.getByTestId("smart-swap-dialog");
    await expect(dialog).toBeVisible();

    // By default "avoid" candidates are hidden
    const candidateList = dialog.locator("ul");
    await expect(candidateList).not.toContainText("Evitar");

    const toggleAvoidBtn = page.getByTestId("toggle-show-avoid-swaps");
    await expect(toggleAvoidBtn).toBeVisible();
    await expect(toggleAvoidBtn).toContainText("ocultas");

    // Reveal avoid options and verify they are present in DOM
    await toggleAvoidBtn.click();
    await expect(candidateList).toContainText("Evitar");

    // Run axe audit while dialog is open
    const dialogAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(
      dialogAxe.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      ),
    ).toEqual([]);

    // Hide avoid options again and pick a safe substitute
    await toggleAvoidBtn.click();
    await expect(candidateList).not.toContainText("Evitar");

    const firstSafeCandidate = candidateList.locator("button").first();
    const firstSafeTestId = await firstSafeCandidate.getAttribute("data-testid");
    expect(firstSafeTestId).toMatch(/^swap-candidate-/);
    const replacementSlug = firstSafeTestId!.replace("swap-candidate-", "");
    await firstSafeCandidate.click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByTestId(`exercise-card-${replacementSlug}`),
    ).toBeVisible();

    expect(consoleErrors).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});

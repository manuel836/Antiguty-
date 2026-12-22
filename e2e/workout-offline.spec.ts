import { expect, test } from "@playwright/test";

test("AC-01.1 & AC-01.2: offline logging, non-destructive autofill, warmup exclusion, and offline reload survival", async ({
  page,
  context,
}) => {
  try {
    // 1. Load /app/workout online and wait for Serwist SW activation & catalog seed
    await page.goto("/app/workout");
    await page.getByTestId("start-template-starter-lower-hypertrophy").waitFor({
      state: "visible",
    });

    await page.evaluate(async () => {
      if ("serviceWorker" in navigator) {
        await navigator.serviceWorker.ready;
      }
    });

    // Reload once online if SW is not yet controlling the page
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

    // 2. Record a completed baseline session (100 kg x 8 @ 2 RIR) so prior-set hints exist
    await page.getByTestId("start-template-starter-lower-hypertrophy").click();
    await page.getByTestId("exercise-card-barbell-squat").waitFor({ state: "visible" });

    await page.getByTestId("weight-input-barbell-squat").fill("100");
    await page.getByTestId("reps-input-barbell-squat").fill("8");
    await page.getByTestId("effort-input-barbell-squat").fill("2");
    await page.getByTestId("confirm-set-btn-barbell-squat").click();
    await page.getByTestId("rest-timer-dock").waitFor({ state: "visible" });

    await page.getByTestId("finish-session-btn").click();
    await page.getByTestId("session-summary-card").waitFor({ state: "visible" });

    // 3. Start a fresh session and switch browser context to Offline (airplane mode)
    await page.getByTestId("start-template-starter-lower-hypertrophy").click();
    await page.getByTestId("exercise-card-barbell-squat").waitFor({ state: "visible" });

    await context.setOffline(true);
    await expect(page.getByTestId("outbox-status-badge")).toContainText("Offline");

    // 4. AC-01.1: Type 105 in weight, leave reps empty, tap set-number autofill
    const weightInput = page.getByTestId("weight-input-barbell-squat");
    const repsInput = page.getByTestId("reps-input-barbell-squat");
    await weightInput.fill("105");
    await expect(repsInput).toHaveValue("");

    await page.getByTestId("autofill-set-btn-barbell-squat").click();
    await expect(weightInput).toHaveValue("105");
    await expect(repsInput).toHaveValue("8");

    // Confirm working set offline -> wall-clock Rest Timer starts
    await page.getByTestId("confirm-set-btn-barbell-squat").click();
    await page.getByTestId("rest-timer-dock").waitFor({ state: "visible" });
    await expect(page.getByTestId("rest-timer-clock")).not.toHaveText("00:00");

    // 5. AC-01.2 (INV-03): Toggle warmup ON and record 60 kg x 5 warmup set
    await page.getByTestId("toggle-warmup-btn-barbell-squat").click();
    await page.getByTestId("weight-input-barbell-squat").fill("60");
    await page.getByTestId("reps-input-barbell-squat").fill("5");
    await page.getByTestId("confirm-set-btn-barbell-squat").click();

    // 6. Reload page while still OFFLINE and confirm sets survived in IndexedDB
    await page.reload({ waitUntil: "domcontentloaded" });
    const squatCard = page.getByTestId("exercise-card-barbell-squat");
    await squatCard.waitFor({ state: "visible" });
    await expect(squatCard).toContainText("105 kg");
    await expect(squatCard).toContainText("60 kg");

    // 7. Finish session offline and verify warmup volume is strictly excluded (105*8 = 840 kg)
    await page.getByTestId("finish-session-btn").click();
    await page.getByTestId("session-summary-card").waitFor({ state: "visible" });
    await expect(page.getByTestId("summary-working-sets")).toHaveText("1");
    await expect(page.getByTestId("summary-warmup-sets")).toHaveText("1");
    await expect(page.getByTestId("summary-working-volume")).toHaveText("840 kg");
  } finally {
    await context.setOffline(false);
  }
});

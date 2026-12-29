import { expect, test, type Page } from "@playwright/test";

// PixiJS toglie dalla scheda grafica ciò che non si disegna da un minuto. Dalla 8.15 alla 8.18 lo faceva male: dopo una pausa
// lunga mancavano Mark e i muri, e uscendo il gioco restava bloccato sul nero.
async function pauseForMinutes(page: Page) {
  await page.clock.install();
  await page.goto(`http://localhost:${process.env.PORTA ?? "5173"}/mark-play/#/game/default/3`);
  await expect(page.locator("#hud-tasti")).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2_000);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Riprendi" })).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await page.clock.fastForward(45_000);
    await page.waitForTimeout(500);
  }
}

test("Dopo una pausa lunga si torna al menu", async ({ page }) => {
  await pauseForMinutes(page);
  await page.getByRole("button", { name: "Torna al menu" }).click();
  await expect(page.locator(".scena")).toBeVisible();
});

test("Dopo una pausa lunga il mondo si disegna ancora tutto", async ({ page }) => {
  const gpuWarnings: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("while destroyed")) gpuWarnings.push(message.text());
  });
  await pauseForMinutes(page);
  await page.getByRole("button", { name: "Riprendi" }).click();
  await page.waitForTimeout(1_000);
  expect(gpuWarnings).toEqual([]);
});

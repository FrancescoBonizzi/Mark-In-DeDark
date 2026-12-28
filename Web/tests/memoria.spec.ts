import { expect, test, type Page } from "@playwright/test";

declare global {
  interface Window { liveGpuBuffers: number }
}

const liveBuffers = (page: Page) => page.evaluate(() => window.liveGpuBuffers);

// PixiJS non libera da sé ciò che si crea a ogni fotogramma (vedi i WARNING in ShadowSystem): a guardare il gioco non si vede
// niente, finché dopo qualche minuto il browser resta senza memoria e la pagina diventa nera.
test("Giocando, la memoria della scheda grafica non cresce", async ({ page }) => {
  await page.addInitScript(() => {
    window.liveGpuBuffers = 0;
    const createBuffer = GPUDevice.prototype.createBuffer;
    GPUDevice.prototype.createBuffer = function (descriptor) {
      const buffer = createBuffer.call(this, descriptor);
      const destroy = buffer.destroy.bind(buffer);
      let isAlive = true;
      window.liveGpuBuffers++;
      buffer.destroy = () => {
        if (isAlive) window.liveGpuBuffers--;
        isAlive = false;
        return destroy();
      };
      return buffer;
    };
  });

  // Il livello 12 ha tutto ciò che si ridisegna a ogni fotogramma: ombre, aloni e acqua coi riflessi.
  await page.goto(`http://localhost:${process.env.PORTA ?? "5173"}/mark-play/#/game/default/12`);
  await expect(page.locator("#hud-tasti")).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(3_000);
  const before = await liveBuffers(page);
  expect(before, "il gioco non disegna in WebGPU").toBeGreaterThan(0);
  await page.waitForTimeout(5_000);

  expect((await liveBuffers(page)) - before).toBeLessThan(100);
});

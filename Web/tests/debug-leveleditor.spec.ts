import { expect, test } from "@playwright/test";
import * as fs from "fs";

// Ogni prova scrive qui la sua console: la cartella è ignorata da git, quindi in un worktree nuovo non c'è.
fs.mkdirSync("debug", { recursive: true });

const LEVEL_EDITOR_URL = `http://localhost:${process.env.PORTA ?? "5173"}/mark-play/#/level-editor`;

// ---------------------------------------------------------------------------
// Helper: pagina con matchMedia override per desktop
// ---------------------------------------------------------------------------

async function setupPage(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    const origMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      if (query === "(pointer: coarse)") {
        return {
          matches: false,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        } as MediaQueryList;
      }
      return origMatchMedia(query);
    };
  });
}

/** Clicca la label associata a un radio nascosto (display:none). */
async function clickToolLabel(
  page: import("@playwright/test").Page,
  radioId: string,
) {
  await page.locator(`label[for="${radioId}"]`).click();
}

// ---------------------------------------------------------------------------
// Test 1: Griglia, colori, drag painting, tab Muri
// ---------------------------------------------------------------------------

test("Cattura output console del Level Editor", async ({ page }) => {
  const logs: string[] = [];

  page.on("console", (msg) => {
    const text = `[${msg.type()}] ${msg.text()}`;
    logs.push(text);
    console.debug(text);
  });

  page.on("pageerror", (err) => {
    const text = `[pageerror] ${err.message}\n${err.stack}`;
    logs.push(text);
    console.debug(text);
  });

  await setupPage(page);
  await page.goto(LEVEL_EDITOR_URL);

  // 1. Verifica griglia
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });
  logs.push("[test] Griglia .editor-grid trovata");

  const cellCount = await page.locator(".editor-cell").count();
  logs.push(`[test] Celle trovate: ${cellCount} (attese: 1125)`);
  expect(cellCount).toBe(1125);

  // 2. Verifica sidebar e toolbar
  expect(await page.locator(".editor-sidebar").isVisible()).toBe(true);
  expect(await page.locator(".editor-toolbar").isVisible()).toBe(true);
  logs.push("[test] Sidebar e toolbar visibili");

  // 3. Verifica che Pavimento sia selezionato di default
  const pavimentoRadio = await page.locator(
    'input[name="editor-tool-ground"][value="1"]',
  );
  expect(await pavimentoRadio.isChecked()).toBe(true);
  logs.push("[test] Pavimento selezionato di default ✓");

  // 4. Click su una cella: la cella centrale (col=22, row=12)
  const targetCell = await page.locator('[data-col="22"][data-row="12"]');
  await targetCell.click();
  await page.waitForTimeout(100);

  // Verifica che il colore sia cambiato a Pavimento (#6E2233)
  const bgColor = await targetCell.evaluate((el) => {
    return window.getComputedStyle(el).backgroundColor;
  });
  logs.push(`[test] Colore cella dopo click Pavimento: ${bgColor}`);
  // rgb(110, 34, 51) = #6E2233
  expect(bgColor).toBe("rgb(110, 34, 51)");

  // 5. Drag painting: click su altra cella e muovi verso destra
  const startCell = await page.locator('[data-col="5"][data-row="5"]');
  const endCell = await page.locator('[data-col="8"][data-row="5"]');
  await startCell.hover();
  await page.mouse.down();
  await page.locator('[data-col="6"][data-row="5"]').hover();
  await page.locator('[data-col="7"][data-row="5"]').hover();
  await endCell.hover();
  await page.mouse.up();
  await page.waitForTimeout(100);

  const draggedCellColor = await page
    .locator('[data-col="6"][data-row="5"]')
    .evaluate((el) => {
      return window.getComputedStyle(el).backgroundColor;
    });
  logs.push(`[test] Colore cella dopo drag: ${draggedCellColor}`);
  expect(draggedCellColor).toBe("rgb(110, 34, 51)");

  // 6. Cambia a tab Muri e verifica
  await page.locator(".editor-tab-btn:nth-child(2)").click();
  await page.waitForTimeout(100);
  const wallPanelVisible = await page
    .locator('[data-panel="wall"]')
    .isVisible();
  expect(wallPanelVisible).toBe(true);
  logs.push("[test] Tab Muri switchato ✓");

  // 7. Screenshot finale
  await page.waitForTimeout(2_000);
  await page.screenshot({ path: "debug/leveleditor-screenshot.png" });
  logs.push("[test] Screenshot salvato");

  fs.writeFileSync("debug/leveleditor-debug-output.txt", logs.join("\n"));
});

// ---------------------------------------------------------------------------
// Test 2: Posizionamento oggetti (Chiave singleton + cancella)
// ---------------------------------------------------------------------------

test("Posizionamento oggetti nel Level Editor", async ({ page }) => {
  const logs: string[] = [];
  page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on("pageerror", (err) => logs.push(`[pageerror] ${err.message}`));

  await setupPage(page);
  await page.goto(LEVEL_EDITOR_URL);
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });

  // --- Switch al tab Oggetti ---
  await page.locator(".editor-tab-btn:nth-child(3)").click();
  await page.waitForTimeout(100);
  expect(await page.locator('[data-panel="obj"]').isVisible()).toBe(true);
  logs.push("[test] Tab Oggetti visibile ✓");

  // --- Seleziona Chiave cliccando la label (radio è display:none) ---
  await clickToolLabel(page, "obj-radio-2");
  await page.waitForTimeout(50);
  const playerRadio = page.locator("#obj-radio-2");
  expect(await playerRadio.isChecked()).toBe(true);
  logs.push("[test] Radio della Chiave selezionato ✓");

  // --- Piazza la Chiave su una cella (sul vuoto la cella diventa pavimento) ---
  const targetCell = page.locator('[data-col="10"][data-row="10"]');
  await targetCell.click();
  await page.waitForTimeout(100);

  // Verifica che l'emoji della Chiave sia nella cella
  const cellContent = await targetCell.locator(".cell-object").textContent();
  logs.push(`[test] Emoji cella: "${cellContent}"`);
  expect(cellContent).toBe("🗝");
  logs.push("[test] Chiave piazzata ✓");

  // --- Verifica che il radio della Chiave sia ora disabilitato (singleton) ---
  const isDisabled = await playerRadio.isDisabled();
  expect(isDisabled).toBe(true);
  logs.push("[test] Radio della Chiave disabilitato (singleton) ✓");

  // --- Seleziona Cancella cliccando la label ---
  await clickToolLabel(page, "obj-radio-0");
  await page.waitForTimeout(50);
  await targetCell.click();
  await page.waitForTimeout(100);

  // Verifica che l'emoji sia sparita
  const cellContentAfterDelete = await targetCell
    .locator(".cell-object")
    .count();
  expect(cellContentAfterDelete).toBe(0);
  logs.push("[test] Cancella oggetto funziona ✓");

  // --- Ora la Chiave deve essere di nuovo abilitabile ---
  const isDisabledAfterDelete = await playerRadio.isDisabled();
  expect(isDisabledAfterDelete).toBe(false);
  logs.push("[test] Radio della Chiave riabilitato dopo cancellazione ✓");

  fs.writeFileSync("debug/leveleditor-objects-output.txt", logs.join("\n"));
});

// ---------------------------------------------------------------------------
// Test 3: Shortcut tastiera → switch tab
// ---------------------------------------------------------------------------

test("Shortcut tastiera cambiano tab attivo nel Level Editor", async ({
  page,
}) => {
  const logs: string[] = [];

  await setupPage(page);
  await page.goto(LEVEL_EDITOR_URL);
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });

  // Clicca sulla griglia per togliere focus dagli input della toolbar
  await page.locator('[data-col="2"][data-row="2"]').click();
  await page.waitForTimeout(100);

  // F → tab Terra
  await page.keyboard.press("f");
  await page.waitForTimeout(100);
  expect(await page.locator('[data-panel="ground"]').isVisible()).toBe(true);
  logs.push("[test] F → tab Terra ✓");

  // W → tab Muri
  await page.keyboard.press("w");
  await page.waitForTimeout(100);
  expect(await page.locator('[data-panel="wall"]').isVisible()).toBe(true);
  logs.push("[test] W → tab Muri ✓");

  // D → tab Muri (D seleziona NoMuro)
  await page.keyboard.press("d");
  await page.waitForTimeout(100);
  expect(await page.locator('[data-panel="wall"]').isVisible()).toBe(true);
  logs.push("[test] D → tab Muri (NoMuro) ✓");

  // C → tab Oggetti
  await page.keyboard.press("c");
  await page.waitForTimeout(100);
  expect(await page.locator('[data-panel="obj"]').isVisible()).toBe(true);
  logs.push("[test] C → tab Oggetti ✓");

  // R → tab Terra (Vuoto)
  await page.keyboard.press("r");
  await page.waitForTimeout(100);
  expect(await page.locator('[data-panel="ground"]').isVisible()).toBe(true);
  expect(await page.locator('input[name="editor-tool-ground"][value="0"]').isChecked()).toBe(true);
  logs.push("[test] R → tab Terra (Vuoto) ✓");

  fs.writeFileSync("debug/leveleditor-shortcuts-output.txt", logs.join("\n"));
});

// ---------------------------------------------------------------------------
// Test 4: Testo (stringCode) → piazza marker "A" in cella
// ---------------------------------------------------------------------------

test("Inserimento testo in cella nel Level Editor", async ({ page }) => {
  const logs: string[] = [];
  page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on("pageerror", (err) => logs.push(`[pageerror] ${err.message}`));

  await setupPage(page);

  // Intercetta il prompt PRIMA della navigazione
  page.on("dialog", async (dialog) => {
    logs.push(
      `[test] Dialog: tipo=${dialog.type()} default="${dialog.defaultValue()}"`,
    );
    await dialog.accept("Testo di test");
  });

  await page.goto(LEVEL_EDITOR_URL);
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });

  // Vai a tab Oggetti e seleziona Testo (value=-1)
  await page.locator(".editor-tab-btn:nth-child(3)").click();
  await page.waitForTimeout(100);
  await clickToolLabel(page, "obj-radio--1");
  await page.waitForTimeout(50);
  expect(await page.locator("#obj-radio--1").isChecked()).toBe(true);
  logs.push("[test] Radio Testo selezionato ✓");

  // Clicca su una cella (sul vuoto la cella diventa pavimento grazie a setStringCode)
  const targetCell = page.locator('[data-col="15"][data-row="10"]');
  await targetCell.click();
  await page.waitForTimeout(300);

  // Verifica che il marker "A" sia nella cella
  const markerCount = await targetCell.locator(".cell-text-marker").count();
  logs.push(`[test] Marker "A" trovati: ${markerCount}`);
  expect(markerCount).toBe(1);
  logs.push("[test] Testo piazzato correttamente ✓");

  // Cancella deve rimuovere anche il testo visualizzabile in game
  await clickToolLabel(page, "obj-radio-0");
  await page.waitForTimeout(50);
  await targetCell.click();
  await page.waitForTimeout(150);

  const markerCountAfterDelete = await targetCell
    .locator(".cell-text-marker")
    .count();
  logs.push(`[test] Marker "A" dopo Cancella: ${markerCountAfterDelete}`);
  expect(markerCountAfterDelete).toBe(0);
  logs.push("[test] Cancella rimuove anche il testo ✓");

  fs.writeFileSync("debug/leveleditor-text-output.txt", logs.join("\n"));
});

// ---------------------------------------------------------------------------
// Test 5: Waypoint nemici auto-generati
// ---------------------------------------------------------------------------

test("Waypoint nemici auto-generati nel Level Editor", async ({ page }) => {
  const logs: string[] = [];
  page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on("pageerror", (err) => logs.push(`[pageerror] ${err.message}`));

  // Intercetta tutti i prompt PRIMA della navigazione
  const promptDefaults: string[] = [];
  page.on("dialog", async (dialog) => {
    const def = dialog.defaultValue();
    promptDefaults.push(def);
    logs.push(`[test] Prompt waypoint: default="${def}"`);
    await dialog.accept(def); // accetta il valore auto-generato
  });

  await setupPage(page);
  await page.goto(LEVEL_EDITOR_URL);
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });

  // Dipingi il pavimento su 4 celle (per avere terreno su cui piazzare nemici)
  for (const col of [5, 6, 7, 8]) {
    await page.locator(`[data-col="${col}"][data-row="15"]`).click();
    await page.waitForTimeout(30);
  }

  // Vai al tab Nemici
  await page.locator(".editor-tab-btn:nth-child(4)").click();
  await page.waitForTimeout(100);
  expect(await page.locator('[data-panel="enemy"]').isVisible()).toBe(true);
  logs.push("[test] Tab Nemici visibile ✓");

  // Seleziona Zombie cliccando la label (radio è display:none)
  await clickToolLabel(page, "obj-radio-5");
  await page.waitForTimeout(50);
  expect(await page.locator("#obj-radio-5").isChecked()).toBe(true);
  logs.push("[test] Zombie selezionato ✓");

  // Piazza primo zombie
  await page.locator('[data-col="5"][data-row="15"]').click();
  await page.waitForTimeout(200);

  // Piazza secondo zombie
  await page.locator('[data-col="6"][data-row="15"]').click();
  await page.waitForTimeout(200);

  // Verifica che i default siano stati Z-1-1 e Z-1-2
  logs.push(`[test] Prompt defaults ricevuti: ${promptDefaults.join(", ")}`);
  expect(promptDefaults[0]).toBe("Z-1-1");
  expect(promptDefaults[1]).toBe("Z-1-2");
  logs.push("[test] Auto-generazione waypoint: Z-1-1, Z-1-2 ✓");

  // Verifica che l'emoji zombie sia visibile nelle celle
  const emoji1 = await page
    .locator('[data-col="5"][data-row="15"] .cell-object')
    .textContent();
  const emoji2 = await page
    .locator('[data-col="6"][data-row="15"] .cell-object')
    .textContent();
  expect(emoji1).toBe("🧟");
  expect(emoji2).toBe("🧟");
  logs.push("[test] Emoji zombie visibili ✓");

  fs.writeFileSync("debug/leveleditor-waypoints-output.txt", logs.join("\n"));
});

// ---------------------------------------------------------------------------
// Test 6: Bug Task 21 — apertura file funziona alla prima apertura
// ---------------------------------------------------------------------------

test("Apri file funziona alla prima apertura (Task 21)", async ({ page }) => {
  const logs: string[] = [];
  page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on("pageerror", (err) => logs.push(`[pageerror] ${err.message}`));

  await setupPage(page);
  await page.goto(LEVEL_EDITOR_URL);
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });

  // Verifica che l'input file sia appendato al DOM durante il click su "Apri"
  const btnApri = page.locator(".editor-toolbar .btn:nth-child(2)");

  // Intercetta i file chooser
  const [fileChooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 3_000 }),
    btnApri.click(),
  ]);

  // Il file chooser deve essere stato aperto (non silenziosamente ignorato)
  expect(fileChooser).toBeTruthy();
  logs.push("[test] File chooser aperto alla prima apertura ✓");

  // Annulla senza selezionare nulla
  await fileChooser.setFiles([]);
  logs.push("[test] File chooser annullato correttamente ✓");

  fs.writeFileSync("debug/leveleditor-fileopen-output.txt", logs.join("\n"));
});

// ---------------------------------------------------------------------------
// Test 7: Regola muro doppio bloccata con toast (Task 19 + Task 20)
// ---------------------------------------------------------------------------

test("Muro doppio viene bloccato con toast nel Level Editor", async ({
  page,
}) => {
  const logs: string[] = [];
  page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on("pageerror", (err) => logs.push(`[pageerror] ${err.message}`));

  await setupPage(page);
  await page.goto(LEVEL_EDITOR_URL);
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });

  // Dipingi il pavimento su due celle adiacenti in verticale
  await page.locator('[data-col="10"][data-row="10"]').click();
  await page.locator('[data-col="10"][data-row="11"]').click();
  await page.waitForTimeout(50);

  // Vai al tab Muri
  await page.locator(".editor-tab-btn:nth-child(2)").click();
  await page.waitForTimeout(100);

  // Seleziona Occludente (valore 1) cliccando la label
  await page.locator('label[for="editor-tool-wall-1"]').click();
  await page.waitForTimeout(50);
  expect(
    await page.locator('input[name="editor-tool-wall"][value="1"]').isChecked(),
  ).toBe(true);

  // Posiziona un muro Bottom sulla cella (10,10) via freccia ArrowDown
  await page.locator('[data-col="10"][data-row="10"]').hover();
  await page.waitForTimeout(50);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(100);

  // Ora tenta di posizionare un muro Top sulla cella (10,11) via freccia ArrowUp
  // → deve essere bloccato (doppio muro sullo stesso confine)
  await page.locator('[data-col="10"][data-row="11"]').hover();
  await page.waitForTimeout(50);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(200);

  // Verifica che il toast sia apparso
  const toast = page.locator(".editor-toast");
  expect(await toast.isVisible()).toBe(true);
  const toastText = await toast.textContent();
  logs.push(`[test] Toast testo: "${toastText}"`);
  expect(toastText).toContain("doppio");
  logs.push("[test] Toast muro doppio mostrato ✓");

  fs.writeFileSync("debug/leveleditor-doublewall-output.txt", logs.join("\n"));
});

// ---------------------------------------------------------------------------
// Test 8: Toast per singleton già piazzato (Task 20)
// ---------------------------------------------------------------------------

test("Toast appare se si tenta di ripiazzare un singleton", async ({
  page,
}) => {
  const logs: string[] = [];
  page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on("pageerror", (err) => logs.push(`[pageerror] ${err.message}`));

  await setupPage(page);
  await page.goto(LEVEL_EDITOR_URL);
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });

  // Vai al tab Oggetti e seleziona Chiave
  await page.locator(".editor-tab-btn:nth-child(3)").click();
  await page.waitForTimeout(100);
  await clickToolLabel(page, "obj-radio-2");
  await page.waitForTimeout(50);

  // Piazza la Chiave su una cella
  await page.locator('[data-col="5"][data-row="5"]').click();
  await page.waitForTimeout(100);
  logs.push("[test] Chiave piazzata ✓");

  // Dopo il piazzamento del singleton, l'editor torna a Ground mode.
  // Rientro nella tab Oggetti (imposta currentAction = Object)
  await page.locator(".editor-tab-btn:nth-child(3)").click();
  await page.waitForTimeout(100);

  // Force-abilita il radio e dispatcha l'evento change per aggiornare selectedObject
  await page.evaluate(() => {
    const radio = document.querySelector<HTMLInputElement>("#obj-radio-2");
    if (radio) {
      radio.disabled = false;
      radio.checked = true;
      radio.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  await page.waitForTimeout(50);

  // Tenta di piazzare la Chiave di nuovo su una cella diversa
  await page.locator('[data-col="6"][data-row="5"]').click();
  await page.waitForTimeout(200);

  // Il toast deve apparire
  const toast = page.locator(".editor-toast");
  expect(await toast.isVisible()).toBe(true);
  const toastText = await toast.textContent();
  logs.push(`[test] Toast testo: "${toastText}"`);
  expect(toastText).toContain("unico");
  logs.push("[test] Toast singleton mostrato ✓");

  fs.writeFileSync(
    "debug/leveleditor-singleton-toast-output.txt",
    logs.join("\n"),
  );
});

// ---------------------------------------------------------------------------
// Test 9: Preview in gioco usa localStorage (Task 18)
// ---------------------------------------------------------------------------

test("Testa in gioco scrive in localStorage (Task 18)", async ({ page }) => {
  const logs: string[] = [];
  page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));

  await setupPage(page);
  await page.goto(LEVEL_EDITOR_URL);
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });

  // Dipingi una cella per avere contenuto
  await page.locator('[data-col="5"][data-row="5"]').click();
  await page.waitForTimeout(50);

  // Intercetta l'apertura del nuovo tab (window.open) senza seguirla
  const [newPage] = await Promise.all([
    page.context().waitForEvent("page", { timeout: 3_000 }),
    page.locator(".editor-toolbar .btn.primary").click(),
  ]);
  await newPage.close();
  logs.push("[test] Nuovo tab aperto ✓");

  // Verifica che localStorage contenga la chiave editor-preview
  const storedValue = await page.evaluate(() =>
    localStorage.getItem("editor-preview"),
  );
  expect(storedValue).not.toBeNull();
  expect(storedValue).toContain("GameGridSerializerV5");
  logs.push("[test] localStorage 'editor-preview' scritto correttamente ✓");

  fs.writeFileSync("debug/leveleditor-preview-output.txt", logs.join("\n"));
});

// ---------------------------------------------------------------------------
// Test 10: muri speciali — quelli senza immagine sono bloccati, e non si mettono sui lati
// ---------------------------------------------------------------------------

test("Muri speciali: nota per ambientazione e solo sopra o sotto", async ({ page }) => {
  const logs: string[] = [];
  page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));

  await setupPage(page);
  await page.goto(LEVEL_EDITOR_URL);
  await page.waitForSelector(".editor-grid", { timeout: 10_000 });

  // Ambientazione 1 (il giardino) non ha ancora i muri speciali disegnati: il pulsante è bloccato, il sentiero no.
  const note1 = page.locator('label[for="editor-tool-wall-11"] .tool-note');
  expect(await page.locator('input[name="editor-tool-wall"][value="11"]').isDisabled()).toBe(true);
  expect(await page.locator('input[name="editor-tool-wall"][value="2"]').isDisabled()).toBe(true);
  expect(await page.locator('input[name="editor-tool-ground"][value="2"]').isDisabled()).toBe(false);
  // La trappola è la stessa in tutte le ambientazioni: sempre disponibile.
  expect(await page.locator('input[name="editor-tool-ground"][value="3"]').isDisabled()).toBe(false);
  // Il giardino non disegna ostacoli né arredi (nessun livello dell'ambientazione li usa): non si piazzano.
  for (const ostacolo of [13, 14, 15, 16, 17]) {
    expect(await page.locator(`#obj-radio-${ostacolo}`).isDisabled()).toBe(true);
  }
  logs.push("[test] Ambientazione 1: speciali, fragile e ostacoli bloccati, sentiero libero ✓");

  // L'atrio (ambientazione 3) ha il solco, la trappola, la lampada, le scarpe e gli arredi a muro: si piazzano. Gli
  // ostacoli no: scarpiera e panca sono diventate arredi a muro.
  const ambientazioneInput = page.locator(".toolbar-ambientazione");
  await ambientazioneInput.fill("3");
  await ambientazioneInput.dispatchEvent("change");
  await page.waitForTimeout(100);
  for (const terreno of [2, 3]) {
    expect(await page.locator(`input[name="editor-tool-ground"][value="${terreno}"]`).isDisabled()).toBe(false);
  }
  for (const oggetto of [12, 15, 16, 17]) {
    expect(await page.locator(`#obj-radio-${oggetto}`).isDisabled()).toBe(false);
  }
  for (const ostacolo of [13, 14]) {
    expect(await page.locator(`#obj-radio-${ostacolo}`).isDisabled()).toBe(true);
  }
  logs.push("[test] Ambientazione 3: solco, trappola, lampada, scarpe e arredi liberi, ostacoli bloccati ✓");

  // Uno speciale appoggiato su un muro normale lo dice: l'ambientazione 6 ha così lo slot 6.
  await ambientazioneInput.fill("6");
  await ambientazioneInput.dispatchEvent("change");
  await page.waitForTimeout(100);
  expect(await page.locator('label[for="editor-tool-wall-16"] .tool-note').textContent()).toContain("appoggiato");
  logs.push("[test] Ambientazione 6: Speciale 6 appoggiato ✓");

  // La galleria (ambientazione 4) ha lo slot 1 intero e non disegna il 6.
  await ambientazioneInput.fill("4");
  await ambientazioneInput.dispatchEvent("change");
  await page.waitForTimeout(100);
  expect(await note1.textContent()).toBe("");
  expect(await page.locator('input[name="editor-tool-wall"][value="11"]').isDisabled()).toBe(false);
  expect(await page.locator('input[name="editor-tool-ground"][value="2"]').isDisabled()).toBe(true);
  expect(await page.locator('input[name="editor-tool-wall"][value="16"]').isDisabled()).toBe(true);
  logs.push("[test] Ambientazione 4: Speciale 1 intero, Speciale 6 bloccato ✓");

  // Uno speciale su un lato si rifiuta con un toast.
  await page.locator('[data-col="5"][data-row="5"]').click();
  await page.locator('[data-col="6"][data-row="5"]').click();
  await page.locator(".editor-tab-btn:nth-child(2)").click();
  await page.locator('label[for="editor-tool-wall-11"]').click();
  await page.locator('[data-col="5"][data-row="5"]').hover();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  expect(await page.locator(".editor-toast").textContent()).toContain("solo sopra o sotto");
  logs.push("[test] Speciale sul lato rifiutato ✓");

  // Un arredo a muro si piazza solo sotto un muro: sotto il vuoto (il muro lo mette il gioco) sì, sotto una cella di
  // pavimento senza muro in mezzo no.
  await ambientazioneInput.fill("3");
  await ambientazioneInput.dispatchEvent("change");
  await page.locator(".editor-tab-btn:nth-child(1)").click();
  await page.locator('[data-col="9"][data-row="9"]').click();
  await page.locator('[data-col="9"][data-row="10"]').click();
  await page.locator(".editor-tab-btn:nth-child(3)").click();
  await clickToolLabel(page, "obj-radio-17");
  await page.locator('[data-col="9"][data-row="10"]').click();
  await page.waitForTimeout(200);
  expect(await page.locator(".editor-toast").textContent()).toContain("muro sopra");
  expect(await page.locator('[data-col="9"][data-row="10"] .cell-object').count()).toBe(0);
  await page.locator('[data-col="9"][data-row="9"]').click();
  await page.waitForTimeout(100);
  expect(await page.locator('[data-col="9"][data-row="9"] .cell-object').textContent()).toBe("🗄");
  logs.push("[test] Arredo a muro solo sotto un muro ✓");

  fs.writeFileSync("debug/leveleditor-specialwalls-output.txt", logs.join("\n"));
});

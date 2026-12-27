import { AssetsRoot } from "../assets/constants";
import { PREVIEW_FOLDER, PREVIEW_LOCAL_KEY } from "../assets/LevelLoader";
import { parseLevel } from "../grid/GridLoader";
import { serializeMark } from "../grid/GridSerializer";
import { confirmIfDirty, openFile, saveFile } from "./leveleditor/editorFileIo";
import { renderGrid, updateCell } from "./leveleditor/editorGrid";
import { attachInteraction } from "./leveleditor/editorInteraction";
import { createSidebar } from "./leveleditor/editorSidebar";
import type { EditorState } from "./leveleditor/editorState";
import {
  createEmptyState,
  createStateFromBundle,
  isDirty,
} from "./leveleditor/editorState";
import { EditorAction, TEXT_MODE_SENTINEL } from "./leveleditor/editorTypes";
import "./leveleditor/leveleditor.css";
import { AMBIENTAZIONE_IDS, getAmbientazioneAvailability } from "./leveleditor/ambientazioneCatalog";

let cleanup: (() => void) | null = null;
let autosaveInterval: ReturnType<typeof setInterval> | null = null;

const AUTOSAVE_KEY = "editor-autosave";
const AUTOSAVE_FILENAME_KEY = "editor-autosave-filename";
const AUTOSAVE_TIMESTAMP_KEY = "editor-autosave-timestamp";
const AUTOSAVE_INTERVAL_MS = 30_000;

// ---------------------------------------------------------------------------
// Blocco mobile
// ---------------------------------------------------------------------------

function isMobileDevice(): boolean {
  const touchOnly = window.matchMedia("(pointer: coarse)").matches;
  const smallScreen = window.innerWidth < 1024;
  return touchOnly || smallScreen;
}

// ---------------------------------------------------------------------------
// Autosave helpers
// ---------------------------------------------------------------------------

function saveToAutosave(state: EditorState): void {
  try {
    sessionStorage.setItem(AUTOSAVE_KEY, serializeMark(state.grid));
    sessionStorage.setItem(AUTOSAVE_FILENAME_KEY, state.currentFilename);
    sessionStorage.setItem(AUTOSAVE_TIMESTAMP_KEY, new Date().toISOString());
  } catch {
    // sessionStorage piena o non disponibile: ignora silenziosamente
  }
}

function clearAutosave(): void {
  sessionStorage.removeItem(AUTOSAVE_KEY);
  sessionStorage.removeItem(AUTOSAVE_FILENAME_KEY);
  sessionStorage.removeItem(AUTOSAVE_TIMESTAMP_KEY);
}

function loadAutosaveIfAvailable(): EditorState | null {
  const saved = sessionStorage.getItem(AUTOSAVE_KEY);
  if (!saved) return null;
  const filename =
    sessionStorage.getItem(AUTOSAVE_FILENAME_KEY) ?? "autosave.mark";
  const timestamp = sessionStorage.getItem(AUTOSAVE_TIMESTAMP_KEY);

  const when = timestamp
    ? new Date(timestamp).toLocaleTimeString("it-IT")
    : "ora sconosciuta";
  const ok = window.confirm(
    `Trovato un autosalvataggio del ${when} (file: ${filename}).\n\nRipristinare?`,
  );
  if (!ok) return null;

  try {
    const bundle = parseLevel(saved);
    return createStateFromBundle(bundle, filename);
  } catch (err) {
    // Un autosalvataggio che non si legge più (per esempio nel formato V4) non si butta in silenzio: si scarica
    // com'è, così il lavoro resta convertibile a mano.
    window.alert(
      `L'autosalvataggio non si può aprire (${String(err)}).\n\n` +
        "Lo scarico com'è come file, poi parto da un livello vuoto.",
    );
    downloadText(saved, filename.replace(/\.mark$/, "") + "-autosalvataggio.mark");
    clearAutosave();
    return null;
  }
}

function downloadText(text: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function renderLevelEditorPage(container: HTMLElement): void {
  if (isMobileDevice()) {
    container.innerHTML = `
<div class="editor-mobile-block">
    <h2>Level Editor</h2>
    <p>Il Level Editor richiede un mouse e uno schermo desktop (almeno 1024px).</p>
    <p>Aprilo da un computer.</p>
</div>`;
    return;
  }

  // Tenta ripristino autosave
  const state: EditorState = loadAutosaveIfAvailable() ?? createEmptyState();

  function replaceState(next: EditorState): void {
    state.grid = next.grid;
    state.currentAction = next.currentAction;
    state.selectedGround = next.selectedGround;
    state.selectedWall = next.selectedWall;
    state.selectedObject = next.selectedObject;
    state.hoveredCell = next.hoveredCell;
    state.lastSavedSnapshot = next.lastSavedSnapshot;
    state.currentFilename = next.currentFilename;
    state.singletonPlaced = next.singletonPlaced;
    state.currentWaypointGroup = next.currentWaypointGroup;
  }

  container.innerHTML = "";
  const page = document.createElement("div");
  page.className = "level-editor-page";
  container.appendChild(page);

  // Ref per il filtro dell'ambientazione: viene impostato dopo che la sidebar è creata
  let onAmbientazioneChangedRef: (ambientazioneId: number) => void = () => {};

  // Toolbar
  const { toolbar, setAutosaveStatus } = buildToolbar(
    state,
    // onNew
    async () => {
      if (!confirmIfDirty(state)) return;
      replaceState(createEmptyState());
      rebuildGrid();
      updateSingletonButtons(state);
      updateToolbar();
      onAmbientazioneChangedRef(state.grid.ambientazioneId);
    },
    // onOpen
    async () => {
      if (!confirmIfDirty(state)) return;
      const result = await openFile();
      if (!result) return;
      replaceState(result.state);
      rebuildGrid();
      updateSingletonButtons(state);
      updateToolbar();
      onAmbientazioneChangedRef(state.grid.ambientazioneId);
    },
    // onSave
    () => {
      saveFile(state);
      updateToolbar();
    },
    // onTestInGame
    () => {
      localStorage.setItem(PREVIEW_LOCAL_KEY, serializeMark(state.grid));
      const url = `${window.location.origin}${window.location.pathname}#/game/${PREVIEW_FOLDER}/0`;
      window.open(url, "_blank");
    },
    // onOpenGuidelines
    () => {
      window.location.hash = "#/level-editor/guidelines";
    },
    // onAmbientazioneChanged — muta lo state corrente (non quello catturato in buildToolbar)
    (ambientazioneId) => {
      state.grid.ambientazioneId = ambientazioneId;
      onAmbientazioneChangedRef(ambientazioneId);
    },
    // onFilenameChanged
    (name) => {
      state.currentFilename = name;
    },
    // onLevelNameChanged
    (name) => {
      state.grid.levelName = name;
    },
  );
  page.appendChild(toolbar);

  // Body: sidebar + canvas
  const body = document.createElement("div");
  body.className = "editor-body";
  page.appendChild(body);

  // Toast per azioni bloccate (Task 20)
  function showEditorToast(message: string): void {
    const existing = document.querySelector(".editor-toast");
    if (existing) existing.remove();
    const toast = document.createElement("div");
    toast.className = "editor-toast";
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  // Sidebar
  const {
    element: sidebarEl,
    updateSingletonButtons,
    switchToTab,
    updateAmbientazioneFilter,
    updatePreview,
  } = createSidebar(
    state,
    {
      onGroundSelected: (value) => {
        state.selectedGround = value;
        state.currentAction = EditorAction.Ground;
      },
      onWallSelected: (value) => {
        state.selectedWall = value;
        state.currentAction = EditorAction.Wall;
      },
      onObjectSelected: (value) => {
        if (value === TEXT_MODE_SENTINEL) {
          state.currentAction = EditorAction.Text;
          return;
        }
        state.selectedObject = value;
        const isEnemy = [5, 6, 7, 8, 10, 11].includes(value);
        state.currentAction = isEnemy
          ? EditorAction.Enemy
          : EditorAction.Object;
      },
      onActionChanged: (action) => {
        state.currentAction = action;
      },
    },
    { assetsRoot: AssetsRoot, initialAmbientazioneId: state.grid.ambientazioneId },
  );
  body.appendChild(sidebarEl);

  // Canvas scroll wrapper
  const canvasScroll = document.createElement("div");
  canvasScroll.className = "editor-canvas-scroll";
  body.appendChild(canvasScroll);

  // Griglia
  let cellElements: HTMLElement[][] = [];

  function rebuildGrid(): void {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
    cellElements = renderGrid(canvasScroll, state);
    const gridEl = canvasScroll.querySelector<HTMLElement>(".editor-grid")!;
    cleanup = attachInteraction(
      gridEl,
      state,
      (col, row) => {
        const el = cellElements[col]?.[row];
        if (el) {
          updateCell(el, state.grid.grid[col]?.[row] ?? null);
        }
        updateDirtyIndicator();
      },
      updateSingletonButtons,
      switchToTab,
      showEditorToast,
    );
  }

  function updateDirtyIndicator(): void {
    const indicator = toolbar.querySelector<HTMLElement>(".dirty-indicator");
    if (indicator) {
      indicator.textContent = isDirty(state) ? "●" : "";
    }
  }

  function updateToolbar(): void {
    const nameInput =
      toolbar.querySelector<HTMLInputElement>(".toolbar-levelname");
    if (nameInput) nameInput.value = state.grid.levelName;

    const filenameInput =
      toolbar.querySelector<HTMLInputElement>(".toolbar-filename");
    if (filenameInput) filenameInput.value = state.currentFilename;

    const indicator = toolbar.querySelector<HTMLElement>(".dirty-indicator");
    if (indicator) indicator.textContent = isDirty(state) ? "●" : "";

    const ambientazioneInput = toolbar.querySelector<HTMLInputElement>(".toolbar-ambientazione");
    if (ambientazioneInput) ambientazioneInput.value = String(state.grid.ambientazioneId);

  }

  rebuildGrid();

  // Collega il ref ora che la sidebar è pronta (Task 17)
  onAmbientazioneChangedRef = (ambientazioneId) => {
    updateAmbientazioneFilter(getAmbientazioneAvailability(ambientazioneId));
    updatePreview(ambientazioneId);
  };

  // Applica il filtro dell'ambientazione iniziale
  updateAmbientazioneFilter(getAmbientazioneAvailability(state.grid.ambientazioneId));

  // Autosave ogni 30s
  autosaveInterval = setInterval(() => {
    saveToAutosave(state);
    setAutosaveStatus(`Autosalvataggio: ${formatTime(new Date())}`);
  }, AUTOSAVE_INTERVAL_MS);
}

// ---------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------

function buildToolbar(
  state: EditorState,
  onNew: () => void,
  onOpen: () => void,
  onSave: () => void,
  onTestInGame: () => void,
  onOpenGuidelines: () => void,
  onAmbientazioneChanged: (ambientazioneId: number) => void,
  onFilenameChanged: (name: string) => void,
  onLevelNameChanged: (name: string) => void,
): { toolbar: HTMLElement; setAutosaveStatus: (msg: string) => void } {
  const toolbar = document.createElement("div");
  toolbar.className = "editor-toolbar";

  // Bottoni file
  const btnMenu = makeBtn("Menu");
  btnMenu.title = "Torna al menu del gioco";
  btnMenu.addEventListener("click", () => {
    if (confirmIfDirty(state)) window.location.hash = "#/";
  });
  toolbar.appendChild(btnMenu);
  toolbar.appendChild(makeSep());

  const btnNew = makeBtn("Nuovo", "danger");
  const btnOpen = makeBtn("Apri");
  const btnSave = makeBtn("Salva");

  btnNew.addEventListener("click", () => void onNew());
  btnOpen.addEventListener("click", () => void onOpen());
  btnSave.addEventListener("click", onSave);

  toolbar.appendChild(btnNew);
  toolbar.appendChild(btnOpen);
  toolbar.appendChild(btnSave);

  // Dirty indicator
  const dirty = document.createElement("span");
  dirty.className = "dirty-indicator";
  dirty.title = "Modifiche non salvate";
  toolbar.appendChild(dirty);

  toolbar.appendChild(makeSep());

  // Nome livello
  const lbName = document.createElement("label");
  lbName.textContent = "Nome:";
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "toolbar-levelname";
  nameInput.placeholder = "Nome del livello";
  nameInput.value = state.grid.levelName;
  nameInput.addEventListener("change", () => {
    onLevelNameChanged(nameInput.value);
  });
  toolbar.appendChild(lbName);
  toolbar.appendChild(nameInput);

  toolbar.appendChild(makeSep());

  // Nome file
  const lbFile = document.createElement("label");
  lbFile.textContent = "File:";
  const filenameInput = document.createElement("input");
  filenameInput.type = "text";
  filenameInput.className = "toolbar-filename";
  filenameInput.value = state.currentFilename;
  filenameInput.addEventListener("change", () => {
    onFilenameChanged(filenameInput.value);
  });
  toolbar.appendChild(lbFile);
  toolbar.appendChild(filenameInput);

  toolbar.appendChild(makeSep());

  // Ambientazione
  const lbAmbientazione = document.createElement("label");
  lbAmbientazione.textContent = "Ambientazione:";
  const ambientazioneInput = document.createElement("input");
  ambientazioneInput.type = "number";
  ambientazioneInput.className = "toolbar-ambientazione";
  ambientazioneInput.min = String(Math.min(...AMBIENTAZIONE_IDS));
  ambientazioneInput.max = String(Math.max(...AMBIENTAZIONE_IDS));
  ambientazioneInput.value = String(state.grid.ambientazioneId);
  ambientazioneInput.addEventListener("change", () => {
    const v = parseInt(ambientazioneInput.value, 10);
    if (AMBIENTAZIONE_IDS.includes(v)) {
      onAmbientazioneChanged(v);
    }
  });
  toolbar.appendChild(lbAmbientazione);
  toolbar.appendChild(ambientazioneInput);

  toolbar.appendChild(makeSep());

  // Pulsante "Testa in gioco"
  const btnTest = makeBtn("Testa in gioco", "primary");
  btnTest.title = "Salva in sessionStorage e avvia il livello nel gioco";
  btnTest.addEventListener("click", onTestInGame);
  toolbar.appendChild(btnTest);

  const btnGuidelines = makeBtn("Linee guida");
  btnGuidelines.title = "Apri le linee guida di level design";
  btnGuidelines.addEventListener("click", onOpenGuidelines);
  toolbar.appendChild(btnGuidelines);

  toolbar.appendChild(makeSep());

  // Autosave status
  const autosaveStatus = document.createElement("span");
  autosaveStatus.className = "autosave-status";
  autosaveStatus.textContent = "Autosalvataggio: mai";
  toolbar.appendChild(autosaveStatus);

  toolbar.appendChild(makeSep());

  // Shortcut help
  const help = document.createElement("span");
  help.style.color = "#666";
  help.style.fontSize = "11px";
  help.textContent =
    "F=Terra  W=Muro  D=NoMuro  C=Cancella  R=Fill  ↑↓←→=Muro lato (wall mode)";
  toolbar.appendChild(help);

  function setAutosaveStatus(msg: string): void {
    autosaveStatus.textContent = msg;
  }

  return { toolbar, setAutosaveStatus };
}

function makeBtn(text: string, extraClass?: string): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.className = "btn" + (extraClass ? ` ${extraClass}` : "");
  btn.textContent = text;
  return btn;
}

function makeSep(): HTMLElement {
  const sep = document.createElement("span");
  sep.className = "toolbar-sep";
  return sep;
}

// ---------------------------------------------------------------------------
// Leave hook (chiamato dal router)
// ---------------------------------------------------------------------------

export function destroyLevelEditor(): void {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
  if (autosaveInterval !== null) {
    clearInterval(autosaveInterval);
    autosaveInterval = null;
  }
}

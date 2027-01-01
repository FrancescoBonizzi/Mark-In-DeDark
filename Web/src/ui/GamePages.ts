import { SoundManagerInstance } from "../services/SoundInstance";
import { volumeEntry } from "./volumeEntry";
import { memoryElement } from "./memoryText";
import type { RuleCard } from "./ruleCards";
import { AssetsRoot } from "../assets/constants";
import { chooseWithPointer, keepChoice, moveChoice } from "./menuKeys";

export interface DiaryEntry {
  text: string;
  /** Un ricordo segreto: nel diario sta in fondo, con le parole del fratello in azzurro. */
  isMemory: boolean;
}

export interface GamePagesOptions {
  levelName: string;
  /** Quanti ricordi segreti ci sono nel livello. */
  memoryCount: number;
  /** Una pagina si è aperta o si è chiusa l'ultima: il gioco si ferma o riparte. */
  onPauseChange: (paused: boolean) => void;
  /** Il diario è stato aperto: ciò che c'era di nuovo è letto. */
  onDiaryOpen: () => void;
  onRestart: () => void;
  onExit: () => void;
}

type Page = "pausa" | "diario" | "regola";

function element(className: string, text = ""): HTMLElement {
  const el = document.createElement("div");
  el.className = className;
  el.textContent = text;
  return el;
}

export function ruleImageUrl(rule: RuleCard): string {
  return `${AssetsRoot}assets/images/regole/${rule.image}.webp`;
}

export function keycap(key: string, label: string): HTMLElement {
  const el = element("tasto");
  const cap = document.createElement("kbd");
  cap.textContent = key;
  el.append(cap, label);
  return el;
}

/** Le pagine che fermano il gioco: la pausa (Esc), il diario (T) e la regola nuova, prima di cominciare. Ne è aperta al massimo una. */
export class GamePages {
  private readonly _parent: HTMLElement;
  private readonly _options: GamePagesOptions;
  private readonly _diary: DiaryEntry[] = [];
  private _page: Page | null = null;
  private _pageEl: HTMLElement | null = null;
  private _enabled = true;
  private _rule: RuleCard | null = null;

  constructor(parent: HTMLElement, options: GamePagesOptions) {
    this._parent = parent;
    this._options = options;
    document.addEventListener("keydown", this._onKeyDown);
  }

  /** Si sta giocando: nessuna pagina aperta, e la partita non è finita. */
  get isPlaying(): boolean {
    return this._enabled && !this._page;
  }

  addToDiary(entry: DiaryEntry): void {
    this._diary.push(entry);
  }

  /** La regola nuova del livello: la partita comincia quando la si chiude. */
  showRule(rule: RuleCard): void {
    this._rule = rule;
    this._show("regola", true);
  }

  /** Apre la pausa senza che l'abbia chiesta chi gioca. In silenzio: è già altrove. */
  pause(): void {
    if (this._enabled && !this._page) this._show("pausa", true);
  }

  /** A partita finita Esc e T non fermano più niente. */
  disable(): void {
    this._enabled = false;
  }

  private readonly _onKeyDown = (e: KeyboardEvent): void => {
    if (!this._enabled || e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (this._page === "pausa" && (key === "arrowup" || key === "arrowdown")) {
      e.preventDefault();
      moveChoice(this._pageEl!, key === "arrowdown" ? 1 : -1);
      return;
    }
    if (e.repeat) return;
    if (key === "escape") {
      this._show(this._page ? null : "pausa");
    } else if (key === "t" && this._page !== "pausa") {
      this._show(this._page ? null : "diario");
    }
  };

  private _show(page: Page | null, silent = false): void {
    const previous = this._page;
    const wasPaused = previous !== null;
    this._pageEl?.remove();
    this._pageEl = null;
    this._page = page;
    if (page) {
      this._pageEl = page === "pausa" ? this._buildPause() : page === "regola" ? this._buildRule(this._rule!) : this._buildDiary();
      this._parent.appendChild(this._pageEl);
      if (page === "diario") this._options.onDiaryOpen();
      (this._pageEl.querySelector("button") ?? this._pageEl.querySelector<HTMLElement>("[tabindex]"))?.focus();
    }
    const before = previous === "diario" ? "diaryClose" : "menuBack";
    if (!silent) SoundManagerInstance.play(page === null ? before : page === "diario" ? "diaryOpen" : "menuSelect");
    if (wasPaused !== (page !== null)) this._options.onPauseChange(page !== null);
  }

  private _buildPause(): HTMLElement {
    const page = element("pagina pagina--pausa");
    page.append(element("pagina__titolo", "Pausa"));
    keepChoice(page);
    const resume = () => this._show(null);
    const entry = (label: string, action: () => void) => {
      const button = document.createElement("button");
      button.className = "pagina__voce";
      button.textContent = label;
      button.addEventListener("click", action);
      return button;
    };
    const volume = volumeEntry("pagina__voce", page);
    const entries = [
      entry("Riprendi", resume),
      entry("Ricomincia il livello", this._options.onRestart),
      volume,
      entry("Torna al menu", this._options.onExit),
    ];
    for (const button of entries) {
      if (button !== entries[0]) button.addEventListener("click", () => SoundManagerInstance.play("menuSelect"), true);
      chooseWithPointer(button);
      page.append(button);
    }
    const keys = element("pagina__tasti");
    keys.append(keycap("↑ ↓", "scegli"), keycap("Invio", "apri"), keycap("← →", "volume"), keycap("Esc", "riprendi"));
    page.append(keys);
    return page;
  }

  private _buildRule(rule: RuleCard): HTMLElement {
    const page = element("pagina pagina--regola");
    keepChoice(page);
    const image = document.createElement("img");
    image.className = "regola__tavola";
    image.src = ruleImageUrl(rule);
    image.alt = "";
    const steps = element("regola__passi");
    for (const step of rule.steps) steps.append(element("regola__passo", step));
    const start = document.createElement("button");
    start.className = "pagina__voce";
    start.textContent = "Comincia";
    start.addEventListener("click", () => this._show(null));
    // L'Invio ancora premuto dalla pagina di prima la chiuderebbe senza averla letta.
    start.addEventListener("keydown", (e) => {
      if (e.repeat) e.preventDefault();
    });
    page.append(element("regola__titolo", rule.title), image, steps, start);
    return page;
  }

  private _buildDiary(): HTMLElement {
    const page = element("pagina");
    const foglio = element("diario");
    const testi = element("diario__testi");
    testi.tabIndex = 0; // le frecce scorrono un diario lungo
    const normali = this._diary.filter((e) => !e.isMemory);
    const ricordi = this._diary.filter((e) => e.isMemory);
    for (const e of normali) testi.append(element("diario__testo", e.text));
    if (this._diary.length === 0) testi.append(element("diario__testo diario__testo--vuoto", "Ancora niente da ricordare."));
    for (const e of ricordi) testi.append(memoryElement("div", "diario__testo", e.text));
    const mancano = this._options.memoryCount - ricordi.length;
    if (mancano > 0) {
      testi.append(element(
        "diario__testo diario__testo--vuoto",
        mancano === 1 ? "· · · · ·  un ricordo ancora da trovare" : `· · · · ·  ${mancano} ricordi ancora da trovare`,
      ));
    }
    const piede = element("diario__piede");
    piede.append(keycap("T", "chiudi"));
    foglio.append(element("diario__titolo", this._options.levelName), testi, piede);
    page.append(foglio);
    return page;
  }

  destroy(): void {
    document.removeEventListener("keydown", this._onKeyDown);
    this._pageEl?.remove();
  }
}

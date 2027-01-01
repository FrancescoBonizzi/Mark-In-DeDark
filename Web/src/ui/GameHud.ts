import type { Texture } from "pixi.js";
import type { GameCell } from "../grid/GameCell";
import { SoundManagerInstance } from "../services/SoundInstance";
import { GamePages, keycap, type GamePagesOptions } from "./GamePages";
import type { RuleCard } from "./ruleCards";
import { GameTexts } from "./GameTexts";
import { TextBox } from "./TextBox";

/** La riga dei tasti è piena all'inizio, poi si smorza: resta leggibile per chi la cerca. */
const KEYS_BRIGHT_MS = 9000;
/** R va tenuto giù: è accanto alla T del diario, e per sbaglio farebbe perdere il livello. Anche in `.tasto--premuto` (styles.css). */
const RESTART_HOLD_MS = 500;

export interface LevelTitle {
  /** Il luogo; vuoto se il nome del livello lo dice già. */
  place: string;
  name: string;
}

export interface GameHudOptions extends Omit<GamePagesOptions, "onDiaryOpen"> {
  candleIcon: Texture;
  keyIcon: Texture;
  /** Ciò che c'è nel livello: di una candela che non c'è non si parla. */
  hasCandles: boolean;
  hasKey: boolean;
  isDaylight: boolean;
}

/** Il disegno di uno sprite dell'atlas, senza il vuoto attorno, a un pixel per pixel di gioco. */
function iconFromTexture(texture: Texture): HTMLCanvasElement {
  const { x, y, width, height } = texture.frame;
  const r = texture.source.resolution;
  const w = Math.round(width * r);
  const h = Math.round(height * r);
  const full = document.createElement("canvas");
  full.width = w;
  full.height = h;
  const ctx = full.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(texture.source.resource as CanvasImageSource, Math.round(x * r), Math.round(y * r), w, h, 0, 0, w, h);
  const alpha = ctx.getImageData(0, 0, w, h).data;
  let left = w, right = -1, top = h, bottom = -1;
  for (let i = 0; i < w * h; i++) {
    if (alpha[i * 4 + 3] === 0) continue;
    left = Math.min(left, i % w);
    right = Math.max(right, i % w);
    top = Math.min(top, Math.floor(i / w));
    bottom = Math.max(bottom, Math.floor(i / w));
  }
  const icon = document.createElement("canvas");
  icon.width = right - left + 1;
  icon.height = bottom - top + 1;
  icon.getContext("2d")!.drawImage(full, -left, -top);
  icon.className = "hud-icona";
  // Le misure in pixel di gioco le ingrandisce il CSS, come il resto dell'interfaccia (`--px`).
  icon.style.setProperty("--w", String(icon.width));
  icon.style.setProperty("--h", String(icon.height));
  return icon;
}

/** Fa partire da capo l'animazione di un'icona, anche se la precedente non è finita. */
function play(slot: HTMLElement, animation: "hud-voce--trovata" | "hud-voce--manca"): void {
  slot.classList.remove("hud-voce--trovata", "hud-voce--manca");
  void slot.offsetWidth; // senza ricalcolo il browser non si accorge che la classe è stata tolta
  slot.classList.add(animation);
}

function element(id: string): HTMLElement {
  const el = document.createElement("div");
  el.id = id;
  return el;
}

/**
 * L'interfaccia sopra il gioco: candele e chiave in alto, riga dei tasti in basso, testi di Mark e le due pagine che
 * fermano tutto (`GamePages`). Ciò che succede lo dicono le icone, senza scritte: guizzano per ciò che si è trovato e
 * tremano per ciò che manca. Sta in un riquadro grande come la canvas, e si misura in pixel di gioco
 * (`--px`, da `resize()` in gamebootstrap), così ha la stessa proporzione in ogni finestra.
 */
export class GameHud {
  private readonly _parent: HTMLElement;
  private readonly _options: GameHudOptions;
  private readonly _icons = element("game-hud");
  private readonly _candleSlot = document.createElement("span");
  private readonly _candleCount = document.createElement("span");
  private readonly _keySlot = document.createElement("span");
  private readonly _keys = element("hud-tasti");
  private readonly _diaryKey: HTMLElement;
  private readonly _restartKey = keycap("R", "ricomincia");
  /** Accanto a Mark fermo sulla sua candela: il tasto che la riprende. */
  private readonly _takeBackHint = keycap("Spazio", "riprendi");
  private _restartTimer: number | null = null;
  private _isLevelFinished = false;
  private readonly _textBox = new TextBox();
  private readonly _pages: GamePages;
  /** Le celle il cui testo Mark ha già pensato in questa partita. */
  private readonly _thought = new Set<GameCell>();
  private _elapsedMs = 0;
  private _hasKey = false;
  private _gameOverEl: HTMLElement | null = null;
  private _gameOverKeys: HTMLElement | null = null;
  /** Uscendo al sole dopo venti livelli al buio, per un momento non si vede niente. */
  private _glare: HTMLElement | null = null;
  private _title: HTMLElement | null = null;

  constructor(parent: HTMLElement, options: GameHudOptions) {
    this._parent = parent;
    this._options = options;

    this._candleSlot.className = "hud-voce";
    this._candleSlot.append(iconFromTexture(options.candleIcon), this._candleCount);
    this._keySlot.className = "hud-voce";
    this._keySlot.append(iconFromTexture(options.keyIcon));
    if (options.hasCandles) this._icons.append(this._candleSlot);
    if (options.hasKey) this._icons.append(this._keySlot);

    this._diaryKey = keycap("T", "diario");
    this._keys.append(keycap("Frecce", "muovi"));
    if (options.hasCandles) this._keys.append(keycap("Spazio", "candela"));
    this._keys.append(this._diaryKey, this._restartKey, keycap("Esc", "pausa"));
    this._restartKey.classList.add("tasto--acceso");
    this._takeBackHint.classList.add("hud-riprendi");
    this._takeBackHint.hidden = true;

    parent.append(this._icons, this._keys, this._takeBackHint, this._textBox.el);
    document.addEventListener("keydown", this._onRestartKeyDown);
    document.addEventListener("keyup", this._onRestartKeyUp);
    window.addEventListener("blur", this._releaseRestart);
    if (options.isDaylight) {
      this._keys.classList.add("hud-tasti--giorno");
      this._icons.classList.add("game-hud--giorno");
      this._glare = element("hud-abbaglio");
      this._glare.addEventListener("animationend", () => this._glare?.remove());
      parent.append(this._glare);
    }

    this._pages = new GamePages(parent, {
      ...options,
      onDiaryOpen: () => this._diaryKey.classList.remove("tasto--nuovo"),
    });
  }

  /** Il titolo del livello, all'inizio: compare in alto e sfuma da solo, mentre si gioca già. */
  showTitle({ place, name }: LevelTitle): void {
    const el = element("hud-titolo");
    // Al sole aspetta che l'abbaglio passi, o non si leggerebbe.
    if (this._options.isDaylight) el.classList.add("hud-titolo--giorno");
    const nameEl = document.createElement("div");
    nameEl.textContent = name;
    if (place) {
      const placeEl = document.createElement("small");
      placeEl.textContent = place;
      el.append(placeEl);
    }
    el.append(nameEl);
    el.addEventListener("animationend", () => el.remove());
    this._parent.append(el);
    this._title = el;
  }

  /** La regola nuova del livello, prima di cominciare. */
  showRule(rule: RuleCard): void {
    this._pages.showRule(rule);
  }

  /** Un ricordo trovato in una partita di prima: è già nel diario. */
  addKnownMemory(text: string): void {
    this._pages.addToDiary({ text, isMemory: true });
  }

  update(candlesLeft: number, hasKey: boolean): void {
    const count = String(candlesLeft);
    if (this._candleCount.textContent !== count) this._candleCount.textContent = count;
    if (hasKey && !this._hasKey) {
      play(this._keySlot, "hud-voce--trovata");
      // Con la chiave in mano, «ci vuole una chiave» non è più vero.
      this._textBox.remove(GameTexts.closedDoor);
    }
    this._hasKey = hasKey;
    this._candleSlot.classList.toggle("hud-voce--spenta", candlesLeft === 0);
    this._keySlot.classList.toggle("hud-voce--spenta", !hasKey);
  }

  /** Mark ha raccolto delle candele: quante, sale accanto all'icona e svanisce. */
  foundCandles(count: number): void {
    play(this._candleSlot, "hud-voce--trovata");
    const el = document.createElement("span");
    el.className = "hud-aggiunta";
    el.textContent = `+${count}`;
    el.addEventListener("animationend", () => el.remove());
    this._candleSlot.append(el);
  }

  /** Mark vuole posare una candela e non ne ha. */
  noCandles(): void {
    play(this._candleSlot, "hud-voce--manca");
  }

  /** Dove mostrare il tasto che riprende la candela, in pixel di gioco dall'angolo dello schermo; null se non c'è niente da riprendere. */
  showTakeBack(at: { x: number; y: number } | null): void {
    this._takeBackHint.hidden = !at;
    if (!at) return;
    this._takeBackHint.style.setProperty("--x", String(Math.round(at.x)));
    this._takeBackHint.style.setProperty("--y", String(Math.round(at.y)));
  }

  /** Sempre: anche in pausa, mentre Mark muore e a partita persa. Non prima di cominciare, né a livello finito. */
  private get _canRestart(): boolean {
    return !this._isLevelFinished && !this._pages.isRuleOpen;
  }

  private readonly _onRestartKeyDown = (e: KeyboardEvent): void => {
    if (e.key.toLowerCase() !== "r" || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !this._canRestart) return;
    this._releaseRestart();
    this._restartKey.classList.add("tasto--premuto");
    this._restartTimer = window.setTimeout(() => {
      this._releaseRestart();
      // Nel frattempo Mark può essere uscito.
      if (!this._canRestart) return;
      if (this._gameOverEl) {
        this._leaveGameOver(this._options.onRestart);
        return;
      }
      SoundManagerInstance.play("menuSelect");
      this._options.onRestart();
    }, RESTART_HOLD_MS);
  };

  private readonly _onRestartKeyUp = (e: KeyboardEvent): void => {
    if (e.key.toLowerCase() === "r") this._releaseRestart();
  };

  private readonly _releaseRestart = (): void => {
    if (this._restartTimer !== null) window.clearTimeout(this._restartTimer);
    this._restartTimer = null;
    this._restartKey.classList.remove("tasto--premuto");
  };

  /**
   * Mark è all'uscita senza chiave: lo dice anche a parole, perché chi gioca poco non lo capirebbe dall'icona. Non è
   * storia: non va nel diario, e lo ripete ogni volta.
   */
  noKey(): void {
    play(this._keySlot, "hud-voce--manca");
    this._textBox.show(GameTexts.closedDoor);
  }

  /** Un pensiero di Mark che nasce da ciò che succede e non da una cella. Non è storia: non va nel diario. */
  think(text: string): void {
    SoundManagerInstance.play("textAppears");
    this._textBox.show(text);
  }

  /** Tempo che passa in partita: i testi si leggono e la riga dei tasti si smorza. */
  tick(deltaMs: number): void {
    this._elapsedMs += deltaMs;
    this._keys.classList.toggle("hud-tasti--smorzata", this._elapsedMs > KEYS_BRIGHT_MS);
    this._textBox.tick(deltaMs);
  }

  /** Mark è su una cella con un testo: lo pensa la prima volta che ci passa, poi lo si rilegge nel diario. */
  onCellText(cell: GameCell, text: string, isMemory: boolean): void {
    if (!this._thought.has(cell)) {
      this._thought.add(cell);
      SoundManagerInstance.play(isMemory ? "memoryFound" : "textAppears");
      this._textBox.show(text, isMemory);
      this._pages.addToDiary({ text, isMemory });
      this._diaryKey.classList.add("tasto--nuovo");
    }
    this._textBox.hold(text);
  }

  /** La scritta del game over, grande al centro sopra Mark, e sotto ciò che serve sapere per il prossimo tentativo. Da qui si riprova. */
  showGameOver(text: string, reason: string): void {
    if (this._gameOverEl) return;
    const el = document.createElement("div");
    el.className = "hud-game-over";
    el.textContent = text;
    const line = document.createElement("div");
    line.className = "hud-game-over__motivo";
    line.textContent = reason;
    el.append(line);
    const keys = document.createElement("div");
    keys.className = "hud-game-over__tasti";
    for (const [key, label, action] of [
      ["Invio", "riprova", this._options.onRestart],
      ["Esc", "menu", this._options.onExit],
    ] as const) {
      const cap = keycap(key, label);
      cap.addEventListener("click", () => this._leaveGameOver(action));
      keys.append(cap);
    }
    this._parent.append(el, keys);
    this._gameOverEl = el;
    this._gameOverKeys = keys;
    document.addEventListener("keydown", this._onGameOverKey);
    // Il frame dopo, così la transizione parte da opacità 0
    requestAnimationFrame(() => el.classList.add("visible"));
  }

  private readonly _onGameOverKey = (e: KeyboardEvent): void => {
    // Un tasto ancora premuto dalla partita non è una risposta.
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Enter") this._leaveGameOver(this._options.onRestart);
    else if (e.key === "Escape") this._leaveGameOver(this._options.onExit);
  };

  /** Una volta sola: la partita nuova ci mette un momento a cominciare. */
  private _leaveGameOver(action: () => void): void {
    if (!this._gameOverKeys) return;
    this._gameOverKeys.remove();
    this._gameOverKeys = null;
    document.removeEventListener("keydown", this._onGameOverKey);
    SoundManagerInstance.play("menuSelect");
    action();
  }

  /** Chi gioca se n'è andato: la partita lo aspetta in pausa, se non è finita e non era già ferma. */
  pause(): void {
    this._pages.pause();
  }

  /** A partita finita non si mette più in pausa. */
  disablePages(): void {
    this._pages.disable();
  }

  /** Mark è uscito: non si torna più indietro. */
  levelFinished(): void {
    this._isLevelFinished = true;
    this.disablePages();
  }

  destroy(): void {
    this._pages.destroy();
    this._releaseRestart();
    document.removeEventListener("keydown", this._onRestartKeyDown);
    document.removeEventListener("keyup", this._onRestartKeyUp);
    window.removeEventListener("blur", this._releaseRestart);
    document.removeEventListener("keydown", this._onGameOverKey);
    for (const el of [this._icons, this._keys, this._takeBackHint, this._textBox.el, this._gameOverEl, this._gameOverKeys, this._glare, this._title]) el?.remove();
  }
}

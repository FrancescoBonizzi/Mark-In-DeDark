import type { Texture } from "pixi.js";
import { GamePages, keycap, type GamePagesOptions } from "./GamePages";
import { GameTexts } from "./GameTexts";

/** Tempo per leggere un testo, da quando compare: chi va avanti senza fermarsi lo legge lo stesso. */
const READ_BASE_MS = 1500;
const READ_PER_CHAR_MS = 50;
/**
 * Celle vicine portano spesso le parti di una frase: restano una sopra l'altra. Oltre queste un testo aspetta che se ne
 * liberi una, così nessuno sparisce prima del suo tempo.
 */
const MAX_LINES = 3;
/** La riga dei tasti è piena all'inizio, poi si smorza: resta leggibile per chi la cerca. */
const KEYS_BRIGHT_MS = 9000;

export interface GameHudOptions extends Omit<GamePagesOptions, "onDiaryOpen"> {
  candleIcon: Texture;
  keyIcon: Texture;
  /** Ciò che c'è nel livello: di una candela o di una porta che non ci sono non si parla. */
  hasCandles: boolean;
  hasKey: boolean;
  hasDoors: boolean;
}

interface TextLine {
  el: HTMLElement;
  text: string;
  leftMs: number;
  /** È a schermo: ci resta finché non scade, anche se un testo più vecchio torna sopra di lui. */
  shown: boolean;
  /** Mark era sulla sua cella nell'ultimo fotogramma. */
  onCell: boolean;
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
  private readonly _icons = element("game-hud");
  private readonly _candleSlot = document.createElement("span");
  private readonly _candleCount = document.createElement("span");
  private readonly _keySlot = document.createElement("span");
  private readonly _keys = element("hud-tasti");
  private readonly _diaryKey: HTMLElement;
  private readonly _textBox = element("hud-testo");
  private readonly _pages: GamePages;
  private _lines: TextLine[] = [];
  /** I testi nell'ordine in cui Mark li ha letti la prima volta. */
  private _readOrder: string[] = [];
  private _elapsedMs = 0;
  private _candles = 0;
  private _hasKey = false;
  private _gameOverEl: HTMLElement | null = null;

  constructor(parent: HTMLElement, options: GameHudOptions) {
    this._parent = parent;

    this._candleSlot.className = "hud-voce";
    this._candleSlot.append(iconFromTexture(options.candleIcon), this._candleCount);
    this._keySlot.className = "hud-voce";
    this._keySlot.append(iconFromTexture(options.keyIcon));
    if (options.hasCandles) this._icons.append(this._candleSlot);
    if (options.hasKey) this._icons.append(this._keySlot);

    this._diaryKey = keycap("T", "diario");
    this._keys.append(keycap("Frecce", "muovi"));
    if (options.hasCandles) this._keys.append(keycap("Spazio", "candela"));
    if (options.hasDoors) this._keys.append(keycap("E", "porta"));
    this._keys.append(this._diaryKey, keycap("Esc", "pausa"));

    this._textBox.hidden = true;
    parent.append(this._icons, this._keys, this._textBox);

    this._pages = new GamePages(parent, {
      ...options,
      onDiaryOpen: () => this._diaryKey.classList.remove("tasto--nuovo"),
    });
  }

  update(candlesLeft: number, hasKey: boolean): void {
    const count = String(candlesLeft);
    if (this._candleCount.textContent !== count) this._candleCount.textContent = count;
    if (candlesLeft > this._candles) this._showFound(candlesLeft - this._candles);
    if (hasKey && !this._hasKey) {
      play(this._keySlot, "hud-voce--trovata");
      // Con la chiave in mano, «ci vuole una chiave» non è più vero.
      this._lines.find((l) => l.text === GameTexts.closedDoor)?.el.remove();
      this._dropRemovedLines();
    }
    this._candles = candlesLeft;
    this._hasKey = hasKey;
    this._candleSlot.classList.toggle("hud-voce--spenta", candlesLeft === 0);
    this._keySlot.classList.toggle("hud-voce--spenta", !hasKey);
  }

  /** Quante candele si sono appena raccolte: il numero sale accanto all'icona e svanisce. */
  private _showFound(count: number): void {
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

  /** Mark è all'uscita senza chiave: lo dice anche a parole, perché chi gioca poco non lo capirebbe dall'icona. */
  noKey(): void {
    play(this._keySlot, "hud-voce--manca");
    this._showRemark(GameTexts.closedDoor);
  }

  /** Tempo che passa in partita: i testi scadono e la riga dei tasti si smorza. */
  tick(deltaMs: number): void {
    this._elapsedMs += deltaMs;
    this._keys.classList.toggle("hud-tasti--smorzata", this._elapsedMs > KEYS_BRIGHT_MS);
    for (const line of this._lines.filter((l) => l.shown)) {
      line.leftMs -= deltaMs;
      if (line.leftMs <= 0 && !line.onCell) line.el.remove();
      line.onCell = false;
    }
    this._dropRemovedLines();
  }

  private _dropRemovedLines(): void {
    this._lines = this._lines.filter((l) => l.el.isConnected);
    this._layoutLines();
  }

  /** Il testo della cella in cui Mark si trova. Va chiamato a ogni fotogramma: finché lui è lì, il testo non scade. */
  showCellText(text: string, isMemory: boolean): void {
    const shown = this._lines.find((l) => l.text === text);
    if (shown) {
      shown.onCell = true;
      return;
    }
    if (!this._readOrder.includes(text)) this._readOrder.push(text);
    this._addLine(text, isMemory);
  }

  /** Un commento di Mark su ciò che succede: non è storia, quindi non va nel diario e sta sempre dopo gli altri testi. */
  private _showRemark(text: string): void {
    if (this._lines.some((l) => l.text === text)) return;
    this._readOrder = [...this._readOrder.filter((t) => t !== text), text];
    this._addLine(text, false);
  }

  private _addLine(text: string, isMemory: boolean): void {
    const el = document.createElement("div");
    el.textContent = text;
    if (isMemory) el.className = "hud-testo__ricordo";
    // Chi torna indietro ritrova il testo al suo posto, sopra quelli letti dopo: in fondo la storia si leggerebbe a rovescio.
    const order = this._readOrder.indexOf(text);
    const next = this._lines.findIndex((l) => this._readOrder.indexOf(l.text) > order);
    const at = next < 0 ? this._lines.length : next;
    this._textBox.insertBefore(el, this._lines[at]?.el ?? null);
    this._lines.splice(at, 0, { el, text, leftMs: READ_BASE_MS + READ_PER_CHAR_MS * text.length, shown: false, onCell: true });
    this._layoutLines();
  }

  private _layoutLines(): void {
    let free = MAX_LINES - this._lines.filter((l) => l.shown).length;
    for (const line of this._lines) {
      if (!line.shown && free > 0) {
        line.shown = true;
        free--;
      }
      line.el.hidden = !line.shown;
    }
    this._textBox.hidden = this._lines.length === 0;
  }

  addToDiary(text: string, isMemory: boolean): void {
    this._pages.addToDiary({ text, isMemory });
    this._diaryKey.classList.add("tasto--nuovo");
  }

  /** La scritta del game over, grande al centro sopra Mark. */
  showGameOver(text: string): void {
    if (this._gameOverEl) return;
    const el = document.createElement("div");
    el.className = "hud-game-over";
    el.textContent = text;
    this._parent.append(el);
    this._gameOverEl = el;
    // Il frame dopo, così la transizione parte da opacità 0
    requestAnimationFrame(() => el.classList.add("visible"));
  }

  /** A partita finita non si mette più in pausa. */
  disablePages(): void {
    this._pages.disable();
  }

  destroy(): void {
    this._pages.destroy();
    for (const el of [this._icons, this._keys, this._textBox, this._gameOverEl]) el?.remove();
  }
}

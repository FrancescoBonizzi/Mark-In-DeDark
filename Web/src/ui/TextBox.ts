import { memoryElement } from "./memoryText";

/** Il tempo per accorgersi del riquadro, e quello per leggere: chi va avanti senza fermarsi lo legge lo stesso. */
const NOTICE_MS = 1500;
const READ_PER_CHAR_MS = 50;
/** Oltre queste righe un testo aspetta che la più vecchia sia stata letta, e ne prende il posto. */
const MAX_LINES = 3;

interface TextLine {
  el: HTMLElement;
  text: string;
  /** Tempo di lettura che manca. */
  leftMs: number;
}

/**
 * Il riquadro dei testi di Mark. È un pensiero solo: celle vicine portano spesso le parti di una frase, quindi finché è
 * aperto i testi nuovi si aggiungono sotto, e quando sono stati letti tutti si chiude in una volta. Il tempo passa per
 * un testo alla volta, dall'alto, come si legge.
 */
export class TextBox {
  readonly el = document.createElement("div");
  private _lines: TextLine[] = [];
  private _held = false;

  constructor() {
    this.el.id = "hud-testo";
    this.el.hidden = true;
  }

  /** Aggiunge un testo in fondo. Se c'è già, gli ridà il suo tempo. */
  show(text: string, isMemory = false): void {
    const readMs = READ_PER_CHAR_MS * text.length;
    const present = this._lines.find((l) => l.text === text);
    if (present) {
      present.leftMs = NOTICE_MS + readMs;
      return;
    }
    const el = isMemory ? memoryElement("div", "", text) : document.createElement("div");
    if (!isMemory) el.textContent = text;
    // Chi sta ancora leggendo ha già gli occhi sul riquadro.
    const isReading = this._lines.some((l) => l.leftMs > 0);
    this._lines.push({ el, text, leftMs: isReading ? readMs : NOTICE_MS + readMs });
    this._layout();
  }

  /** Mark è sulla cella di questo testo: finché ci resta, il riquadro che lo contiene non si chiude. */
  hold(text: string): void {
    this._held ||= this._lines.some((l) => l.text === text);
  }

  /** Toglie un testo che non è più vero. */
  remove(text: string): void {
    this._lines = this._lines.filter((l) => l.text !== text);
    this._layout();
  }

  tick(deltaMs: number): void {
    const reading = this._lines.find((l) => l.leftMs > 0);
    if (reading) reading.leftMs -= deltaMs;
    else if (!this._held) this._lines = [];
    this._held = false;
    if (this._lines.length > MAX_LINES && this._lines[0]!.leftMs <= 0) this._lines.shift();
    this._layout();
  }

  private _layout(): void {
    const shown = this._lines.slice(0, MAX_LINES).map((l) => l.el);
    if (shown.length !== this.el.childElementCount || shown.some((el, i) => el !== this.el.children[i])) {
      this.el.replaceChildren(...shown);
    }
    this.el.hidden = shown.length === 0;
  }
}

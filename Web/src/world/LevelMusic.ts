import { SoundManagerInstance } from "../services/SoundInstance";
import type { SoundName } from "../services/sounds";

/** Quando comincia la prima frase, entrati nel livello. */
const FIRST_MS = 2000;
/** Il silenzio fra una frase e l'altra. */
const SILENCE_MS = [20_000, 40_000] as const;

/**
 * Il pianoforte dei livelli all'aperto: una frase ogni tanto e lunghi silenzi, mai un ciclo. Prima le tre note con cui il
 * preludio comincia, poi le altre frasi a caso; nell'ultimo livello solo la chiusa.
 */
export class LevelMusic {
  private _next: SoundName;
  private _current: SoundName | null = null;
  private _leftMs = FIRST_MS;

  constructor(isLastLevel: boolean) {
    this._next = isLastLevel ? "musicEnding" : "musicOpening";
  }

  update(deltaMS: number): void {
    // Il silenzio si conta da quando la frase è finita.
    if (this._current && SoundManagerInstance.isPlaying(this._current)) return;
    this._current = null;
    this._leftMs -= deltaMS;
    if (this._leftMs > 0) return;
    SoundManagerInstance.play(this._next);
    // Ancora in scarico, o audio del browser ancora chiuso: riprova al prossimo fotogramma.
    if (!SoundManagerInstance.isPlaying(this._next)) return;
    this._current = this._next;
    if (this._next === "musicOpening") this._next = "musicPhrase";
    this._leftMs = SILENCE_MS[0] + Math.random() * (SILENCE_MS[1] - SILENCE_MS[0]);
  }
}

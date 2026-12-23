import { SoundManagerInstance } from "../services/SoundInstance";
import type { SoundName } from "../services/sounds";

/** Quando comincia, entrati nel livello. */
const START_MS = 2000;

/**
 * Il pianoforte dei livelli all'aperto: la parte lenta del preludio, che finita ricomincia fino alla fine del livello. L'ultimo
 * livello comincia dalla chiusa, e poi le alterna.
 */
export class LevelMusic {
  private readonly _pieces: readonly SoundName[];
  private _index = 0;
  private _isStarted = false;
  private _waitMs = START_MS;

  constructor(isLastLevel: boolean) {
    this._pieces = isLastLevel ? ["musicEnding", "musicTheme"] : ["musicTheme"];
  }

  update(deltaMS: number): void {
    this._waitMs -= deltaMS;
    if (this._waitMs > 0) return;
    const piece = this._pieces[this._index]!;
    if (SoundManagerInstance.isPlaying(piece)) {
      this._isStarted = true;
      return;
    }
    // Non è ancora partito se il file è in scarico o l'audio del browser è chiuso: allora si riprova lo stesso pezzo.
    if (this._isStarted) this._index = (this._index + 1) % this._pieces.length;
    this._isStarted = false;
    SoundManagerInstance.play(this._pieces[this._index]!);
  }
}

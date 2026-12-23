import { SoundManagerInstance } from "../services/SoundInstance";
import type { SoundName } from "../services/sounds";

/** Uscendo dal livello sfuma, mentre il portone si apre e Mark svanisce. */
const LEAVE_FADE_MS = 3000;

/**
 * Il pianoforte dei livelli all'aperto: la parte lenta del preludio, che finita ricomincia fino alla fine del livello.
 * Cominciando dalla chiusa (`ending`), poi le alterna.
 */
export class LevelMusic {
  private readonly _pieces: readonly SoundName[];
  private _index = 0;
  private _isStarted = false;
  private _startsHalfway: boolean;
  private _isLeaving = false;
  private _stop: (fadeMs?: number) => void = () => {};

  constructor(start: "beginning" | "halfway" | "ending") {
    this._pieces = start === "ending" ? ["musicEnding", "musicTheme"] : ["musicTheme"];
    this._startsHalfway = start === "halfway";
    // Riprovando subito, la musica di prima starebbe ancora sfumando: suonerebbero in due, fuori tempo.
    SoundManagerInstance.endFades();
  }

  update(): void {
    if (this._isLeaving) return;
    if (SoundManagerInstance.isPlaying(this._pieces[this._index]!)) {
      this._isStarted = true;
      return;
    }
    // Non è ancora partito se il file è in scarico o l'audio del browser è chiuso: allora si riprova lo stesso pezzo.
    if (this._isStarted) {
      this._index = (this._index + 1) % this._pieces.length;
      this._startsHalfway = false;
    }
    this._isStarted = false;
    this._stop = this._startsHalfway
      ? SoundManagerInstance.playFromHalfway("musicTheme")
      : SoundManagerInstance.play(this._pieces[this._index]!);
  }

  /** Uscendo dal livello: sfuma e non ricomincia più. */
  fadeOut(): void {
    this._isLeaving = true;
    this._stop(LEAVE_FADE_MS);
  }
}

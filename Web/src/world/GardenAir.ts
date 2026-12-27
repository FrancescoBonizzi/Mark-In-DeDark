import { SoundManagerInstance } from "../services/SoundInstance";
import Numbers from "../services/Numbers";
import { CELL_SIZE } from "../grid/GameCell";

/** Il vento entra mentre passa l'abbaglio, ed esce con la musica (`LevelMusic`). */
const FADE_IN_MS = 3000;
const FADE_OUT_MS = 3000;
const BIRD_EVERY_MS = { from: 4000, to: 11_000 } as const;
/** Quanto lontano canta un uccello, in celle: di lato, e a nord fra le chiome. */
const BIRD_AT = { side: 5, north: 3 } as const;

/**
 * Vento nell'erba e uccelli lontani, solo nel giardino cresciuto: gli altri livelli non hanno aria di fondo, e dopo venti livelli di silenzio questa dice
 * che fuori il mondo è andato avanti.
 */
export class GardenAir {
  private _wind = 0;
  private _birdMs = 2500;
  private _isLeaving = false;

  update(deltaMS: number, listener: { x: number; y: number }): void {
    const step = this._isLeaving ? -deltaMS / FADE_OUT_MS : deltaMS / FADE_IN_MS;
    this._wind = Numbers.clamp(this._wind + step, 0, 1);
    SoundManagerInstance.loop("gardenWindLoop", [listener], this._wind);

    if (this._isLeaving) return;
    this._birdMs -= deltaMS;
    if (this._birdMs > 0) return;
    this._birdMs = Numbers.randomBetween(BIRD_EVERY_MS.from, BIRD_EVERY_MS.to);
    SoundManagerInstance.play("birdCall", {
      x: listener.x + Numbers.randomBetween(-BIRD_AT.side, BIRD_AT.side) * CELL_SIZE,
      y: listener.y - BIRD_AT.north * CELL_SIZE,
    });
  }

  fadeOut(): void {
    this._isLeaving = true;
  }
}

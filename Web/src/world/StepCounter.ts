import type { Character } from "../characters/Character";
import { CharacterState } from "../characters/CharacterState";
import { CELL_SIZE } from "../grid/GameCell";

/** Due passi per cella, come il ciclo di camminata di tutti i personaggi. */
const STEP_UNITS = CELL_SIZE / 2;

const WALKING: ReadonlySet<CharacterState> = new Set([
  CharacterState.GoingUp, CharacterState.GoingDown, CharacterState.GoingLeft, CharacterState.GoingRight,
]);

/** Conta i passi di un personaggio dalla strada che fa: impronte e rumore cadono nello stesso momento. */
export class StepCounter {
  /** Distanza da percorrere prima del prossimo passo: il primo cade a un quarto di cella. */
  private _untilNextStep = STEP_UNITS / 2;
  private _last: { x: number; y: number } | null = null;

  /** Da chiamare a ogni fotogramma: vero quando un piede tocca terra. `isWalking` serve a chi cammina senza che il suo stato lo dica. */
  update(walker: Character, isWalking = WALKING.has(walker.state)): boolean {
    const { x, y } = walker.worldCenter;
    const last = this._last;
    this._last = { x, y };
    if (!isWalking || walker.isDying || walker.isDead || walker.isFallingInTrap || last === null) {
      // Ripartendo, il primo passo cade di nuovo a un quarto di cella.
      if (!isWalking) this._untilNextStep = STEP_UNITS / 2;
      return false;
    }
    this._untilNextStep -= Math.hypot(x - last.x, y - last.y);
    if (this._untilNextStep > 0) return false;
    this._untilNextStep += STEP_UNITS;
    return true;
  }
}

import { CharacterActions } from '../interaction/CharacterActions';
import type { IEnemyAI } from './IEnemyAI';
import type { Enemy } from '../characters/Enemy';

const DIRECTIONS: CharacterActions[] = [
    CharacterActions.Up,
    CharacterActions.Down,
    CharacterActions.Left,
    CharacterActions.Right,
];

const PHASE_DURATION_MS = 500;

/**
 * Fallback AI: alternates between an attack phase and a random-move phase.
 * In the move phase it first tries to restore the previous AI; if that returns
 * Idle it picks a random direction.
 */
export class RandomMovementAI implements IEnemyAI {
    private readonly _previousAI: IEnemyAI;
    private _isAttackPhase = true;
    private _elapsed = 0;

    constructor(previousAI: IEnemyAI) {
        this._previousAI = previousAI;
    }

    update(enemy: Enemy, deltaMS: number): CharacterActions {
        this._elapsed += deltaMS;

        if (this._isAttackPhase) {
            enemy.attack();
            if (this._elapsed >= PHASE_DURATION_MS) {
                this._elapsed = 0;
                this._isAttackPhase = false;
            }
            return CharacterActions.Idle;
        }

        // Finché il colpo non è finito il nemico scarta ogni passo (Enemy.update): chiederlo adesso lo butterebbe, e
        // chi ha una tappa sola resterebbe sul posto per sempre.
        if (enemy.isAttacking) return CharacterActions.Idle;

        // Move phase — first try restoring previous AI. Prima la si rimette (setNewAI la fa ripartire dalla cella di
        // adesso), poi le si chiede il passo: al contrario, la ripresa buttava la strada appena calcolata.
        enemy.setNewAI(this._previousAI);
        const prevAction = this._previousAI.update(enemy, deltaMS);
        if (prevAction !== CharacterActions.Idle) return prevAction;
        if (enemy.currentAI === this._previousAI) enemy.setNewAI(this);
        // Ha visto Mark o una candela ed è passato a un'altra IA: un passo a caso lo porterebbe fuori dalla sua strada.
        else if (!(enemy.currentAI instanceof RandomMovementAI)) return CharacterActions.Idle;

        const dir = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)]!;
        this._elapsed = 0;
        this._isAttackPhase = true;
        return dir;
    }
}

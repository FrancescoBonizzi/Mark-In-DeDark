import { CharacterActions } from '../interaction/CharacterActions';
import type { IEnemyAI } from './IEnemyAI';
import type { Enemy } from '../characters/Enemy';
import type { Candle } from '../objects/Candle';
import { CELL_SIZE } from '../grid/GameCell';

const enum KillCandleStatus { WalkingToCandle, Smashing, Ended }

/**
 * Walks toward a target candle, extinguishes it, then returns to the previous AI.
 */
export class KillCandleAI implements IEnemyAI {
    private readonly _candle: Candle;
    private readonly _nextAI: IEnemyAI;
    private _actions: CharacterActions[];
    private _status = KillCandleStatus.WalkingToCandle;
    /** Optional die duration override in ms (Ghost=250, default=3000). */
    private readonly _killDurationMS: number;

    constructor(
        enemy: Enemy,
        candle: Candle,
        actions: CharacterActions[],
        nextAI: IEnemyAI,
        killDurationMS = 3000,
    ) {
        this._candle = candle;
        this._actions = [...actions];
        this._nextAI = nextAI;
        this._killDurationMS = killDurationMS;
        candle.follow(enemy.lightColor, () => enemy.currentAI === this && !enemy.isDying && !enemy.isDead);
    }

    update(enemy: Enemy, _deltaMS: number): CharacterActions {
        switch (this._status) {
            case KillCandleStatus.WalkingToCandle: {
                // If candle already died (killed by another enemy) abort
                if (!this._candle.isAlive) {
                    return enemy.setNewAI(this._nextAI);
                }
                if (this._actions.length > 0) {
                    return this._actions.shift()!;
                }
                // Candela posata nella cella che sta lasciando: finito il passo è già in quella accanto. Torna al giro, e
                // da lì la ritrova.
                if (!this._isOnCandleCell(enemy)) return enemy.setNewAI(this._nextAI);
                // Arrived — kill the candle
                this._candle.die(this._killDurationMS);
                enemy.attack();
                this._status = KillCandleStatus.Smashing;
                return CharacterActions.Idle;
            }
            case KillCandleStatus.Smashing: {
                if (!this._candle.isAlive) {
                    enemy.stopAttacking();
                    this._status = KillCandleStatus.Ended;
                } else if (!enemy.isAttacking) {
                    // Previous attack animation finished but candle still alive — loop it
                    enemy.attack();
                }
                return CharacterActions.Idle;
            }
            case KillCandleStatus.Ended:
                return enemy.setNewAI(this._nextAI);
        }
    }

    private _isOnCandleCell(enemy: Enemy): boolean {
        const c = this._candle.collisionRectangle;
        const { x, y } = enemy.worldCenter;
        return Math.abs(x - (c.x + c.width / 2)) < CELL_SIZE / 2 && Math.abs(y - (c.y + c.height / 2)) < CELL_SIZE / 2;
    }
}

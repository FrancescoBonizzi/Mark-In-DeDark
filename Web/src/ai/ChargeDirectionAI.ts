import { CharacterActions } from '../interaction/CharacterActions';
import type { IEnemyAI } from './IEnemyAI';
import type { Enemy } from '../characters/Enemy';
import type { GameGrid } from '../grid/GameGrid';
import type { CandlesManager } from '../objects/CandlesManager';
import { SoundManagerInstance } from '../services/SoundInstance';

const CHARGE_SPEED_MS = 100;       // 0.1s per cell
const START_DURATION_MS = 1000;    // Wind-up time
const STUN_DURATION_MS = 2000;     // Post-charge stun
/** Il blu della sua luce mentre carica, anche della candela che ha puntato: la sua luce normale è arancione come una fiamma. */
export const CHARGE_COLOR = 0x0066FF;
const CHARGE_COLOR_DARK = 0x000033; // Dark blue for pulse contrast

const enum ChargeStatus { Starting, Charging, Stunned }

/**
 * Taurus charge AI — 3 phases: wind-up → charge → stun.
 */
export class ChargeDirectionAI implements IEnemyAI {
    private readonly _direction: CharacterActions;
    private readonly _grid: GameGrid;
    private readonly _candlesManager: CandlesManager;
    private readonly _nextAI: IEnemyAI;
    private readonly _onShake: ((intensity: number) => void) | undefined;
    private _status = ChargeStatus.Starting;
    private _elapsed = 0;
    private readonly _originalSpeedMS: number;
    private readonly _originalColor1: number | undefined;
    private readonly _originalOpacity: number | undefined;

    constructor(
        direction: CharacterActions,
        grid: GameGrid,
        candlesManager: CandlesManager,
        nextAI: IEnemyAI,
        enemy: Enemy,
        onShake?: (intensity: number) => void,
        /** Carica perché ha visto Mark, non una candela: la telecamera lo inquadra (gamebootstrap). */
        readonly isAimedAtPlayer = false,
    ) {
        this._direction = direction;
        this._grid = grid;
        this._candlesManager = candlesManager;
        this._nextAI = nextAI;
        this._onShake = onShake;
        this._originalSpeedMS = enemy.movementSpeedMS;
        this._originalColor1 = enemy.surroundingLight?.color1;
        this._originalOpacity = enemy.surroundingLight?.opacity;

        enemy.movementSpeedMS = CHARGE_SPEED_MS;
        if (enemy.surroundingLight) {
            enemy.surroundingLight.color1 = CHARGE_COLOR_DARK;
            enemy.surroundingLight.setTemporaryColor(CHARGE_COLOR);
        }
        enemy.dontPlayDefaultAnimations = true;

        // Play charge wind-up animation
        enemy.playAnimationIfExists(this._chargeAnimName(), this._direction === CharacterActions.Left);
        SoundManagerInstance.play('taurusCharge', enemy.worldCenter);
    }

    update(enemy: Enemy, deltaMS: number): CharacterActions {
        this._elapsed += deltaMS;

        switch (this._status) {
            case ChargeStatus.Starting: {
                if (this._elapsed >= START_DURATION_MS) {
                    this._elapsed = 0;
                    this._status = ChargeStatus.Charging;
                    enemy.playAnimationIfExists(this._runAnimName(), this._direction === CharacterActions.Left);
                }
                // Pulse opacity fast (≈4 Hz) to make wind-up visually aggressive
                if (enemy.surroundingLight) {
                    const t = (Math.sin(this._elapsed * 0.025) + 1) / 2;
                    enemy.surroundingLight.opacity = 0.25 + t * 0.55;
                }
                // Face the charge direction while winding up
                enemy.setDirectionAnimation(this._direction);
                return CharacterActions.Idle;
            }

            case ChargeStatus.Charging: {
                const cell = enemy.currentCell;
                if (cell) {
                    // Kill any candle on current cell
                    if (this._candlesManager.isThereACandle(cell)) {
                        for (const candle of this._candlesManager.candles) {
                            if (candle.isAlive &&
                                Math.abs(candle.collisionRectangle.x + 24 - cell.centerX) < 10 &&
                                Math.abs(candle.collisionRectangle.y + 24 - cell.centerY) < 10) {
                                candle.die(500);
                            }
                        }
                    }

                    // Check if passable
                    if (!this._grid.isPassableWithAction(cell, this._direction)) {
                        // Il crollo si deve distinguere dall'urto contro un muro che resta in piedi: un suono solo, il
                        // suo, e una scossa più forte.
                        const collapsed = this._grid.breakWall(cell, this._direction);
                        SoundManagerInstance.play(collapsed ? 'wallBreak' : 'taurusImpact', enemy.worldCenter);
                        this._onShake?.(collapsed ? 32 : 15);
                        this._transitionToStunned(enemy);
                        return CharacterActions.Idle;
                    }
                }
                this._onShake?.(5);
                return this._direction;
            }

            case ChargeStatus.Stunned: {
                if (this._elapsed >= STUN_DURATION_MS) {
                    enemy.movementSpeedMS = this._originalSpeedMS;
                    if (enemy.surroundingLight) {
                        if (this._originalColor1 !== undefined) {
                            enemy.surroundingLight.color1 = this._originalColor1;
                        }
                        if (this._originalOpacity !== undefined) {
                            enemy.surroundingLight.opacity = this._originalOpacity;
                        }
                        enemy.surroundingLight.resetColor();
                    }
                    enemy.dontPlayDefaultAnimations = false;
                    enemy.playAnimationIfExists('IdleDown');
                    return enemy.setNewAI(this._nextAI);
                }
                return CharacterActions.Idle;
            }
        }
    }

    /** Sta correndo: chi tocca è travolto. */
    get isRunning(): boolean { return this._status === ChargeStatus.Charging; }

    /** Si prepara a caricare o corre: finita la carica, contro un muro, non è più un pericolo. */
    get isThreatening(): boolean { return this._status !== ChargeStatus.Stunned; }

    /** Travolto Mark, si ferma lì: niente cornate, l'urto è già il colpo. */
    hitPlayer(enemy: Enemy): void {
        SoundManagerInstance.play('taurusImpact', enemy.worldCenter);
        this._onShake?.(20);
        this._transitionToStunned(enemy);
    }

    get direction(): CharacterActions { return this._direction; }

    private _transitionToStunned(enemy: Enemy): void {
        this._elapsed = 0;
        this._status = ChargeStatus.Stunned;
        enemy.dontPlayDefaultAnimations = false;
        // Fermo contro il muro, rivolto verso di esso: senza, la corsa continuava per i 2 s dello stordimento,
        // perché l'arrivo nella cella è già passato e nessun altro fa partire il fermo.
        enemy.setDirectionAnimation(this._direction);
    }

    private _chargeAnimName(): string {
        switch (this._direction) {
            case CharacterActions.Up:    return 'TaurusChargeBack';
            case CharacterActions.Down:  return 'TaurusChargeFront';
            default:                     return 'TaurusChargeSide';
        }
    }

    private _runAnimName(): string {
        switch (this._direction) {
            case CharacterActions.Up:    return 'TaurusRunBack';
            case CharacterActions.Down:  return 'TaurusRunFront';
            default:                     return 'TaurusRunSide';
        }
    }
}

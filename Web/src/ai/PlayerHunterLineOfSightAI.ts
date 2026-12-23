import { CharacterActions } from '../interaction/CharacterActions';
import type { IEnemyAI } from './IEnemyAI';
import type { Enemy } from '../characters/Enemy';
import type { GameGrid } from '../grid/GameGrid';
import type { GameCell } from '../grid/GameCell';
import type { Player } from '../characters/Player';
import type { CandlesManager } from '../objects/CandlesManager';
import type { PatrolAI } from './PatrolAI';
import { KillCandleAI } from './KillCandleAI';
import { checkLineOfSight } from './LineOfSight';
import { SoundManagerInstance } from '../services/SoundInstance';

/** Speed (ms/cell) used when hunting (Skeleton spec from GameConfig). */
const HUNTING_SPEED_MS = 500;
/** Rage tint applied to the enemy light while hunting. */
const RAGE_COLOR = 0xFF0000;

const INCREDULITY_PHASE_MS = 500;
const INCREDULITY_PHASES = 6;

const enum HuntStatus { Following, Incredulity, Lost }

/**
 * 3-phase hunter AI active after the Skeleton spots the player:
 * Following → Incredulity (confusion look) → Lost (return to patrol).
 */
export class PlayerHunterLineOfSightAI implements IEnemyAI {
    private readonly _player: Player;
    private readonly _grid: GameGrid;
    private readonly _candlesManager: CandlesManager;
    private readonly _patrolAI: PatrolAI;
    private _actions: CharacterActions[];
    private _status = HuntStatus.Following;
    private _elapsed = 0;
    private _incredulityPhase = 0;
    private readonly _originalSpeedMS: number;
    /** Last player cell seen. */
    private _oldDestination: GameCell | null = null;
    /** Direzione dell'ultimo passo dell'inseguimento. */
    private _lastAction: CharacterActions | null;
    /** Al primo sguardo dopo `resume`. */
    private _looksWhereItWasGoing = false;

    constructor(
        enemy: Enemy,
        patrolAI: PatrolAI,
        firstPath: CharacterActions[],
        grid: GameGrid,
        player: Player,
        candlesManager: CandlesManager,
    ) {
        this._player = player;
        this._grid = grid;
        this._candlesManager = candlesManager;
        this._patrolAI = patrolAI;
        this._actions = [...firstPath];
        this._lastAction = firstPath[0] ?? null;
        this._oldDestination = grid.getCellAtPixel(player.worldCenter.x, player.worldCenter.y) ?? null;
        this._originalSpeedMS = enemy.movementSpeedMS;

        // Speed up and tint
        enemy.movementSpeedMS = HUNTING_SPEED_MS;
        enemy.surroundingLight?.setTemporaryColor(RAGE_COLOR);
        SoundManagerInstance.play('skeletonSeesYou', enemy.worldCenter);
    }

    /**
     * Tornando all'inseguimento la strada in sospeso era calcolata da un'altra cella: si rifà fino all'ultima cella in
     * cui ha visto Mark. Se ci sta già sopra (Mark ha posato la candela ai suoi piedi ed è scappato) guarda da dove
     * inseguiva: il colpo lo lascia girato in giù, e rinuncerebbe con Mark dritto davanti a sé.
     */
    resume(enemy: Enemy): void {
        const cell = enemy.currentCell;
        this._actions = (cell && this._oldDestination && this._grid.findActionsToPath(cell, this._oldDestination)) || [];
        this._looksWhereItWasGoing = this._actions.length === 0;
    }

    update(enemy: Enemy, deltaMS: number): CharacterActions {
        switch (this._status) {
            case HuntStatus.Following: {
                // Candle check first
                const cell = enemy.currentCell;
                if (cell && enemy.nCellsCandleRange !== null) {
                    const result = this._candlesManager.getNearestCandlePath(cell, enemy.nCellsCandleRange, this._grid);
                    if (result) {
                        // Subito, nello stesso fotogramma: aspettare il prossimo lascerebbe il nemico fermo per un fotogramma.
                        enemy.setNewAI(new KillCandleAI(enemy, result.candle, result.actions, this));
                        return enemy.currentAI.update(enemy, deltaMS);
                    }
                }

                const playerCell = this._grid.getCellAtPixel(
                    this._player.worldCenter.x,
                    this._player.worldCenter.y,
                );
                const enemyCell = enemy.currentCell;

                // If enemy and player share the same cell, keep pushing in last direction
                if (playerCell && enemyCell && playerCell === enemyCell && this._lastAction !== null) {
                    return this._lastAction;
                }

                // Recalculate path only when player moved to a new cell OR actions are exhausted
                if (playerCell !== this._oldDestination || this._actions.length === 0) {
                    const losPath = checkLineOfSight(
                        enemy,
                        this._player.worldCenter.x,
                        this._player.worldCenter.y,
                        this._grid,
                        'ahead',
                        enemyCell,
                        this._looksWhereItWasGoing ? this._lastAction ?? undefined : undefined,
                    );
                    this._looksWhereItWasGoing = false;
                    if (losPath !== null) {
                        this._oldDestination = playerCell ?? null;
                        this._actions = losPath;
                    }
                    // If LoS lost but buffered actions remain, keep executing them
                }

                if (this._actions.length > 0) {
                    this._lastAction = this._actions.shift()!;
                    return this._lastAction;
                }

                // No actions left and no new path found → Incredulity
                this._status = HuntStatus.Incredulity;
                SoundManagerInstance.play('skeletonLost', enemy.worldCenter);
                this._elapsed = 0;
                this._incredulityPhase = 0;
                return CharacterActions.Idle;
            }

            case HuntStatus.Incredulity: {
                this._elapsed += deltaMS;
                if (this._elapsed >= INCREDULITY_PHASE_MS) {
                    this._elapsed = 0;
                    this._incredulityPhase++;
                    if (this._incredulityPhase >= INCREDULITY_PHASES) {
                        this._status = HuntStatus.Lost;
                    }
                }
                return this._incredulityPhase % 2 === 0 ? CharacterActions.IdleLeft : CharacterActions.IdleRight;
            }

            case HuntStatus.Lost: {
                // Restore speed and color
                enemy.movementSpeedMS = this._originalSpeedMS;
                enemy.surroundingLight?.resetColor();
                return enemy.setNewAI(this._patrolAI);
            }
        }
    }
}

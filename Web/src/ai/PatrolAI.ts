import { CharacterActions } from '../interaction/CharacterActions';
import type { IEnemyAI } from './IEnemyAI';
import type { Enemy } from '../characters/Enemy';
import type { GameGrid } from '../grid/GameGrid';
import type { GameCell } from '../grid/GameCell';
import type { CandlesManager } from '../objects/CandlesManager';
import type { Player } from '../characters/Player';
import { KillCandleAI } from './KillCandleAI';
import { RandomMovementAI } from './RandomMovementAI';
import { resumeWaypointIndex } from './patrolRoute';

/**
 * Cyclic waypoint patrol AI.
 * Optionally searches for nearby candles before patrolling.
 */
export class PatrolAI implements IEnemyAI {
    protected readonly _grid: GameGrid;
    protected readonly _candlesManager: CandlesManager;
    protected readonly _player: Player;
    protected readonly _searchesCandles: boolean;
    protected readonly _waypoints: GameCell[];
    protected _waypointIndex: number;
    protected _actions: CharacterActions[] = [];
    /** Kill duration for candles (override in subclasses: Ghost=250). */
    protected _killDurationMS = 3000;

    constructor(
        waypoints: GameCell[],
        grid: GameGrid,
        candlesManager: CandlesManager,
        player: Player,
        searchesCandles: boolean,
    ) {
        this._waypoints = waypoints;
        this._grid = grid;
        this._candlesManager = candlesManager;
        this._player = player;
        this._searchesCandles = searchesCandles;
        // Start patrolling from waypoint 1 (0 is starting position)
        this._waypointIndex = waypoints.length > 1 ? 1 : 0;
    }

    /** Tornando al giro: la strada in sospeso era calcolata da un'altra cella, si riparte dalla tappa giusta. */
    resume(enemy: Enemy): void {
        this._actions = [];
        const cell = enemy.currentCell;
        if (!cell || this._waypoints.length === 0) return;
        const index = resumeWaypointIndex(this._waypoints, cell, (a, b) => this._grid.findActionsToPath(a, b)?.length ?? 0);
        if (index !== null) this._waypointIndex = index;
    }

    update(enemy: Enemy, deltaMS: number): CharacterActions {
        // Optional candle search
        if (this._searchesCandles) {
            const cell = enemy.currentCell;
            if (cell) {
                const result = this._candlesManager.getNearestCandlePath(cell, enemy.nCellsCandleRange ?? 3, this._grid);
                if (result) {
                    const killAI = new KillCandleAI(enemy, result.candle, result.actions, this, this._killDurationMS);
                    // Subito, nello stesso fotogramma: aspettare il prossimo lascerebbe il nemico fermo per un fotogramma.
                    enemy.setNewAI(killAI);
                    return enemy.currentAI.update(enemy, deltaMS);
                }
            }
        }

        // Dequeue buffered actions
        if (this._actions.length > 0) {
            return this._actions.shift()!;
        }

        // Calculate path to next waypoint
        if (this._waypoints.length === 0) return CharacterActions.Idle;

        const destWaypoint = this._waypoints[this._waypointIndex]!;
        const fromCell = enemy.currentCell;
        if (fromCell) {
            this._actions = this._grid.findActionsToPath(fromCell, destWaypoint) ?? [];
        }
        this._waypointIndex = (this._waypointIndex + 1) % this._waypoints.length;

        if (this._actions.length === 0) {
            // Nessuna strada, o già sulla tappa (chi ha una tappa sola): si gira a caso
            return enemy.setNewAI(new RandomMovementAI(this));
        }

        return this._actions.shift()!;
    }
}

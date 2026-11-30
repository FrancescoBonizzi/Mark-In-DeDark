import { CharacterActions } from '../interaction/CharacterActions';
import type { IEnemyAI } from './IEnemyAI';
import type { Enemy } from '../characters/Enemy';
import type { GameGrid } from '../grid/GameGrid';
import type { GameCell } from '../grid/GameCell';
import type { Player } from '../characters/Player';

/** Se Mark si muove entro queste celle (orizzontale più verticale, attraverso i muri), il Ghost lo segue. */
const FOLLOW_DISTANCE = 4;

/**
 * Ghost patrol AI — same as PatrolAI but uses wall-ignoring pathfinding
 * (port of C# PatrolGhostAI).
 *
 * Aggiunto l'inseguimento (non c'è nel C#): il Ghost è la paura e attacca chi si muove. A ogni cella, se Mark si
 * muove entro FOLLOW_DISTANCE celle, il Ghost fa un passo verso di lui attraverso i muri; se Mark sta fermo o è
 * lontano, riprende il giro verso la tappa a cui stava andando.
 */
export class PatrolGhostAI implements IEnemyAI {
    private readonly _grid: GameGrid;
    private readonly _waypoints: GameCell[];
    private readonly _player: Player;
    private _waypointIndex: number;
    private _actions: CharacterActions[] = [];
    private _following = false;

    constructor(
        waypoints: GameCell[],
        grid: GameGrid,
        player: Player,
    ) {
        this._waypoints = waypoints;
        this._grid = grid;
        this._player = player;
        this._waypointIndex = waypoints.length > 1 ? 1 : 0;
    }

    update(enemy: Enemy, _deltaMS: number): CharacterActions {
        const enemyCell = enemy.currentCell;
        const playerCell = this._player.currentCell;
        if (enemyCell && playerCell && this._player.isMoving && distance(enemyCell, playerCell) <= FOLLOW_DISTANCE) {
            if (!this._following) {
                this._following = true;
                // A metà strada il giro riprenderà verso la stessa tappa: senza tornare indietro di una, la saltava.
                if (this._actions.length > 0 && this._waypoints.length > 0) {
                    this._waypointIndex = (this._waypointIndex - 1 + this._waypoints.length) % this._waypoints.length;
                }
            }
            // Un passo alla volta: Mark intanto si sposta, e alla cella dopo si ricalcola.
            this._actions = [];
            return this._grid.findActionsToPathIgnoringWalls(enemyCell, playerCell)[0] ?? CharacterActions.Idle;
        }
        // Mark fermo o lontano: riprende il giro ricalcolando la strada dalla cella in cui è.
        this._following = false;

        if (this._actions.length > 0) {
            return this._actions.shift()!;
        }

        if (this._waypoints.length === 0) return CharacterActions.Idle;

        const destWaypoint = this._waypoints[this._waypointIndex]!;
        const fromCell = enemy.currentCell;
        if (fromCell) {
            this._actions = this._grid.findActionsToPathIgnoringWalls(fromCell, destWaypoint);
        }
        this._waypointIndex = (this._waypointIndex + 1) % this._waypoints.length;

        if (this._actions.length === 0) return CharacterActions.Idle;
        return this._actions.shift()!;
    }
}

function distance(a: GameCell, b: GameCell): number {
    return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

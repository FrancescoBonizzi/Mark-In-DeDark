import { CharacterActions } from '../interaction/CharacterActions';
import type { IEnemyAI } from './IEnemyAI';
import type { Enemy } from '../characters/Enemy';
import type { GameGrid } from '../grid/GameGrid';
import type { GameCell } from '../grid/GameCell';
import type { Player } from '../characters/Player';

const enum GhostPhase {
    Patrol,
    Listening,
}

/** Distanza da Mark (in celle, orizzontale più verticale, attraverso i muri) entro cui il Ghost può fermarsi ad ascoltare. */
const LISTEN_TRIGGER_DISTANCE = 6;
const LISTEN_PROBABILITY = 0.25;
const LISTEN_DURATION_MS = 1500;
/** Celle percorse fra un controllo e l'altro. */
const LISTEN_CELL_COOLDOWN = 5;
/** Se mentre ascolta Mark si muove entro queste celle, il Ghost lo sente e punta su di lui. */
const HEARING_DISTANCE = 3;

/**
 * Ghost patrol AI — same as PatrolAI but uses wall-ignoring pathfinding
 * (port of C# PatrolGhostAI).
 *
 * Aggiunto l'ascolto (non c'è nel C#): il Ghost è la paura e attacca chi si muove. Se è entro
 * LISTEN_TRIGGER_DISTANCE celle da Mark, a ogni controllo (al massimo uno ogni LISTEN_CELL_COOLDOWN celle) ha
 * LISTEN_PROBABILITY di fermarsi LISTEN_DURATION_MS e pulsare (GhostEnemy). Se in quel tempo Mark si muove entro
 * HEARING_DISTANCE celle, va dritto alla cella dove l'ha sentito, attraverso i muri, poi riprende il giro; se
 * Mark resta fermo, riprende il giro e basta.
 */
export class PatrolGhostAI implements IEnemyAI {
    private readonly _grid: GameGrid;
    private readonly _waypoints: GameCell[];
    private readonly _player: Player;
    private _waypointIndex: number;
    private _actions: CharacterActions[] = [];
    private _phase: GhostPhase = GhostPhase.Patrol;
    private _listenTimer: number = 0;
    private _cellCooldown: number = 0;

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

    get isListening(): boolean {
        return this._phase === GhostPhase.Listening;
    }

    update(enemy: Enemy, deltaMS: number): CharacterActions {
        if (this._phase === GhostPhase.Listening) {
            const enemyCell = enemy.currentCell;
            const playerCell = this._player.currentCell;
            if (this._player.isMoving && enemyCell && playerCell && distance(enemyCell, playerCell) <= HEARING_DISTANCE) {
                // Sentito: va dove l'ha sentito, poi riprende il giro dal punto in cui l'aveva lasciato.
                this._phase = GhostPhase.Patrol;
                this._cellCooldown = LISTEN_CELL_COOLDOWN;
                this._actions = this._grid.findActionsToPathIgnoringWalls(enemyCell, playerCell);
                return this._actions.shift() ?? CharacterActions.Idle;
            }
            this._listenTimer -= deltaMS;
            if (this._listenTimer <= 0) {
                this._phase = GhostPhase.Patrol;
                this._cellCooldown = LISTEN_CELL_COOLDOWN;
            }
            return CharacterActions.Idle;
        }

        // Controlla se fermarsi ad ascoltare (una volta per cella attraversata)
        if (this._cellCooldown > 0) {
            this._cellCooldown--;
        } else {
            const enemyCell = enemy.currentCell;
            const playerCell = this._player.currentCell;
            if (enemyCell && playerCell &&
                distance(enemyCell, playerCell) <= LISTEN_TRIGGER_DISTANCE && Math.random() < LISTEN_PROBABILITY) {
                this._phase = GhostPhase.Listening;
                this._listenTimer = LISTEN_DURATION_MS;
                // A metà strada, il giro riprende ricalcolando la strada verso la stessa tappa dalla cella in cui
                // si è fermato: senza tornare indietro di una tappa, la saltava.
                if (this._actions.length > 0 && this._waypoints.length > 0) {
                    this._waypointIndex = (this._waypointIndex - 1 + this._waypoints.length) % this._waypoints.length;
                }
                this._actions = [];
                return CharacterActions.Idle;
            }
        }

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

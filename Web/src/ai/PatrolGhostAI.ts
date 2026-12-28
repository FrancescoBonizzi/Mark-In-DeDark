import { CharacterActions } from '../interaction/CharacterActions';
import type { IEnemyAI } from './IEnemyAI';
import type { Enemy } from '../characters/Enemy';
import type { GameGrid } from '../grid/GameGrid';
import type { GameCell } from '../grid/GameCell';
import type { Player } from '../characters/Player';
import { SoundManagerInstance } from '../services/SoundInstance';
import { resumeWaypointIndex } from './patrolRoute';

/** Se Mark si muove entro queste celle (orizzontale più verticale, attraverso i muri), il Ghost lo segue. */
const FOLLOW_DISTANCE = 4;
/** Mentre segue Mark va più veloce di lui (Mark: 600 ms per cella), o non lo prenderebbe mai; per il giro resta lento. */
const FOLLOW_SPEED_MS = 450;
/**
 * Perso Mark, il Ghost non si volta di scatto: fa ancora qualche passo verso dove l'ha sentito, sempre più piano, si
 * ferma un momento ad ascoltare e poi torna al giro. Uno per passo, in ms per cella.
 */
const DRIFT_STEPS_MS = [700, 1000];
const LISTEN_MS = 700;

/**
 * Ghost patrol AI — same as PatrolAI but uses wall-ignoring pathfinding.
 *
 * In più insegue: il Ghost è la paura e attacca chi si muove. A ogni cella, se Mark si
 * muove entro FOLLOW_DISTANCE celle, il Ghost fa un passo verso di lui attraverso i muri, a FOLLOW_SPEED_MS per
 * cella; se Mark sta fermo o è lontano, rallenta, ascolta (DRIFT_STEPS_MS) e riprende il giro dalla tappa più vicina.
 */
export class PatrolGhostAI implements IEnemyAI {
    private readonly _grid: GameGrid;
    private readonly _waypoints: GameCell[];
    private readonly _player: Player;
    private _waypointIndex: number;
    private _actions: CharacterActions[] = [];
    private _following = false;
    /** Dove l'ha sentito l'ultima volta; null se è al suo giro. */
    private _lastHeardCell: GameCell | null = null;
    private _driftSteps = 0;
    private _listenedMS = 0;
    /** La velocità del giro, da rimettere quando smette di seguire. */
    private _patrolSpeedMS: number | null = null;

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

    /** Sta seguendo Mark (GhostEnemy lo fa pulsare). */
    get isFollowing(): boolean {
        return this._following;
    }

    resume(enemy: Enemy): void {
        if (this._patrolSpeedMS !== null) {
            enemy.movementSpeedMS = this._patrolSpeedMS;
            this._patrolSpeedMS = null;
        }
        this._lastHeardCell = null;
        this._actions = [];
        const cell = enemy.currentCell;
        if (!cell || this._waypoints.length === 0) return;
        const index = resumeWaypointIndex(
            this._waypoints, cell, (a, b) => this._grid.findActionsToPathIgnoringWalls(a, b).length);
        if (index !== null) this._waypointIndex = index;
    }

    update(enemy: Enemy, deltaMS: number): CharacterActions {
        const enemyCell = enemy.currentCell;
        const playerCell = this._player.currentCell;
        if (enemyCell && playerCell && this._player.isWalking && distance(enemyCell, playerCell) <= FOLLOW_DISTANCE) {
            if (!this._following) {
                this._following = true;
                // Chi cammina a scatti lo fa ripartire più volte in pochi secondi: gli avvisi si sommerebbero.
                if (!SoundManagerInstance.isPlaying('ghostFollows')) SoundManagerInstance.play('ghostFollows', enemy.worldCenter);
                this._patrolSpeedMS ??= enemy.movementSpeedMS;
                enemy.movementSpeedMS = FOLLOW_SPEED_MS;
            }
            // La cella verso cui Mark sta andando: è lì che si fermerà.
            this._lastHeardCell = this._player.nextCell ?? playerCell;
            this._driftSteps = 0;
            this._listenedMS = 0;
            // Un passo alla volta: Mark intanto si sposta, e alla cella dopo si ricalcola.
            return this._grid.findActionsToPathIgnoringWalls(enemyCell, playerCell)[0] ?? CharacterActions.Idle;
        }
        this._following = false;
        if (this._lastHeardCell && enemyCell) {
            // Si ferma a un passo da dove l'ha sentito: finendogli addosso, il primo passo di Mark sarebbe la morte.
            const speed = DRIFT_STEPS_MS[this._driftSteps];
            const away = distance(enemyCell, this._lastHeardCell);
            if (speed !== undefined && away > 1) {
                this._driftSteps++;
                enemy.movementSpeedMS = speed;
                return this._grid.findActionsToPathIgnoringWalls(enemyCell, this._lastHeardCell)[0] ?? CharacterActions.Idle;
            }
            this._listenedMS += deltaMS;
            // L'ultimo passo dell'inseguimento può finire sulla cella di Mark: lì non si sofferma, lo attraversa.
            if (away > 0 && this._listenedMS < LISTEN_MS) return CharacterActions.Idle;
            this.resume(enemy);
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

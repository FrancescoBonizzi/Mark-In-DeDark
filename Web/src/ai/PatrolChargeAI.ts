import { CharacterActions } from '../interaction/CharacterActions';
import type { IEnemyAI } from './IEnemyAI';
import type { Enemy } from '../characters/Enemy';
import type { GameGrid } from '../grid/GameGrid';
import type { GameCell } from '../grid/GameCell';
import type { Player } from '../characters/Player';
import type { CandlesManager } from '../objects/CandlesManager';
import type { Candle } from '../objects/Candle';
import { PatrolAI } from './PatrolAI';
import { CHARGE_COLOR, ChargeDirectionAI } from './ChargeDirectionAI';
import { checkLineOfSight } from './LineOfSight';

/** Quanto ci mette a chiudere il passo in corso quando vede qualcosa da caricare. */
const HURRY_STEP_MS = 150;

/**
 * Taurus AI — patrols then charges when it sees the player or a candle in LoS.
 */
export class PatrolChargeAI extends PatrolAI implements IEnemyAI {
    private readonly _playerRef: Player;
    private readonly _gridRef: GameGrid;
    private readonly _candlesRef: CandlesManager;
    private readonly _onShake: ((intensity: number) => void) | undefined;

    constructor(
        waypoints: GameCell[],
        grid: GameGrid,
        candlesManager: CandlesManager,
        player: Player,
        onShake?: (intensity: number) => void,
    ) {
        // searchesCandles=false — Taurus charges at them instead
        super(waypoints, grid, candlesManager, player, false);
        this._playerRef = player;
        this._gridRef = grid;
        this._candlesRef = candlesManager;
        this._onShake = onShake;
    }

    override update(enemy: Enemy, deltaMS: number): CharacterActions {
        const target = this._chargeTarget(enemy, enemy.currentCell);
        if (target !== null) {
            const charge = new ChargeDirectionAI(target.direction, this._gridRef, this._candlesRef, this, enemy, this._onShake, !target.candle);
            target.candle?.see(CHARGE_COLOR, () => enemy.currentAI === charge && charge.isThreatening && !enemy.isDying && !enemy.isDead);
            return enemy.setNewAI(charge);
        }
        return super.update(enemy, deltaMS);
    }

    /**
     * A metà passo guarda dalla cella in cui sta arrivando: se vede Mark o una candela chiude il passo subito, e
     * all'arrivo `update` fa partire la carica. Prima reagiva solo al centro della cella, fino a 1,5 s dopo.
     */
    whileMoving(enemy: Enemy): void {
        if (this._chargeTarget(enemy, enemy.nextCell) !== null) {
            enemy.hurryCurrentStep(HURRY_STEP_MS);
        }
    }

    /** La direzione in cui caricare: verso Mark se lo vede (`candle` è null), altrimenti verso la prima candela in vista. */
    private _chargeTarget(enemy: Enemy, fromCell: GameCell | null): { direction: CharacterActions; candle: Candle | null } | null {
        const player = this._playerRef.worldCenter;
        const playerLoS = checkLineOfSight(enemy, player.x, player.y, this._gridRef, 'aheadAndSides', fromCell);
        if (playerLoS !== null && playerLoS.length > 0) return { direction: playerLoS[0]!, candle: null };

        for (const candle of this._candlesRef.candles) {
            if (!candle.isAlive) continue;
            const cx = candle.collisionRectangle.x + candle.collisionRectangle.width / 2;
            const cy = candle.collisionRectangle.y + candle.collisionRectangle.height / 2;
            const candleLoS = checkLineOfSight(enemy, cx, cy, this._gridRef, 'aheadAndSides', fromCell);
            if (candleLoS !== null && candleLoS.length > 0) return { direction: candleLoS[0]!, candle };
        }
        return null;
    }
}

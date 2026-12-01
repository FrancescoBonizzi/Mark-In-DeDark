import { Container, Spritesheet } from 'pixi.js';
import { Enemy, EnemyConfig } from '../Enemy';
import { MarkLight } from '../../lighting/MarkLight';
import { GameGrid } from '../../grid/GameGrid';
import { Player } from '../Player';
import { CandlesManager } from '../../objects/CandlesManager';
import { PatrolChargeAI } from '../../ai/PatrolChargeAI';
import { GameCell } from '../../grid/GameCell';
import { buildFrameAnimation } from '../../animation/frameAnimation';
import { buildEnemyAnimations } from './enemyAnimations';

const SPEED_S = 1.5;
const TORCH_OFFSETS = {
    up:    { x: 25, y: -20 },
    left:  { x:  0, y: -20 },
    right: { x:  0, y: -20 },
    down:  { x: -25, y: -20 },
};

// Su sprite e muri la luce illumina dal corpo verso la testa: col valore di base (60 sopra la luce) restava sulla
// schiena e zampe e giacca erano al buio. Di fronte sta sul corpo; di lato si sposta in avanti verso il muso, di
// schiena in alto verso le corna (e compensa i 25 di lato della luce). Il bagliore a terra non cambia.
const SPRITE_LIGHT_DELTAS = {
    up:    { x: -25, y: -60 },
    left:  { x: -60, y: -30 },
    right: { x:  60, y: -30 },
    down:  { x:   0, y: -20 },
};

// Frame per vista delle animazioni della carica (preparazione e corsa), e quanto dura ciascuno.
const CHARGE_FRAMES = 8;
const CHARGE_FRAME_MS = 125; // gli 8 frame riempiono il secondo di preparazione di ChargeDirectionAI
const RUN_FRAMES = 6;
const RUN_FRAME_MS = 60; // la corsa fa una cella in 100 ms: un ciclo legato alla cella sarebbe illeggibile

const buildTaurusAnim = (sheets: Spritesheet[], dir: string, type: string, count: number, frameMs: number) =>
    buildFrameAnimation(sheets, `Taurus/taurus_${dir}_${type}`, count, true, frameMs);

export class Taurus extends Enemy {
    constructor(
        grid: GameGrid,
        sheets: Spritesheet[],
        objectsContainer: Container,
        objectsNormalContainer: Container,
        startX: number,
        startY: number,
        waypoints: GameCell[],
        player: Player,
        candlesManager: CandlesManager,
        onShake?: (intensity: number) => void,
    ) {
        const animations = buildEnemyAnimations(
            sheets, 'Taurus/taurus',
            { front: 10, back: 9, side: 11 },
            { front: 8, back: 8, side: 8 },
            // Un ciclo di camminata per cella; l'attacco (la cornata su Mark o su una candela) come gli altri mostri.
            { walkCycleMs: SPEED_S * 1000, attackMs: 600 },
        );

        // Extra Taurus animations
        animations.add('TaurusChargeFront', buildTaurusAnim(sheets, 'front', 'charge', CHARGE_FRAMES, CHARGE_FRAME_MS));
        animations.add('TaurusChargeBack',  buildTaurusAnim(sheets, 'back', 'charge', CHARGE_FRAMES, CHARGE_FRAME_MS));
        animations.add('TaurusChargeSide',  buildTaurusAnim(sheets, 'side', 'charge', CHARGE_FRAMES, CHARGE_FRAME_MS));
        animations.add('TaurusRunFront',    buildTaurusAnim(sheets, 'front', 'run', RUN_FRAMES, RUN_FRAME_MS));
        animations.add('TaurusRunBack',     buildTaurusAnim(sheets, 'back', 'run', RUN_FRAMES, RUN_FRAME_MS));
        animations.add('TaurusRunSide',     buildTaurusAnim(sheets, 'side', 'run', RUN_FRAMES, RUN_FRAME_MS));

        animations.play('IdleDown');

        const torch = new MarkLight({
            x: startX + TORCH_OFFSETS.down.x,
            y: startY + TORCH_OFFSETS.down.y,
            z: 31, // C# 46 × (2/3) = 30.7 ≈ 31
            opacity: 0.5, radius: 300, castsShadows: false,
            color1: 0xFF8C5A, color2: 0xE07050, distanceSquared: 2_200, // C# 4_950 × (2/3)²
            // Raggio sugli sprite allargato per la figura larga 96 e alta 80; il pavimento resta a 2 200.
            distanceSquaredForWall: 8_000,
        });

        // Rosso-arancio tenue sugli sprite: il rosso pieno copriva la giacca verde.
        torch.wallOpacityFactor = 0.6;

        const ai = new PatrolChargeAI(waypoints, grid, candlesManager, player, onShake);

        const config: EnemyConfig = {
            startX, startY,
            movementSpeed: SPEED_S,
            animations,
            canGoOverWalls: false,
            torch: { light: torch, offsets: TORCH_OFFSETS, spriteDeltas: SPRITE_LIGHT_DELTAS },
            initialAI: ai,
            killsCandlesOnCollision: true,
            nCellsCandleRange: 3,
            player,
            candlesManager,
        };
        super(grid, objectsContainer, objectsNormalContainer, config);
    }

    /** Taurus cannot die (no death animation). */
    override die(): void {
        // no-op
    }
}

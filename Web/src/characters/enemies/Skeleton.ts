import { Container, Spritesheet } from 'pixi.js';
import { Enemy, EnemyConfig } from '../Enemy';
import { MarkLight } from '../../lighting/MarkLight';
import { GameGrid } from '../../grid/GameGrid';
import { Player } from '../Player';
import { CandlesManager } from '../../objects/CandlesManager';
import { PatrolHunterLineOfSightAI } from '../../ai/PatrolHunterLineOfSightAI';
import { GameCell } from '../../grid/GameCell';
import { buildEnemyAnimations } from './enemyAnimations';

const SPEED_S = 0.6;
// Sulla fiamma della candela, misurata sul primo frame di ogni vista (x), e 60 unità sotto di essa (y): sugli
// sprite la luce si calcola 60 unità più in alto (MarkLight.deltaForWall), così illumina il corpo attorno alla
// fiamma invece della cima del teschio.
const TORCH_OFFSETS = {
    up:    { x: -45, y: 20 },
    left:  { x: -37, y: 28 },
    right: { x:  37, y: 28 },
    down:  { x:  45, y: 28 },
};

export class Skeleton extends Enemy {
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
    ) {
        const animations = buildEnemyAnimations(
            sheets, 'Skeleton/skeleton',
            { front: 9, back: 8, side: 9 },
            { front: 8, back: 8, side: 8 },
            // Un ciclo di camminata per cella; l'attacco dura quanto quello di oggi.
            { walkCycleMs: SPEED_S * 1000, attackMs: 600 },
        );
        animations.play('IdleDown');

        const torch = new MarkLight({
            x: startX + TORCH_OFFSETS.down.x,
            y: startY + TORCH_OFFSETS.down.y,
            z: 31, // C# 46 × (2/3) = 30.7 ≈ 31
            opacity: 0.5, radius: 300, castsShadows: false,
            color1: 0xC476F0, color2: 0x9159B2, distanceSquared: 2_200, // C# 4_950 × (2/3)²
            // Raggio sugli sprite allargato per la figura alta 64, come lo Zombie; il pavimento resta a 2 200.
            distanceSquaredForWall: 5_000,
        });

        const ai = new PatrolHunterLineOfSightAI(waypoints, grid, candlesManager, player);

        const config: EnemyConfig = {
            startX, startY,
            movementSpeed: SPEED_S,
            animations,
            canGoOverWalls: false,
            torch: { light: torch, offsets: TORCH_OFFSETS },
            initialAI: ai,
            killsCandlesOnCollision: true,
            nCellsCandleRange: 3,
            player,
            candlesManager,
        };
        super(grid, objectsContainer, objectsNormalContainer, config);
    }
}

import { Container, Spritesheet } from "pixi.js";
import { PlayerHunterAI } from "../../ai/PlayerHunterAI";
import { GameGrid } from "../../grid/GameGrid";
import { MarkLight } from "../../lighting/MarkLight";
import { CandlesManager } from "../../objects/CandlesManager";
import { Enemy, EnemyConfig } from "../Enemy";
import { Player } from "../Player";
import { buildEnemyAnimations } from "./enemyAnimations";

// Nell'originale accelerava di 0,1 s per cella a ogni candela usata da Mark (GoblinSpeedIncrementForEachCandleTaken):
// lasciato fuori di proposito, perché in partita diventava troppo punitivo.
const BASE_SPEED_S = 0.8;

// Sulla fiamma della candela rubata, misurata sul primo frame di ogni vista. Su sprite e muri illumina dalla
// fiamma stessa (deltaForWall nullo), come lo Scheletro.
const TORCH_OFFSETS = {
  up: { x: -43, y: -24 },
  left: { x: 8, y: -3 },
  right: { x: -8, y: -3 },
  down: { x: 40, y: -21 },
};

export class Goblin extends Enemy {
  constructor(
    grid: GameGrid,
    sheets: Spritesheet[],
    objectsContainer: Container,
    objectsNormalContainer: Container,
    startX: number,
    startY: number,
    player: Player,
    candlesManager: CandlesManager,
  ) {
    const animations = buildEnemyAnimations(
      sheets,
      "Goblin/goblin",
      { front: 10, back: 6, side: 11 },
      { front: 8, back: 8, side: 8 },
      // Un ciclo di camminata per cella; l'attacco come gli altri mostri.
      { walkCycleMs: BASE_SPEED_S * 1000, attackMs: 600 },
    );
    animations.play("IdleDown");

    const torch = new MarkLight({
      x: startX + TORCH_OFFSETS.down.x,
      y: startY + TORCH_OFFSETS.down.y,
      z: 31, // C# 46 × (2/3) = 30.7 ≈ 31
      opacity: 0.5,
      radius: 300,
      castsShadows: false,
      color1: 0xcaf076,
      color2: 0xc3e27c,
      distanceSquared: 2_200, // C# 4_950 × (2/3)²
      // Raggio sugli sprite allargato per la figura rifatta, come lo Scheletro; il pavimento resta a 2 200.
      distanceSquaredForWall: 5_000,
    });
    torch.deltaForWall = { x: 0, y: 0 };

    const ai = new PlayerHunterAI(player, grid, candlesManager);

    const config: EnemyConfig = {
      startX,
      startY,
      movementSpeed: BASE_SPEED_S,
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

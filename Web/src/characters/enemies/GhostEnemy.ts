import { Container, Spritesheet } from "pixi.js";
import { PatrolGhostAI } from "../../ai/PatrolGhostAI";
import { GameCell } from "../../grid/GameCell";
import { GameGrid } from "../../grid/GameGrid";
import { MarkLight } from "../../lighting/MarkLight";
import type { Candle } from "../../objects/Candle";
import { CandlesManager } from "../../objects/CandlesManager";
import { Enemy, EnemyConfig } from "../Enemy";
import { Player } from "../Player";
import { buildEnemyAnimations } from "./enemyAnimations";

const SPEED_S = 1.0;
/** Il verde menta della sua luce, da cui parte la pulsazione mentre segue Mark. */
const LIGHT_COLOR = 0x9ceec0;
/** Un respiro della pulsazione mentre segue Mark. */
const FOLLOW_PULSE_MS = 750;
/** Quanto si accende la sua luce al colmo del respiro. */
const FOLLOW_PULSE_LIGHT = 1.5;
const TORCH_OFFSETS = {
  up: { x: 0, y: 0 },
  left: { x: 0, y: 0 },
  right: { x: 0, y: 0 },
  down: { x: 0, y: 0 },
};

export class GhostEnemy extends Enemy {
  private _pulseMs = 0;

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
      sheets,
      "Ghost/ghost",
      { front: 9, back: 8, side: 9 },
      { front: 8, back: 8, side: 8 },
      // Un ciclo di volo per cella; l'attacco dura quanto quello del Ghost originale (8 frame da 150 ms). Fluttua
      // anche da fermo: sul primo frame del volo sembrerebbe appeso.
      { walkCycleMs: SPEED_S * 1000, attackMs: 1200, idleMoves: true },
    );
    animations.play("IdleDown");

    const torch = new MarkLight({
      x: startX,
      y: startY,
      z: 31, // C# 46 × (2/3) = 30.7 ≈ 31
      opacity: 1.0,
      radius: 300,
      color1: LIGHT_COLOR,
      color2: 0xefc0e3,
      distanceSquared: 2_200, // C# 4_950 × (2/3)²
      // Raggio sugli sprite allargato per la figura rifatta, come Scheletro e Goblin; il pavimento resta a 2 200.
      distanceSquaredForWall: 5_000,
      // Unica luce senza ombre: il fantasma vola sopra i muri, che quindi non gli fanno ombra (e da sopra un muro le
      // celle vicine taglierebbero il suo alone a trapezi a ogni passo).
      castsShadows: false,
    });
    torch.deltaForWall = { x: 0, y: -30 };

    const ai = new PatrolGhostAI(waypoints, grid, player);

    const config: EnemyConfig = {
      startX,
      startY,
      movementSpeed: SPEED_S,
      animations,
      canGoOverWalls: true,
      torch: { light: torch, offsets: TORCH_OFFSETS },
      initialAI: ai,
      killsCandlesOnCollision: true,
      nCellsCandleRange: null,
      player,
      candlesManager,
      killCandleDurationMS: 250,
      // Un colpo dura 1,2 s: con tre, la morte partiva dopo 3,6 s.
      killStrikes: 2,
    };
    super(grid, objectsContainer, objectsNormalContainer, config);
  }

  override update(deltaMS: number): void {
    super.update(deltaMS);
    // Mentre segue Mark pulsa lento, dal verde menta al bianco, e la sua luce respira con lui: è il segnale che
    // l'ha sentito. Per la sua strada non pulsa.
    const following = this.currentAI instanceof PatrolGhostAI && this.currentAI.isFollowing;
    if (following) {
      this._pulseMs += deltaMS;
      const pulse = (1 - Math.cos((this._pulseMs / FOLLOW_PULSE_MS) * Math.PI * 2)) / 2;
      this._mainSprite.tint = mix(LIGHT_COLOR, 0xffffff, pulse);
      if (this.surroundingLight) this.surroundingLight.opacity = 1 + pulse * FOLLOW_PULSE_LIGHT;
    } else if (this._pulseMs > 0) {
      this._pulseMs = 0;
      this._mainSprite.tint = 0xffffff;
      if (this.surroundingLight) this.surroundingLight.opacity = 1;
    }
  }

  /** Ghost cannot die. */
  override die(): void {
    // no-op
  }

  override get canTriggerFloorTraps(): boolean {
    return false;
  }

  /** Ghost only attacks moving players. */
  protected override customConditionToAttackPlayer(): boolean {
    return this._player.isWalking;
  }

  /** Ghost instantly kills candle (250ms) without walking. C#: Ghost.KillCandleLogic calls possibleCandle.Die directly. */
  protected override killCandleLogic(candle: Candle): void {
    candle.die(250);
  }
}


/** Fra due colori RGB, con t da 0 (a) a 1 (b). */
function mix(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 0xff) * (1 - t) + ((b >> shift) & 0xff) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

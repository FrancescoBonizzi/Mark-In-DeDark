import { Container, Spritesheet } from "pixi.js";
import { PatrolGhostAI } from "../../ai/PatrolGhostAI";
import { GameCell } from "../../grid/GameCell";
import { GameGrid } from "../../grid/GameGrid";
import { segnaRiflesso } from "../../lighting/piedi";
import { tryGetTexture } from "../../assets/AssetsLoader";
import { MarkLight } from "../../lighting/MarkLight";
import type { Candle } from "../../objects/Candle";
import { CandlesManager } from "../../objects/CandlesManager";
import { Enemy, EnemyConfig } from "../Enemy";
import { Player } from "../Player";
import { FEET_BELOW_CENTER } from "../../world/pixelGrid";
import { buildEnemyAnimations } from "./enemyAnimations";

const SPEED_S = 1.0;
/** Il verde menta della sua luce, da cui parte la pulsazione mentre segue Mark. */
const LIGHT_COLOR = 0x9ceec0;
/** Un respiro della pulsazione mentre segue Mark. */
const FOLLOW_PULSE_MS = 750;
/** Quanto si accende la sua luce al colmo del respiro. */
const FOLLOW_PULSE_LIGHT = 1.5;
/** In quanto la pulsazione si spegne quando perde Mark. */
const CALM_MS = 600;
const TORCH_OFFSETS = {
  up: { x: 0, y: 0 },
  left: { x: 0, y: 0 },
  right: { x: 0, y: 0 },
  down: { x: 0, y: 0 },
};

export class GhostEnemy extends Enemy {
  private _pulseMs = 0;
  /** Da 0 a 1, quanto si vede la pulsazione: si spegne piano quando perde Mark. */
  private _pulseStrength = 0;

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
      // Un ciclo di volo per cella; l'attacco dura quanto 8 frame da 150 ms. Fluttua
      // anche da fermo: sul primo frame del volo sembrerebbe appeso.
      { walkCycleMs: SPEED_S * 1000, attackMs: 1200, idleMoves: true },
    );
    animations.play("IdleDown");

    const torch = new MarkLight({
      x: startX,
      y: startY,
      // Vola alto: la sua luce arriva più lontano di quella degli altri mostri, e non brucia la sua stessa figura.
      z: 64,
      opacity: 1.0,
      radius: 300,
      color1: LIGHT_COLOR,
      color2: 0xefc0e3,
      distanceSquared: 6_000,
      distanceSquaredForWall: 10_000,
      // Unica luce senza ombre: il fantasma vola sopra i muri, che quindi non gli fanno ombra (e da sopra un muro le
      // celle vicine taglierebbero il suo alone a trapezi a ogni passo).
      castsShadows: false,
    });
    torch.deltaForWall = { x: 0, y: -30 };
    // Il chiarore a terra sotto di lui: più a sud, nei corridoi finiva coperto dal muro davanti.
    torch.deltaForGround = { x: 0, y: FEET_BELOW_CENTER };
    // Senza, sopra un blocco di muri non accendeva niente e sembrava spento.
    torch.isAboveWalls = true;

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
    // Nell'acqua si vede chi era: il bambino che si è nascosto.
    const riflesso = tryGetTexture(sheets, "Grounds/ambientazione6/Objects/riflesso_ghost");
    if (riflesso) segnaRiflesso(this._mainSprite, riflesso);
  }

  override update(deltaMS: number): void {
    super.update(deltaMS);
    // Mentre segue Mark pulsa lento, dal verde menta al bianco, e la sua luce respira con lui: è il segnale che
    // l'ha sentito. Per la sua strada non pulsa.
    if (!this.isFollowing && this._pulseStrength === 0) return;
    this._pulseStrength = this.isFollowing ? 1 : Math.max(0, this._pulseStrength - deltaMS / CALM_MS);
    this._pulseMs = this._pulseStrength > 0 ? this._pulseMs + deltaMS : 0;
    const pulse = (1 - Math.cos((this._pulseMs / FOLLOW_PULSE_MS) * Math.PI * 2)) / 2;
    this._mainSprite.tint = mix(0xffffff, mix(LIGHT_COLOR, 0xffffff, pulse), this._pulseStrength);
    if (this.surroundingLight) this.surroundingLight.opacity = 1 + pulse * FOLLOW_PULSE_LIGHT * this._pulseStrength;
  }

  /** Ha sentito Mark e lo sta seguendo. */
  get isFollowing(): boolean {
    return this.currentAI instanceof PatrolGhostAI && this.currentAI.isFollowing;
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

  /** Ghost instantly kills candle (250ms) without walking. */
  protected override killCandleLogic(candle: Candle): void {
    candle.die(250);
  }
}


/** Fra due colori RGB, con t da 0 (a) a 1 (b). */
function mix(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 0xff) * (1 - t) + ((b >> shift) & 0xff) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

import { Sprite, type Spritesheet, type Texture } from "pixi.js";
import { getTexture, tryGetTexture } from "../assets/AssetsLoader";
import { CELL_SIZE, type GameCell } from "../grid/GameCell";
import type { GameGrid } from "../grid/GameGrid";
import type { ObjectGlow, ShadowSystem } from "../lighting/ShadowSystem";
import { cellsInSight } from "./cellsInSight";
import { dimmed, heartbeat } from "./Heart";

const FOLDER = "Grounds/ambientazione8";
const FRAMES = 16;
/** Il bambino si sveglia da qui, e si riaddormenta quando Mark è più lontano. */
const WAKE_DISTANCE = 1.35 * CELL_SIZE;
const SLEEP_DISTANCE = 1.8 * CELL_SIZE;
const WAKE_FRAME_MS = 95;
const SLEEP_FRAME_MS = 150;
/** Sveglio, respira: va e viene fra gli ultimi fotogrammi. */
const BREATH = 3;
const BREATH_FRAME_MS = 260;

const WARM = 0xd8a888;
const WARM_FRAMES = 6;

interface WalledChild {
  readonly cell: GameCell;
  readonly x: number;
  readonly sprite: Sprite;
  readonly normal: Sprite;
  readonly frames: readonly Texture[];
  readonly normals: readonly Texture[];
  readonly glows: readonly Texture[];
  readonly glow: ObjectGlow;
  /** Da 0, che dorme, a FRAMES - 1. */
  frame: number;
  isAwake: boolean;
  sinceMs: number;
}

/** I bambini murati nelle pareti del Ventre: quando Mark passa si svegliano e tendono le mani, da soli si riaddormentano. */
export class WalledChildren {
  private readonly _children: WalledChild[] = [];
  private _cell: GameCell | null = null;
  private _inSight = new Set<GameCell>();
  private _ms = 0;

  constructor(private readonly _grid: GameGrid, sheets: Spritesheet[], shadows: ShadowSystem) {
    for (let k = 1; k <= 6; k++) {
      const still = tryGetTexture(sheets, `${FOLDER}/SpecialWalls/wall_special_${k}`);
      if (!still || !tryGetTexture(sheets, `${FOLDER}/Bambini/bambino_${k}_1`)) continue;
      const stillNormal = getTexture(sheets, `${FOLDER}/SpecialWalls/wall_special_${k}_normal`);
      const names = Array.from({ length: FRAMES }, (_, i) => `${FOLDER}/Bambini/bambino_${k}_${i + 1}`);
      const frames = names.map((n) => getTexture(sheets, n)), normals = names.map((n) => getTexture(sheets, `${n}_normal`));
      const glows = names.map((n) => getTexture(sheets, `${n}_luce`));
      for (const sprite of _grid.objectsContainer.children) {
        if (!(sprite instanceof Sprite) || sprite.texture !== still) continue;
        const normal = _grid.objectsNormalContainer.children.find(
          (n): n is Sprite => n instanceof Sprite && n.texture === stillNormal && n.x === sprite.x && n.y === sprite.y);
        const x = sprite.x + CELL_SIZE / 2, y = sprite.y + CELL_SIZE / 2;
        const cell = _grid.getCellAtPixel(x, y + CELL_SIZE / 2);
        if (!normal || !cell || cell.isUnLinked) continue;
        const glow: ObjectGlow = { texture: glows[0]!, tint: 0 };
        shadows.objectGlows.set(normal, glow);
        this._children.push({ cell, x, sprite, normal, frames, normals, glows, glow, frame: 0, isAwake: false, sinceMs: 0 });
      }
    }
  }

  update(deltaMS: number, mark: { x: number; y: number }): void {
    this._ms += deltaMS;
    const cell = this._grid.getCellAtPixel(mark.x, mark.y);
    if (cell && cell !== this._cell) {
      this._cell = cell;
      this._inSight = cellsInSight(cell);
    }
    for (const c of this._children) {
      const distance = Math.hypot(mark.x - c.x, mark.y - c.cell.centerY);
      c.isAwake = this._inSight.has(c.cell) && distance < (c.isAwake ? SLEEP_DISTANCE : WAKE_DISTANCE);
      c.sinceMs += deltaMS;
      const last = FRAMES - 1;
      if (c.isAwake && c.frame < last) {
        if (c.sinceMs >= WAKE_FRAME_MS) { c.frame++; c.sinceMs = 0; }
      } else if (!c.isAwake && c.frame > 0) {
        if (c.sinceMs >= SLEEP_FRAME_MS) { c.frame--; c.sinceMs = 0; }
      }
      const breath = c.isAwake && c.frame === last ? Math.floor(c.sinceMs / BREATH_FRAME_MS) % (BREATH * 2) : 0;
      const shown = c.frame - (breath > BREATH ? BREATH * 2 - breath : breath);
      c.sprite.texture = c.frames[shown]!;
      c.normal.texture = c.normals[shown]!;
      // Il caldo è solo dei bambini: si accendono da dentro, col cuore più veloce di quello del Padre.
      const warmth = Math.min(1, c.frame / WARM_FRAMES);
      c.glow.texture = c.glows[shown]!;
      c.glow.tint = dimmed(WARM, warmth * (0.7 + 0.3 * heartbeat(this._ms * 1.7, 0)));
    }
  }
}

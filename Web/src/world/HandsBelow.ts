import { Sprite, type Spritesheet, type Texture } from "pixi.js";
import { getTexture } from "../assets/AssetsLoader";
import { LinkDirection } from "../grid/enums";
import { CELL_SIZE, type GameCell } from "../grid/GameCell";
import type { GameGrid } from "../grid/GameGrid";
import { variantIndex, VariantSalt } from "../grid/variantHash";
import { Z_GROUND } from "../grid/ZIndexCalculator";
import type { ShadowSystem } from "../lighting/ShadowSystem";
import { cellsInSight } from "./cellsInSight";

const FOLDER = "Grounds/ambientazione8/SottoPelle";
const GRIP_FRAMES = 7;
const GRIP_FRAME_MS = 170;
/** Una cella ogni quante ha qualcuno sotto, e uno ogni quanti è un volto. */
const ONE_IN = 4;
const FACE_ONE_IN = 4;
const WAKE_DISTANCE = 1.5 * CELL_SIZE;
const RISE_MS = 700;
const SINK_MS = 1600;
/** Sopra il pavimento e sotto le vene, che le tengono giù. */
const Z_BELOW_VEINS = Z_GROUND + 0.00000003;
/** Il caldo dei bambini, qui appena un filo: arriva da sotto la pelle. */
const WARM = 0x74402e;

interface Below { readonly cell: GameCell; readonly sprite: Sprite; readonly normal: Sprite; readonly glow: Sprite; readonly frames: readonly (readonly [Texture, Texture, Texture])[]; up: number; ms: number }

/** Chi preme da sotto il pavimento del Ventre: mani che si contraggono e volti addormentati, che affiorano vicino a Mark. */
export class HandsBelow {
  private readonly _all: Below[] = [];
  private _cell: GameCell | null = null;
  private _inSight = new Set<GameCell>();

  constructor(private readonly _grid: GameGrid, sheets: Spritesheet[], shadows: ShadowSystem) {
    const pair = (name: string) => [getTexture(sheets, `${FOLDER}/${name}`), getTexture(sheets, `${FOLDER}/${name}_normal`), getTexture(sheets, `${FOLDER}/${name}_luce`)] as const;
    const hand = Array.from({ length: GRIP_FRAMES }, (_, i) => pair(`mano_${i + 1}`)), face = [pair("volto_1")];
    for (let col = 0; col < _grid.columns; col++) {
      for (let row = 0; row < _grid.rows; row++) {
        const cell = _grid.getCell(col, row);
        // Con un muro a nord o a sud mezza cella è coperta, e una mano tagliata non si riconosce.
        if (!cell || cell.isUnLinked || cell.noDecals || !cell.links.get(LinkDirection.NorthLink) || !cell.links.get(LinkDirection.SouthLink)) continue;
        if (variantIndex(ONE_IN, col, row, VariantSalt.HandBelow) !== 0) continue;
        const frames = variantIndex(FACE_ONE_IN, col, row, VariantSalt.FaceBelow) === 0 ? face : hand;
        const add = (texture: Texture, container: GameGrid["groundContainer"]): Sprite => {
          const s = new Sprite(texture);
          s.position.set(cell.x, cell.y);
          s.zIndex = Z_BELOW_VEINS;
          s.visible = false;
          container.addChild(s);
          return s;
        };
        const glow = add(frames[0]![2], shadows.floorGlowContainer);
        glow.blendMode = "add";
        glow.tint = WARM;
        this._all.push({ cell, frames, glow, sprite: add(frames[0]![0], _grid.groundContainer), normal: add(frames[0]![1], _grid.groundNormalContainer), up: 0, ms: col * 311 });
      }
    }
  }

  update(deltaMS: number, mark: { x: number; y: number }): void {
    const cell = this._grid.getCellAtPixel(mark.x, mark.y);
    if (cell && cell !== this._cell) {
      this._cell = cell;
      this._inSight = cellsInSight(cell);
    }
    for (const b of this._all) {
      const isNear = this._inSight.has(b.cell) && Math.hypot(b.cell.centerX - mark.x, b.cell.centerY - mark.y) < WAKE_DISTANCE;
      b.up = Math.min(1, Math.max(0, b.up + (isNear ? deltaMS / RISE_MS : -deltaMS / SINK_MS)));
      b.sprite.visible = b.normal.visible = b.glow.visible = b.up > 0;
      if (b.up === 0) continue;
      b.ms += deltaMS;
      const [texture, normal, glow] = b.frames[Math.floor(b.ms / GRIP_FRAME_MS) % b.frames.length]!;
      b.sprite.texture = texture;
      b.normal.texture = normal;
      b.glow.texture = glow;
      b.sprite.alpha = b.normal.alpha = b.glow.alpha = b.up * b.up * (3 - 2 * b.up);
    }
  }
}

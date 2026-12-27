import { Sprite, type Spritesheet, type Texture } from "pixi.js";
import { getTexture, tryGetTexture } from "../assets/AssetsLoader";
import { LinkDirection } from "../grid/enums";
import { CELL_SIZE, type GameCell } from "../grid/GameCell";
import type { GameGrid } from "../grid/GameGrid";
import { variantIndex, VariantSalt } from "../grid/variantHash";
import { Z_GROUND_FOOTPRINTS } from "../grid/ZIndexCalculator";
import type { ObjectGlow, ShadowSystem } from "../lighting/ShadowSystem";
import { DIRECTIONS, dimmed, heartbeat, stepsFrom } from "./Heart";

const FOLDER = "Grounds/ambientazione8";
const VARIANTS = 2;
const LETTERS: Readonly<Record<LinkDirection, string>> = {
  [LinkDirection.NorthLink]: "N", [LinkDirection.EastLink]: "E", [LinkDirection.SouthLink]: "S", [LinkDirection.WestLink]: "O",
};
/** Il piombo è freddo e livido: il rosso è del muro fragile, il caldo dei bambini. */
const PULSE = 0xa9b8ff;
const FLOOR_STRENGTH = 0.85;
const WALL_STRENGTH = 0.6;
/** Fra un battito e l'altro resta un filo di luce. */
const REST = 0.1;
/** Le vene si vedono solo fin qui, in passi da Mark: oltre disegnerebbero al buio la mappa del livello. */
const SEEN_STEPS = 5.5;

interface Vein { readonly cell: GameCell; readonly steps: number; readonly strength: number; readonly set: (tint: number) => void }

/**
 * Le vene di piombo del Ventre del Padre: a terra un solo albero, che da ogni cella porta alla chiave, il suo cuore; sui muri quelle
 * disegnate. Il battito ci corre dentro verso la chiave.
 */
export class Veins {
  private readonly _veins: Vein[] = [];
  private _ms = 0;
  private _cell: GameCell | null = null;
  private _near: ReturnType<typeof stepsFrom> = new Map();

  constructor(private readonly _grid: GameGrid, sheets: Spritesheet[], shadows: ShadowSystem) {
    const cells: GameCell[] = [];
    for (let col = 0; col < _grid.columns; col++) {
      for (let row = 0; row < _grid.rows; row++) {
        const cell = _grid.getCell(col, row);
        if (cell && !cell.isUnLinked) cells.push(cell);
      }
    }
    // Le stanze che un muro fragile separa dalla chiave hanno un albero loro, finché il muro è su.
    const tree: ReturnType<typeof stepsFrom> = new Map();
    const heart = _grid.getCell(_grid.keyCol, _grid.keyRow);
    for (const from of heart ? [heart, ...cells] : cells) {
      if (!tree.has(from)) for (const [cell, step] of stepsFrom(from)) tree.set(cell, step);
    }

    for (const cell of cells) {
      const own = tree.get(cell)!;
      const mask = DIRECTIONS.filter((d) => {
        const next = cell.links.get(d);
        return next && (own.via === next || tree.get(next)?.via === cell);
      }).map((d) => LETTERS[d]).join("");
      if (!mask) continue;
      const name = `${FOLDER}/Vene/vena_${mask}_${variantIndex(VARIANTS, cell.col, cell.row, VariantSalt.Path) + 1}`;
      const texture = getTexture(sheets, name);
      const add = (t: Texture, container: GameGrid["groundContainer"]): Sprite => {
        const s = new Sprite(t);
        s.position.set(cell.x, cell.y);
        s.zIndex = Z_GROUND_FOOTPRINTS;
        container.addChild(s);
        return s;
      };
      add(texture, _grid.groundContainer);
      add(getTexture(sheets, `${name}_normal`), _grid.groundNormalContainer);
      const glow = add(texture, shadows.floorGlowContainer);
      glow.blendMode = "add";
      this._veins.push({ cell, steps: own.steps, strength: FLOOR_STRENGTH, set: (tint) => { glow.tint = tint; glow.visible = tint !== 0; } });
    }

    const glowOf = new Map<Texture, Texture>();
    for (const piece of ["RandomWalls/wall_horizontal", "RandomPillars/pillar", "SpecialWalls/wall_special"]) {
      for (let k = 1; k <= 6; k++) {
        const normal = tryGetTexture(sheets, `${FOLDER}/${piece}_${k}_normal`);
        const glow = tryGetTexture(sheets, `${FOLDER}/${piece}_${k}_luce`);
        if (normal && glow) glowOf.set(normal, glow);
      }
    }
    for (const sprite of _grid.objectsNormalContainer.children) {
      const texture = sprite instanceof Sprite ? glowOf.get(sprite.texture) : undefined;
      if (!texture) continue;
      // La faccia di un muro si vede dalla cella che ha sotto.
      const x = sprite.x + texture.width / 2, y = sprite.y + texture.height;
      const cell = [0, 1, -1].map((dx) => _grid.getCellAtPixel(x + dx * CELL_SIZE / 2, y)).find((c) => c && tree.has(c));
      if (!cell) continue;
      const glow: ObjectGlow = { texture, tint: 0 };
      shadows.objectGlows.set(sprite, glow);
      this._veins.push({ cell, steps: tree.get(cell)!.steps, strength: WALL_STRENGTH, set: (tint) => { glow.tint = tint; } });
    }
  }

  update(deltaMS: number, mark: { x: number; y: number }): void {
    this._ms += deltaMS;
    const cell = this._grid.getCellAtPixel(mark.x, mark.y);
    if (cell && cell !== this._cell) {
      this._cell = cell;
      this._near = stepsFrom(cell);
    }
    for (const v of this._veins) {
      const steps = this._near.get(v.cell)?.steps ?? Infinity;
      if (steps > SEEN_STEPS + 1) {
        v.set(0);
        continue;
      }
      // La distanza vera, non i passi interi: o la luce scatterebbe a ogni cella.
      const far = Math.hypot(v.cell.centerX - mark.x, v.cell.centerY - mark.y) / CELL_SIZE;
      const seen = Math.min(1, Math.max(0, (SEEN_STEPS - far) / 3));
      v.set(dimmed(PULSE, seen * v.strength * (REST + (1 - REST) * heartbeat(this._ms, v.steps))));
    }
  }
}

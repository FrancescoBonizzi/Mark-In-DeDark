import { Sprite, type Spritesheet, type Texture } from "pixi.js";
import { countNumbered, getAmbientazioneTextures } from "../assets/AssetsLoader";
import type { Character } from "../characters/Character";
import { LinkDirection, ObjectTypes } from "../grid/enums";
import { CELL_SIZE } from "../grid/GameCell";
import type { GameGrid } from "../grid/GameGrid";
import { variantIndex, VariantSalt } from "../grid/variantHash";
import { Z_GROUND_OBJECTS } from "../grid/ZIndexCalculator";
import { piedeDi } from "../lighting/piedi";
import { WALL_BASE, type ShadowSystem } from "../lighting/ShadowSystem";
import { SoundManagerInstance } from "../services/SoundInstance";
import { FEET_BELOW_CENTER } from "./pixelGrid";

/** Una cella su quante ha una pozza, oltre a quelle sotto i pezzi che nell'acqua si vedono diversi. */
const ONE_IN = 7;
/** Le forme per quei pezzi (`CELLE_POZZE` in `strumenti/pulisci-immagini.py`): lunga verso chi guarda se sotto c'è posto, o corta. */
const UNDER_PIECE = { long: 5, short: 4 };
/** In media, ogni quanto cade una goccia in una pozza. */
const DROP_MS = 9000;
/** Ogni quanto un passo nell'acqua fa un cerchio. */
const STEP_MS = 320;

/** Una pozza più grande della cella scavalca le vicine: solo se sono pavimento, senza muri in mezzo. */
function isOpen(grid: GameGrid, col: number, row: number, w: number, h: number): boolean {
  for (let c = col; c < col + w; c++) {
    for (let r = row; r < row + h; r++) {
      const cell = grid.getCell(c, r);
      if (!cell || cell.isUnLinked) return false;
      // Lo stesso muro può essere scritto da una parte o dall'altra del confine.
      if (c < col + w - 1 && (cell.walls.has(LinkDirection.EastLink) || grid.getCell(c + 1, r)?.walls.has(LinkDirection.WestLink))) return false;
      if (r < row + h - 1 && (cell.walls.has(LinkDirection.SouthLink) || grid.getCell(c, r + 1)?.walls.has(LinkDirection.NorthLink))) return false;
    }
  }
  return true;
}

/**
 * Le pozzanghere di un'ambientazione che le ha (`Pozzanghere/pozza_K`). Chi fa il livello non le mette: ce n'è una sotto ogni
 * pezzo che nell'acqua si vede diverso (`X_riflesso`), o quel riflesso non si vedrebbe mai, e altre le sceglie la cella.
 */
export class Puddles {
  private readonly _pools: { x: number; y: number; w: number; h: number; nextDrop: number }[] = [];
  /** Le celle già prese: due pozze sovrapposte si vedrebbero coi bordi una dentro l'altra. */
  private readonly _taken = new Set<string>();
  private _stepMs = 0;

  constructor(
    private readonly _grid: GameGrid,
    private readonly _sheets: Spritesheet[],
    private readonly _ambientazioneId: number,
    private readonly _shadows: ShadowSystem,
    reflections: ReadonlyMap<Texture, Texture>,
  ) {
    const shapes = countNumbered(_sheets, _ambientazioneId, "Pozzanghere/pozza");
    if (shapes === 0) return;
    // Un oggetto a terra o una lucina dentro l'acqua sembrerebbero galleggiare. Un arredo no: sta contro il muro, e ci si specchia.
    const onFloor = [
      ..._grid.environmentObjectPlacements.filter(({ objectType: t }) => t !== ObjectTypes.ArredoAMuro1 && t !== ObjectTypes.ArredoAMuro2),
      ..._grid.brazierPlacements, ..._grid.memoryPlacements, ..._grid.candlePlacements, ..._grid.trapPlacements,
      ...(_grid.hasKey ? [{ col: _grid.keyCol, row: _grid.keyRow }] : []),
    ];
    for (const { col, row } of onFloor) this._taken.add(`${col},${row}`);
    for (const piece of _grid.objectsContainer.children) {
      if (!(piece instanceof Sprite) || !reflections.has(piece.texture)) continue;
      const foot = piedeDi(piece);
      if (!foot) continue;
      const col = Math.floor((piece.x + (0.5 - piece.anchor.x) * piece.width) / CELL_SIZE);
      const row = Math.floor((foot.y + (foot.luce === "altezza" ? WALL_BASE : 0)) / CELL_SIZE);
      if (!this._add(col, row, UNDER_PIECE.long)) this._add(col, row, UNDER_PIECE.short);
    }
    for (let col = 0; col < _grid.columns; col++) {
      for (let row = 0; row < _grid.rows; row++) {
        if (variantIndex(ONE_IN, col, row, VariantSalt.Puddle) === 0) this._add(col, row, variantIndex(shapes, col, row, VariantSalt.PuddleShape) + 1);
      }
    }
  }

  /** Una pozza che comincia da questa cella; false, e niente pozza, se non ci sta. */
  private _add(col: number, row: number, shape: number): boolean {
    const [texture, rimTexture] = getAmbientazioneTextures(this._sheets, this._ambientazioneId, [`Pozzanghere/pozza_${shape}`, `Pozzanghere/bordo_${shape}`]);
    const w = texture!.width > CELL_SIZE ? 2 : 1;
    const h = texture!.height > CELL_SIZE ? 2 : 1;
    const cells = Array.from({ length: w * h }, (_, i) => `${col + (i % w)},${row + Math.floor(i / w)}`);
    if (!isOpen(this._grid, col, row, w, h) || cells.some((c) => this._taken.has(c))) return false;
    for (const c of cells) this._taken.add(c);
    const water = new Sprite(texture!);
    water.anchor.set(0.5);
    water.position.set((col + w / 2) * CELL_SIZE, (row + h / 2) * CELL_SIZE);
    this._shadows.waterContainer.addChild(water);
    // Il sale che l'acqua ha lasciato asciugando, attorno alla pozza.
    const rim = new Sprite(rimTexture!);
    rim.anchor.set(0.5);
    rim.position.copyFrom(water.position);
    rim.zIndex = Z_GROUND_OBJECTS;
    this._grid.groundContainer.addChild(rim);
    this._pools.push({ x: water.x, y: water.y, w: texture!.width, h: texture!.height, nextDrop: Math.random() * DROP_MS });
    return true;
  }

  update(deltaMS: number, walkers: readonly Character[]): void {
    for (const p of this._pools) {
      p.nextDrop -= deltaMS;
      if (p.nextDrop > 0) continue;
      p.nextDrop = DROP_MS * (0.5 + Math.random());
      const drop = { x: p.x + (Math.random() - 0.5) * p.w * 0.6, y: p.y + (Math.random() - 0.5) * p.h * 0.5 };
      this._shadows.addRipple(drop.x, drop.y);
      SoundManagerInstance.play("waterDrop", drop);
    }
    this._stepMs += deltaMS;
    if (this._stepMs < STEP_MS) return;
    this._stepMs = 0;
    for (const w of walkers) {
      if (!w.isMoving) continue;
      if (this.isWading(w)) this._shadows.addRipple(w.mainSprite.x, w.mainSprite.y + FEET_BELOW_CENTER, 0.8);
    }
  }

  /** Ha i piedi nell'acqua. */
  isWading(walker: Character): boolean {
    const { x } = walker.mainSprite;
    const y = walker.mainSprite.y + FEET_BELOW_CENTER;
    return this._pools.some((p) => ((x - p.x) / (p.w / 2)) ** 2 + ((y - p.y) / (p.h / 2)) ** 2 < 1);
  }
}

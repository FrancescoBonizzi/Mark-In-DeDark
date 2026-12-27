import { Container, Sprite, type Spritesheet, type Texture } from "pixi.js";
import { buildFrameAnimation } from "../animation/frameAnimation";
import type { SpriteAnimation } from "../animation/SpriteAnimation";
import { getTexture } from "../assets/AssetsLoader";
import { LinkDirection } from "../grid/enums";
import type { GameCell } from "../grid/GameCell";
import type { GameGrid } from "../grid/GameGrid";
import { VariantSalt, variantIndex } from "../grid/variantHash";
import { zForCharacter } from "../grid/ZIndexCalculator";
import { segnaPiede } from "../lighting/piedi";
import { createNormalTwin } from "../objects/normalTwin";
import Numbers from "../services/Numbers";
import type Camera from "./Camera";
import { FEET_BELOW_CENTER, GAME_PIXEL_UNITS, GAME_PIXELS_H, GAME_PIXELS_W, toGamePixel } from "./pixelGrid";

const FOLDER = "Grounds/ambientazione9";
/** Ogni ciuffo ha nove fotogrammi: 4 è dritto, 0 tutto piegato a sinistra, 8 a destra (`pulisci-immagini.py cresciuto`). */
const STRAIGHT = 4;
/** Quante volte su dodici nasce ogni pianta: l'erba è la protagonista, i fiori sono pochi. */
const PLANTS = ["erba", "erba", "erba", "erba", "spighe", "spighe", "spighe", "margherite", "margherite", "papaveri", "fiordalisi", "soffione"] as const;
const TUFTS_PER_CELL = 4;
/** Dove può stare la base di un ciuffo nella cella, in pixel di gioco: più su lo copre la siepe a nord. */
const TUFT_ROWS = { from: 30, to: 70 } as const;
/** Le righe del solco, dove l'erba non cresce. */
const PATH_ROWS = { from: 38, to: 66 } as const;
/** Mark sposta i ciuffi entro questa distanza dai suoi piedi, in unità di mondo. */
const PUSH = { x: 62, y: 44 } as const;
const SPRING = 70;
const DAMPING = 7;

const BUTTERFLIES = 6;
/** Una farfalla posata se ne va quando Mark le arriva così vicino, in unità di mondo. */
const SCARED_AT = 170;
const SEEDS = 34;
const SEEDS_PER_PUFF = 9;

interface Tuft {
  sprite: Sprite;
  normal: Sprite;
  frames: readonly Texture[];
  normals: readonly Texture[];
  plant: (typeof PLANTS)[number];
  bend: number;
  speed: number;
  frame: number;
  hasSeeds: boolean;
}

interface Butterfly {
  sprite: Sprite;
  frames: readonly Texture[];
  x: number;
  y: number;
  target: Tuft;
  restMs: number;
  phase: number;
}

interface Seed {
  sprite: Sprite;
  x: number;
  y: number;
  speed: number;
  phase: number;
  /** Secondi che restano a un seme soffiato via da Mark; null a quelli che attraversano sempre lo schermo. */
  left: number | null;
}

/** Dove il corridoio di siepi si apre nel prato: lì Mark posa la candela. */
export function clearing(grid: GameGrid): GameCell | null {
  const open = grid.roomCells.filter((c) => grid.isPathCell(c) && !c.walls.has(LinkDirection.NorthLink) && !c.walls.has(LinkDirection.SouthLink));
  const fromStart = (c: GameCell): number => Math.hypot(c.col - grid.playerStartCol, c.row - grid.playerStartRow);
  return open.sort((a, b) => fromStart(a) - fromStart(b))[0] ?? null;
}

const wrap = (v: number, from: number, span: number): number => from + ((((v - from) % span) + span) % span);

/**
 * Ciò che si muove nel giardino cresciuto: l'erba alta, che il vento piega e Mark sposta passando, le farfalle che vanno di fiore in fiore e i semi
 * di soffione dove all'andata cadeva la neve. E la candela di Mark, l'unica del gioco che nessuno ha spento.
 */
export class WildGarden {
  private readonly _tufts: Tuft[] = [];
  private readonly _flowers: Tuft[];
  private readonly _butterflies: Butterfly[] = [];
  private readonly _seeds: Seed[] = [];
  private readonly _air = new Container();
  private readonly _seedTexture: Texture;
  private readonly _laidCandle: SpriteAnimation;
  private _candle: { sprite: Sprite; normal: Sprite } | null = null;
  private _seconds = 0;

  constructor(sheets: Spritesheet[], private readonly _grid: GameGrid, private readonly _camera: Camera, air: Container) {
    this._laidCandle = buildFrameAnimation(sheets, "Player/player_laid_candle", 5);
    const clear = clearing(_grid);
    for (const cell of _grid.roomCells) this._plant(sheets, _grid, cell, cell === clear);
    this._flowers = this._tufts.filter((t) => t.plant !== "erba" && t.plant !== "spighe");

    for (let i = 0; i < BUTTERFLIES && this._flowers.length > 0; i++) {
      const frames = [1, 2, 3].map((f) => getTexture(sheets, `${FOLDER}/Vita/farfalla_${(i % 3) + 1}_${f}`));
      const target = this._flowers[(i * 7) % this._flowers.length]!;
      const sprite = new Sprite(frames[0]);
      this._air.addChild(sprite);
      this._butterflies.push({ sprite, frames, target, x: target.sprite.x, y: this._top(target), restMs: 800 * i, phase: i * 1.7 });
    }
    this._seedTexture = getTexture(sheets, `${FOLDER}/Vita/seme`);
    for (let i = 0; i < SEEDS; i++) {
      this._addSeed(Math.random() * GAME_PIXELS_W * GAME_PIXEL_UNITS, Math.random() * GAME_PIXELS_H * GAME_PIXEL_UNITS, null);
    }
    air.addChild(this._air);
  }

  /** `walker`: il centro di Mark, in unità di mondo. */
  update(deltaMS: number, walker: { x: number; y: number }): void {
    const dt = Math.min(deltaMS, 50) / 1000;
    this._seconds += dt;
    this._updateTufts(dt, walker.x, walker.y + FEET_BELOW_CENTER);
    this._updateButterflies(dt, walker);
    this._updateSeeds(dt);
    if (this._candle) {
      this._laidCandle.update(deltaMS);
      this._candle.sprite.texture = this._laidCandle.currentFrame;
      this._candle.normal.texture = this._laidCandle.currentNormalFrame!;
    }
  }

  /** Mark ha posato la candela: resta lì, accesa. `x` e `y`: il centro di Mark, perché la candela è disegnata sulla sua tela. */
  layCandle(x: number, y: number): void {
    const sprite = new Sprite(this._laidCandle.currentFrame);
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    sprite.zIndex = zForCharacter(y) + 0.0001;
    segnaPiede(sprite, y + FEET_BELOW_CENTER);
    this._grid.objectsContainer.addChild(sprite);
    this._candle = { sprite, normal: createNormalTwin(sprite, this._laidCandle.currentNormalFrame!, this._grid.objectsNormalContainer) };
  }

  private _plant(sheets: Spritesheet[], grid: GameGrid, cell: GameCell, isClear: boolean): void {
    const pick = (count: number, n: number): number => variantIndex(count, cell.col * 16 + n, cell.row, VariantSalt.WildGrass);
    const isPath = grid.isPathCell(cell);
    // Davanti a chiave, nastrini, oggetti e candela l'erba non cresce: li nasconderebbe.
    const isBusy = isClear || grid.hasSomethingToSee(cell);
    for (let i = 0; i < TUFTS_PER_CELL; i++) {
      const px = 6 + i * 18 + pick(9, i);
      const py = TUFT_ROWS.from + pick(TUFT_ROWS.to - TUFT_ROWS.from, 4 + i);
      if (isPath && py > PATH_ROWS.from && py < PATH_ROWS.to) continue;
      if (isBusy && py > PATH_ROWS.from) continue;
      // La siepe a sud copre il fondo della cella: un ciuffo lì sporgerebbe dalla sua cima.
      if (cell.walls.has(LinkDirection.SouthLink) && py > 60) continue;
      const plant = PLANTS[pick(PLANTS.length, 8 + i)]!;
      const names = Array.from({ length: STRAIGHT * 2 + 1 }, (_, f) => `${FOLDER}/Ciuffi/${plant}_${f}`);
      const frames = names.map((n) => getTexture(sheets, n)), normals = names.map((n) => getTexture(sheets, `${n}_normal`));
      const sprite = new Sprite(frames[STRAIGHT]);
      sprite.anchor.set(0.5, 1);
      sprite.position.set(cell.x + px * GAME_PIXEL_UNITS, cell.y + py * GAME_PIXEL_UNITS);
      sprite.zIndex = zForCharacter(sprite.y - FEET_BELOW_CENTER);
      segnaPiede(sprite, sprite.y);
      grid.objectsContainer.addChild(sprite);
      const normal = createNormalTwin(sprite, normals[STRAIGHT]!, grid.objectsNormalContainer);
      this._tufts.push({ sprite, normal, frames, normals, plant, bend: 0, speed: 0, frame: STRAIGHT, hasSeeds: plant === "soffione" });
    }
  }

  private _updateTufts(dt: number, feetX: number, feetY: number): void {
    const t = this._seconds;
    for (const tuft of this._tufts) {
      const { x, y } = tuft.sprite;
      // Il vento passa a ondate da sinistra a destra.
      const wave = Math.sin(x * 0.0045 - t * 0.9);
      const wind = 0.5 + wave * 0.9 + Math.sin(t * 2.3 + x * 0.05 + y * 0.03) * 0.45;
      const dx = (x - feetX) / PUSH.x, dy = (y - feetY) / PUSH.y;
      const near = 1 - Math.hypot(dx, dy);
      const push = near > 0 ? (dx >= 0 ? 1 : -1) * (1.5 + near * 4) : 0;
      if (push && tuft.hasSeeds) {
        tuft.hasSeeds = false;
        for (let i = 0; i < SEEDS_PER_PUFF; i++) this._addSeed(x + Numbers.randomBetween(-20, 20), y - Numbers.randomBetween(40, 70), Numbers.randomBetween(3, 6));
      }
      tuft.speed += ((push || wind) - tuft.bend) * SPRING * dt - tuft.speed * DAMPING * dt;
      tuft.bend += tuft.speed * dt;
      const frame = Numbers.clamp(Math.round(tuft.bend), -STRAIGHT, STRAIGHT) + STRAIGHT;
      if (frame === tuft.frame) continue;
      tuft.frame = frame;
      tuft.sprite.texture = tuft.frames[frame]!;
      tuft.normal.texture = tuft.normals[frame]!;
    }
  }

  private _updateButterflies(dt: number, walker: { x: number; y: number }): void {
    for (const b of this._butterflies) {
      b.phase += dt;
      const isScared = Math.hypot(b.x - walker.x, b.y - walker.y) < SCARED_AT;
      if (b.restMs > 0) {
        b.restMs -= dt * 1000;
        if (isScared) b.restMs = 0;
        if (b.restMs <= 0) b.target = this._flowers[Math.floor(Math.random() * this._flowers.length)]!;
      } else {
        const tx = b.target.sprite.x, ty = this._top(b.target);
        const distance = Math.hypot(tx - b.x, ty - b.y);
        if (distance < 8) {
          b.restMs = Numbers.randomBetween(1800, 5200);
        } else {
          const step = Math.min(distance, (isScared ? 210 : 115) * dt);
          b.x += ((tx - b.x) / distance) * step + Math.sin(b.phase * 5.1) * 70 * dt;
          b.y += ((ty - b.y) / distance) * step + Math.cos(b.phase * 7.3) * 110 * dt;
        }
      }
      // In volo batte in fretta, posata apre e chiude piano.
      const beat = b.restMs > 0 ? b.phase * 1.3 : b.phase * 11;
      b.sprite.texture = b.frames[[0, 1, 2, 1][Math.floor(beat) % 4]!]!;
      b.sprite.position.set(toGamePixel(b.x - b.sprite.width / 2), toGamePixel(b.y - b.sprite.height));
    }
  }

  private _updateSeeds(dt: number): void {
    const left = this._camera.x - 40, top = this._camera.y - this._camera.height - 40;
    const w = this._camera.width + 80, h = this._camera.height + 80;
    for (let i = this._seeds.length - 1; i >= 0; i--) {
      const s = this._seeds[i]!;
      const t = this._seconds + s.phase;
      s.x += (s.speed + 26 * Math.sin(t * 0.5)) * dt;
      s.y += (9 * Math.sin(t * 0.9) - (s.left === null ? 3 : 22)) * dt;
      if (s.left === null) {
        s.x = wrap(s.x, left, w);
        s.y = wrap(s.y, top, h);
      } else {
        s.left -= dt;
        s.sprite.alpha = Numbers.clamp(s.left, 0, 1);
        if (s.left <= 0) {
          s.sprite.destroy();
          this._seeds.splice(i, 1);
          continue;
        }
      }
      s.sprite.position.set(toGamePixel(s.x), toGamePixel(s.y));
    }
  }

  private _addSeed(x: number, y: number, left: number | null): void {
    const sprite = new Sprite(this._seedTexture);
    this._air.addChild(sprite);
    this._seeds.push({ sprite, x, y, left, speed: Numbers.randomBetween(24, 62), phase: Math.random() * 20 });
  }

  /** La cima di un fiore, dove si posano le farfalle. */
  private _top(tuft: Tuft): number {
    return tuft.sprite.y - 24 * GAME_PIXEL_UNITS;
  }

  destroy(): void {
    this._air.removeFromParent();
    this._air.destroy({ children: true });
    this._candle?.sprite.destroy();
    this._candle?.normal.destroy();
    for (const t of this._tufts) {
      t.sprite.destroy();
      t.normal.destroy();
    }
    this._tufts.length = 0;
  }
}

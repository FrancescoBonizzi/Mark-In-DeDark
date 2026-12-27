import { ImageSource, Rectangle, Sprite, type Spritesheet, Texture } from "pixi.js";
import { tryGetTexture } from "../assets/AssetsLoader";
import { LinkDirection } from "../grid/enums";
import { CELL_SIZE, type GameCell } from "../grid/GameCell";
import type { GameGrid } from "../grid/GameGrid";
import { Z_GROUND_FOOTPRINTS } from "../grid/ZIndexCalculator";
import { PulseMesh } from "../lighting/PulseMesh";
import type { ShadowSystem } from "../lighting/ShadowSystem";
import { SoundManagerInstance } from "../services/SoundInstance";
import { BEAT_MS, BEAT_SPEED, stepsFrom } from "./Heart";
import { CELL_PX, DISTANCE_SCALE, drawVeins } from "./veinDrawing";

const FOLDER = "Grounds/ambientazione8";
/** Il piombo è freddo e livido: il rosso è del muro fragile, il caldo dei bambini. */
const FLOOR_PULSE = [0.5, 0.58, 0.92] as const;
const WALL_PULSE = 0xa9b8ff;
/** Le vene si vedono solo fin qui, in passi da Mark: oltre disegnerebbero al buio la mappa del livello. */
const SEEN_STEPS = 5.5;
const SEEN_FADE_MS = 260;
/** Il cuore si sente ovunque: più lontano di così suona come da qui, dal lato della chiave. */
const HEARD_FROM = 5.5 * CELL_SIZE;
/** Camminando la fase cambia: due colpi non si accavallano. */
const MIN_BEAT_GAP_MS = 0.6 * BEAT_MS;

/** Riquadri per riga nella texture del disegno. */
const SLOTS_PER_ROW = 24;

/** Una texture alla grana del gioco coi riquadri di `pixels`, che stanno uno sotto l'altro, messi in righe. */
function sheetOf(pixels: Uint8ClampedArray, slots: number): ImageSource {
  const canvas = document.createElement("canvas");
  canvas.width = SLOTS_PER_ROW * CELL_PX;
  canvas.height = Math.max(1, Math.ceil(slots / SLOTS_PER_ROW)) * CELL_PX;
  const ctx = canvas.getContext("2d")!;
  const size = CELL_PX * CELL_PX * 4;
  for (let n = 0; n < slots; n++) {
    ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.subarray(n * size, (n + 1) * size)), CELL_PX, CELL_PX),
      (n % SLOTS_PER_ROW) * CELL_PX, Math.floor(n / SLOTS_PER_ROW) * CELL_PX);
  }
  return new ImageSource({ resource: canvas, resolution: CELL_PX / CELL_SIZE, scaleMode: "nearest" });
}

/**
 * Le vene di piombo del Ventre del Padre: a terra un solo albero, che da ogni cella porta alla chiave, il suo cuore; sui muri quelle
 * disegnate. Il battito ci corre dentro verso la chiave.
 */
export class Veins {
  private readonly _cells: GameCell[] = [];
  private readonly _sources: ImageSource[] = [];
  private readonly _floor: PulseMesh;
  private readonly _walls: PulseMesh;
  private readonly _wallCells: GameCell[] = [];
  /** Quanto si vede ogni cella, da 0 a 1: segue Mark un poco in ritardo, così non scatta quando cambia cella. */
  private readonly _seen = new Map<GameCell, number>();
  private readonly _distances: ReadonlyMap<GameCell, number>;
  private readonly _heart: GameCell | null;
  private _ms = 0;
  private _phase = 0;
  private _sinceBeatMs = 0;
  private _cell: GameCell | null = null;
  private _near: ReturnType<typeof stepsFrom> = new Map();

  constructor(private readonly _grid: GameGrid, sheets: Spritesheet[], shadows: ShadowSystem) {
    for (let col = 0; col < _grid.columns; col++) {
      for (let row = 0; row < _grid.rows; row++) {
        const cell = _grid.getCell(col, row);
        if (cell && !cell.isUnLinked) this._cells.push(cell);
      }
    }
    this._heart = _grid.hasKey ? _grid.getCell(_grid.keyCol, _grid.keyRow) : null;
    const drawing = drawVeins(this._cells, this._heart, _grid.columns, _grid.rows,
      (cell, d) => cell.links.get(d) ?? _grid.beyondFragileWall(cell, d));
    this._distances = drawing.distances;
    const color = sheetOf(drawing.color, this._cells.length), normal = sheetOf(drawing.normal, this._cells.length);
    this._sources.push(color, normal);
    const slot = (n: number) => ({ u: (n % SLOTS_PER_ROW) * CELL_PX, v: Math.floor(n / SLOTS_PER_ROW) * CELL_PX, pixels: CELL_PX, size: CELL_SIZE });
    this._cells.forEach((cell, n) => {
      const frame = new Rectangle((n % SLOTS_PER_ROW) * CELL_SIZE, Math.floor(n / SLOTS_PER_ROW) * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      for (const [source, container] of [[color, _grid.groundContainer], [normal, _grid.groundNormalContainer]] as const) {
        const s = new Sprite(new Texture({ source, frame }));
        s.position.set(cell.x, cell.y);
        s.zIndex = Z_GROUND_FOOTPRINTS;
        container.addChild(s);
      }
    });

    const known = new Set(this._cells);
    const glowOf = new Map<Texture, Texture>();
    for (let k = 1; k <= 6; k++) {
      const wall = tryGetTexture(sheets, `${FOLDER}/RandomWalls/wall_horizontal_${k}_normal`);
      const glow = tryGetTexture(sheets, `${FOLDER}/RandomWalls/wall_horizontal_${k}_luce`);
      if (wall && glow) glowOf.set(wall, glow);
    }
    const walls: { x: number; y: number }[] = [], wallData: Uint8ClampedArray[] = [];
    for (const sprite of _grid.objectsNormalContainer.children) {
      const texture = sprite instanceof Sprite ? glowOf.get(sprite.texture) : undefined;
      // La faccia di un muro si vede dalla cella che ha sotto.
      const cell = texture ? _grid.getCellAtPixel(sprite.x + CELL_SIZE / 2, sprite.y + CELL_SIZE) : null;
      // Dietro una colonna no: il riquadro moltiplica anche ciò che sta davanti al muro, e spegnerebbe il bambino.
      if (!texture || !cell || !known.has(cell) || cell.isUnwalkable) continue;
      shadows.objectGlows.set(sprite, { texture, tint: WALL_PULSE });
      walls.push({ x: sprite.x, y: sprite.y });
      this._wallCells.push(cell);
      wallData.push(this._wallDistances(cell, drawing.distances));
    }
    const cellBytes = CELL_PX * CELL_PX * 4;
    const all = new Uint8ClampedArray(wallData.length * cellBytes);
    wallData.forEach((d, n) => all.set(d, n * d.length));
    // La luce del pavimento sta sopra ogni disegno a terra: senza questo la vena batterebbe sopra la trappola e nel suo buco.
    this._cells.forEach((cell, n) => { if (cell.noDecals) drawing.data.fill(0, n * cellBytes, (n + 1) * cellBytes); });
    const floorData = sheetOf(drawing.data, this._cells.length), wallsData = sheetOf(all, wallData.length);
    this._sources.push(floorData, wallsData);
    this._floor = new PulseMesh(floorData, this._cells.map((c, n) => ({ x: c.x, y: c.y, ...slot(n) })), FLOOR_PULSE);
    this._floor.blendMode = "add";
    shadows.floorGlowContainer.addChild(this._floor);
    this._walls = new PulseMesh(wallsData, walls.map((w, n) => ({ ...w, ...slot(n) })), [1, 1, 1]);
    this._walls.blendMode = "multiply";
    if (walls.length > 0) shadows.objectGlowMask.addChild(this._walls);
  }

  /** Sul muro il battito scende verso il pavimento, e di lato continua in quello del muro accanto. */
  private _wallDistances(cell: GameCell, distances: ReadonlyMap<GameCell, number>): Uint8ClampedArray {
    const own = distances.get(cell) ?? 0;
    const edge = (d: LinkDirection): number => (own + (distances.get(cell.links.get(d) ?? cell) ?? own)) / 2;
    const left = edge(LinkDirection.WestLink), right = edge(LinkDirection.EastLink);
    const out = new Uint8ClampedArray(CELL_PX * CELL_PX * 4);
    for (let y = 0; y < CELL_PX; y++) {
      for (let x = 0; x < CELL_PX; x++) {
        const q = x / CELL_PX;
        const at = q < 0.5 ? left + (own - left) * q * 2 : own + (right - own) * (q * 2 - 1);
        const value = Math.min(65535, Math.round((at + (CELL_PX - 1 - y) * 1.4) * DISTANCE_SCALE));
        out.set([value >> 8, value & 255, 255, 255], (y * CELL_PX + x) * 4);
      }
    }
    return out;
  }

  /** `isAudible` è falso a partita finita: il battito si vede ancora, ma non copre la morte e la vittoria. */
  update(deltaMS: number, mark: { x: number; y: number }, isAudible: boolean): void {
    this._ms += deltaMS;
    const cell = this._grid.getCellAtPixel(mark.x, mark.y);
    if (cell && cell !== this._cell) {
      this._cell = cell;
      this._near = stepsFrom(cell);
    }
    const ease = 1 - Math.exp(-deltaMS / SEEN_FADE_MS);
    for (const c of this._cells) {
      const steps = this._near.get(c)?.steps ?? Infinity;
      const far = Math.hypot(c.centerX - mark.x, c.centerY - mark.y) / CELL_SIZE;
      const target = steps > SEEN_STEPS + 1 ? 0 : Math.min(1, Math.max(0, (SEEN_STEPS - far) / 3));
      const now = this._seen.get(c) ?? 0;
      this._seen.set(c, Math.abs(target - now) < 0.004 ? target : now + (target - now) * ease);
    }
    this._cells.forEach((c, n) => this._floor.setSeen(n, this._corners(c)));
    this._wallCells.forEach((c, n) => {
      const own = this._seen.get(c)!, w = this._mean(c, [[-1, 0]]), e = this._mean(c, [[1, 0]]);
      this._walls.setSeen(n, [w, own, e, w, own, e, w, own, e]);
    });
    this._floor.update(this._ms);
    this._walls.update(this._ms);
    if (isAudible) this._sound(deltaMS, mark);
  }

  /** Il colpo si sente quando passa sotto i piedi di Mark, con la stessa fase che `PulseMesh` disegna. */
  private _sound(deltaMS: number, mark: { x: number; y: number }): void {
    this._sinceBeatMs += deltaMS;
    const distance = this._cell && this._distances.get(this._cell);
    if (distance == null) return;
    const phase = Math.floor(this._ms / BEAT_MS + distance / (BEAT_SPEED * BEAT_MS));
    const isBeat = phase !== this._phase && this._sinceBeatMs >= MIN_BEAT_GAP_MS;
    this._phase = phase;
    if (!isBeat) return;
    this._sinceBeatMs = 0;
    const dx = this._heart ? this._heart.centerX - mark.x : 0, dy = this._heart ? this._heart.centerY - mark.y : 0;
    const k = Math.min(1, HEARD_FROM / Math.max(1, Math.hypot(dx, dy)));
    SoundManagerInstance.play("heartbeat", { x: mark.x + dx * k, y: mark.y + dy * k });
  }

  /** Quanto si vede `c` nei suoi nove vertici: su un bordo o un angolo la media con le celle che ci arrivano, uguale per tutte. */
  private _corners(c: GameCell): number[] {
    const out: number[] = [];
    for (const dr of [-1, 0, 1]) {
      for (const dc of [-1, 0, 1]) {
        out.push(this._mean(c, dr && dc ? [[dc, 0], [0, dr], [dc, dr]] : dr || dc ? [[dc, dr]] : []));
      }
    }
    return out;
  }

  private _mean(c: GameCell, offsets: readonly (readonly [number, number])[]): number {
    let sum = this._seen.get(c) ?? 0, n = 1;
    for (const [dc, dr] of offsets) {
      const other = this._grid.getCell(c.col + dc, c.row + dr);
      const seen = other ? this._seen.get(other) : undefined;
      if (seen === undefined) continue;
      sum += seen;
      n++;
    }
    return sum / n;
  }

  destroy(): void {
    this._floor.destroy();
    this._walls.destroy();
    for (const s of this._sources) s.destroy();
  }
}

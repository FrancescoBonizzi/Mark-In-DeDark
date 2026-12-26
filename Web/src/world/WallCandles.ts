import { Container, Sprite, type Spritesheet, type Texture } from "pixi.js";
import { getTexture } from "../assets/AssetsLoader";
import { LinkDirection, ObjectTypes } from "../grid/enums";
import { CELL_SIZE, type GameCell } from "../grid/GameCell";
import type { GameGrid } from "../grid/GameGrid";
import { WallFixed } from "../grid/WallFixed";
import { zForWall, zForOnWall } from "../grid/ZIndexCalculator";
import { MarkLight } from "../lighting/MarkLight";
import { segnaPiede } from "../lighting/piedi";
import type { ShadowSystem } from "../lighting/ShadowSystem";
import { createNormalTwin } from "../objects/normalTwin";
import { GAME_PIXEL_UNITS } from "./pixelGrid";

const FOLDER = "Grounds/ambientazione7";

/**
 * Gli stoppini delle candele alte, in pixel di gioco dall'angolo del muro: solo quelle si riaccendono, perché le ha spente
 * qualcuno troppo presto; i mozziconi sono arrivati in fondo. WARNING: sono misurati sui disegni di `cera` in
 * `strumenti/pulisci-immagini.py`, e cambiano con loro.
 */
const WICKS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  "RandomWalls/wall_horizontal_1": [[19, 16], [51, 16], [19, 41], [52, 41]],
  "RandomWalls/wall_horizontal_2": [[16, 16], [55, 16], [16, 41], [55, 41]],
  "RandomWalls/wall_horizontal_3": [[17, 16], [53, 16], [17, 41], [54, 41]],
  "SpecialWalls/wall_special_1": [[36, 33], [16, 16], [55, 16], [15, 41], [57, 41]],
  "SpecialWalls/wall_special_3": [[30, 44], [18, 16], [51, 16]],
  // Non quella sotto lo spegnitoio; e i portacandele dei padri (4) non si sono mai accesi.
  "SpecialWalls/wall_special_5": [[19, 46], [52, 46]],
  "SpecialWalls/wall_special_6": [[33, 28], [38, 32], [15, 16], [56, 16], [15, 40], [57, 41]],
};

/** Mark accende una candela da qui, e la perde da più lontano: sul confine non si accende e spegne a ogni passo. */
const LIGHT_DISTANCE = 1.25 * CELL_SIZE;
const LOSE_DISTANCE = 1.6 * CELL_SIZE;
/** Ogni candela aspetta un poco di suo, fino a questo tempo: prendono una dopo l'altra. */
const MAX_DELAY_MS = 450;
/** Il fuoco dalla brace alla fiamma piena, e ritorno. */
const CATCH_MS = 260;
const FLAME_FRAME_MS = 130;
const SMOKE_FRAME_MS = 130;
const SMOKE_ALPHA = 0.34;
/** Il Goblin vuole la luce: accanto a lui le candele si spengono, e per questo tempo dopo non si riaccendono. */
const GOBLIN_DISTANCE = 1.2 * CELL_SIZE;
const GOBLIN_HOLD_MS = 1500;

/** Lontana dalla parete, così prende quasi uguali le candele ai lati e la cera in mezzo. */
const LIGHT_Z = 52;
const LIGHT_FALLOFF = 3_400;
const LIGHT_OPACITY = 0.065;
const SHELF_LIGHT = 10;
const GLOW = { r: 74, g: 48, b: 22 };

interface WallCandle {
  readonly x: number;
  readonly y: number;
  readonly flame: Sprite;
  readonly flameNormal: Sprite;
  /** Da 0 spenta a 1 accesa. */
  heat: number;
  waitMs: number;
  frameMs: number;
}

interface CandleWall {
  readonly cell: GameCell;
  readonly light: MarkLight;
  readonly candles: readonly WallCandle[];
  holdMs: number;
}

interface Point { x: number; y: number }

/** Le celle che da `from` si vedono senza girare un angolo: due passi in linea, e le diagonali di uno spazio aperto. */
function cellsInSight(from: GameCell): Set<GameCell> {
  const seen = new Set([from]);
  const vertical = [LinkDirection.NorthLink, LinkDirection.SouthLink];
  const horizontal = [LinkDirection.EastLink, LinkDirection.WestLink];
  for (const d of [...vertical, ...horizontal]) {
    const near = from.links.get(d);
    if (!near) continue;
    seen.add(near);
    const far = near.links.get(d);
    if (far) seen.add(far);
  }
  for (const v of vertical) {
    for (const h of horizontal) {
      const corner = from.links.get(v)?.links.get(h);
      if (corner && corner === from.links.get(h)?.links.get(v)) seen.add(corner);
    }
  }
  return seen;
}

/**
 * Le candele spente sugli scaffali del deposito della cera, una per bambino: quando Mark passa si riaccendono una dopo l'altra,
 * e dietro di lui si spengono con un filo di fumo (`docs/STORIA.md`). Non contano come candele posate: nessun mostro le segue.
 */
export class WallCandles {
  private readonly _walls: CandleWall[] = [];
  private readonly _flames: readonly Texture[];
  private readonly _flameNormals: readonly Texture[];
  private readonly _smoke: readonly Texture[];
  private readonly _wisps: { sprite: Sprite; t: number }[] = [];
  /** Il fumo sta sopra il buio: si spegne proprio dove la luce non c'è più. */
  private readonly _above: Container;
  private _cell: GameCell | null = null;
  private _inSight = new Set<GameCell>();

  constructor(
    private readonly _grid: GameGrid,
    sheets: Spritesheet[],
    shadows: ShadowSystem,
  ) {
    const frames = (name: string, count: number) =>
      Array.from({ length: count }, (_, i) => getTexture(sheets, `${FOLDER}/Fiammelle/${name.replace("#", String(i + 1))}`));
    this._flames = frames("fiammella_#", 6);
    this._flameNormals = frames("fiammella_#_normal", 6);
    this._smoke = frames("fumo_#", 10);
    this._above = shadows.worldIndicatorsContainer;

    // Un arredo a muro copre lo scaffale: la sua luce verrebbe dal niente.
    const furnished = new Set(
      _grid.environmentObjectPlacements
        .filter(({ objectType: t }) => t === ObjectTypes.ArredoAMuro1 || t === ObjectTypes.ArredoAMuro2)
        .map(({ col, row }) => `${col},${row}`),
    );
    const wicksOf = new Map(Object.entries(WICKS).map(([name, wicks]) => [getTexture(sheets, `${FOLDER}/${name}`), wicks]));
    for (const wall of _grid.allWalls) {
      if (!(wall instanceof WallFixed)) continue;
      const wicks = wicksOf.get(wall.texture);
      const r = wall.collisionRectangle;
      const cell = _grid.getCellAtPixel(wall.centerPosition.x, wall.centerPosition.y + CELL_SIZE / 2);
      if (!wicks || !cell || cell.isUnLinked || furnished.has(`${cell.col},${cell.row}`)) continue;
      const z = zForOnWall(zForWall(wall.centerPosition.y));
      const candles = wicks.map(([wx, wy]): WallCandle => {
        const flame = new Sprite(this._flames[0]!);
        flame.anchor.set(0.5, 1);
        flame.position.set(wall.position.x + (wx + 0.5) * GAME_PIXEL_UNITS, wall.position.y + wy * GAME_PIXEL_UNITS);
        flame.zIndex = z;
        segnaPiede(flame, r.y + r.height / 2);
        const flameNormal = createNormalTwin(flame, this._flameNormals[0]!, _grid.objectsNormalContainer);
        // Tolte dalla scena finché sono spente: ogni passata scorre tutti gli sprite, anche quelli invisibili.
        flameNormal.removeFromParent();
        return { x: flame.x, y: flame.y, flame, flameNormal, heat: 0, waitMs: 0, frameMs: Math.random() * 1000 };
      });
      const light = new MarkLight({
        x: wall.centerPosition.x,
        y: wall.centerPosition.y,
        z: LIGHT_Z,
        opacity: 0,
        radius: 60,
        castsShadows: false,
        color1: 0xffcf96,
        color2: 0xffbe78,
        distanceSquared: 2_200,
        distanceSquaredForWall: LIGHT_FALLOFF,
      });
      light.deltaForWall = { x: 0, y: 0 };
      light.deltaForGround = { x: 0, y: CELL_SIZE / 2 };
      light.wallOpacityFactor = SHELF_LIGHT;
      light.lightMaskScale = 0.9;
      light.flicker = 0.18;
      light.enabled = false;
      shadows.addLight(light);
      this._walls.push({ cell, light, candles, holdMs: 0 });
    }
  }

  /** `goblins`: i Goblin vivi. */
  update(deltaMS: number, mark: Point, goblins: readonly Point[]): void {
    const cell = this._grid.getCellAtPixel(mark.x, mark.y);
    if (cell && cell !== this._cell) {
      this._cell = cell;
      this._inSight = cellsInSight(cell);
    }
    for (const wall of this._walls) this._updateWall(wall, deltaMS, mark, goblins);
    for (let i = this._wisps.length - 1; i >= 0; i--) {
      const wisp = this._wisps[i]!;
      wisp.t += deltaMS;
      const frame = this._smoke[Math.floor(wisp.t / SMOKE_FRAME_MS)];
      if (frame) wisp.sprite.texture = frame;
      else {
        wisp.sprite.destroy();
        this._wisps.splice(i, 1);
      }
    }
  }

  private _updateWall(wall: CandleWall, deltaMS: number, mark: Point, goblins: readonly Point[]): void {
    const isTaken = goblins.some((g) => Math.hypot(g.x - wall.cell.centerX, g.y - wall.cell.centerY) < GOBLIN_DISTANCE);
    wall.holdMs = isTaken ? GOBLIN_HOLD_MS : Math.max(0, wall.holdMs - deltaMS);
    const canBurn = wall.holdMs === 0 && this._inSight.has(wall.cell);
    let heat = 0;
    for (const c of wall.candles) {
      const isLit = c.heat > 0;
      // Lungo il muro conta di più: le candele prendono nell'ordine in cui Mark ci passa davanti.
      const distance = Math.hypot(mark.x - c.x, (mark.y - wall.cell.centerY) * 0.8);
      const wantsFire = canBurn && distance < (isLit ? LOSE_DISTANCE : LIGHT_DISTANCE);
      const isSettled = wantsFire ? c.heat === 1 : c.heat === 0;
      if (isSettled) c.waitMs = Math.random() * MAX_DELAY_MS;
      else if (c.waitMs > 0) c.waitMs -= deltaMS;
      else {
        const step = deltaMS / CATCH_MS;
        c.heat = wantsFire ? Math.min(1, c.heat + step) : Math.max(0, c.heat - step);
        if (!isLit && c.heat > 0) {
          this._grid.objectsContainer.addChild(c.flame);
          this._grid.objectsNormalContainer.addChild(c.flameNormal);
        } else if (isLit && c.heat === 0) {
          c.flame.removeFromParent();
          c.flameNormal.removeFromParent();
          this._addSmoke(c);
        }
      }
      if (c.heat > 0) {
        c.frameMs += deltaMS;
        const frame = c.heat < 0.4 ? 0 : c.heat < 1 ? 1 : 2 + (Math.floor(c.frameMs / FLAME_FRAME_MS) % 4);
        c.flame.texture = this._flames[frame]!;
        c.flameNormal.texture = this._flameNormals[frame]!;
      }
      heat += c.heat / wall.candles.length;
    }
    const { light } = wall;
    light.enabled = heat > 0;
    if (!light.enabled) return;
    light.update(deltaMS);
    // Una sola candela deve già vedersi accesa: la luce non cresce in proporzione a quante sono.
    const strength = Math.sqrt(heat);
    light.opacity = LIGHT_OPACITY * strength;
    // Il bagliore a terra non segue l'opacità: si scurisce la sua tinta.
    light.glowTint = (Math.round(GLOW.r * heat) << 16) | (Math.round(GLOW.g * heat) << 8) | Math.round(GLOW.b * heat);
  }

  private _addSmoke(c: WallCandle): void {
    const sprite = new Sprite(this._smoke[0]!);
    sprite.anchor.set(0.5, 1);
    sprite.position.set(c.x, c.y);
    sprite.alpha = SMOKE_ALPHA;
    this._above.addChild(sprite);
    this._wisps.push({ sprite, t: 0 });
  }

  destroy(): void {
    for (const { sprite } of this._wisps) sprite.destroy();
    this._wisps.length = 0;
    for (const { candles } of this._walls) {
      for (const c of candles) {
        c.flame.destroy();
        c.flameNormal.destroy();
      }
    }
    this._walls.length = 0;
  }
}

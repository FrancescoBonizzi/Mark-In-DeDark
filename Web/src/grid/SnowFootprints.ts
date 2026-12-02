import { Renderer, Sprite, Spritesheet, Texture } from "pixi.js";
import { getTexture } from "../assets/AssetsLoader";
import type { Character } from "../characters/Character";
import { CharacterState } from "../characters/CharacterState";
import { GAME_PIXEL_UNITS } from "../world/pixelGrid";
import { CELL_SIZE } from "./GameCell";
import type { GameGrid } from "./GameGrid";

/** La neve che cade riempie un'impronta in questo tempo: sbiadisce piano fino a sparire. */
const FILL_SECONDS = 120;
/** Due passi per cella, come il ciclo di camminata di Mark (Player.ts). */
const STEP_UNITS = CELL_SIZE / 2;
/** I piedi stanno 24 pixel di gioco sotto il centro della tela del personaggio (CLAUDE.md, Sprite e atlas). */
const FEET_BELOW_CENTER = 24 * GAME_PIXEL_UNITS;
/** Mezza distanza fra i due piedi, di traverso al passo, in pixel di gioco. */
const FOOT_SPREAD = 3;
/** Quota minima di pixel di neve sotto l'impronta: sul sentiero o sul suo bordo non si lascia niente. */
const MIN_SNOW_SHARE = 0.75;

type Direction = "up" | "down" | "left" | "right";

interface Footprint {
  sprite: Sprite;
  normalSprite: Sprite;
  ageSeconds: number;
}

/** I pixel di neve di una texture del pavimento, riga per riga. */
interface SnowMask {
  width: number;
  height: number;
  snow: Uint8Array;
}

function directionOf(state: CharacterState): Direction | null {
  switch (state) {
    case CharacterState.GoingUp:
      return "up";
    case CharacterState.GoingDown:
      return "down";
    case CharacterState.GoingLeft:
      return "left";
    case CharacterState.GoingRight:
      return "right";
    default:
      return null;
  }
}

/**
 * Le impronte di chi cammina sulla neve, nei livelli dove nevica.
 *
 * Un'impronta è una buca nel pavimento: sta nei container del pavimento, col colore della neve pressata e una
 * normal map, quindi prende la stessa luce e le stesse ombre del terreno. Si lascia solo dove sotto c'è neve,
 * pixel per pixel del pavimento, e sbiadisce mentre la neve la riempie.
 */
export class SnowFootprints {
  private readonly _grid: GameGrid;
  private readonly _renderer: Renderer;
  private readonly _textures: Record<Direction, { color: Texture; normal: Texture }>;
  private readonly _footprints: Footprint[] = [];
  private readonly _snowMasks = new Map<Texture, SnowMask>();
  /** Distanza da percorrere prima del prossimo passo: il primo cade a un quarto di cella. */
  private _untilNextStep = STEP_UNITS / 2;
  private _leftFoot = false;
  private _lastX: number | null = null;
  private _lastY: number | null = null;

  constructor(sheets: Spritesheet[], grid: GameGrid, renderer: Renderer) {
    this._grid = grid;
    this._renderer = renderer;
    const load = (direction: Direction) => ({
      color: getTexture(sheets, `Effects/footprint_${direction}`),
      normal: getTexture(sheets, `Effects/footprint_${direction}_normal`),
    });
    this._textures = { up: load("up"), down: load("down"), left: load("left"), right: load("right") };
  }

  update(deltaMS: number, walker: Character): void {
    const dt = deltaMS / 1000;
    for (let i = this._footprints.length - 1; i >= 0; i--) {
      const footprint = this._footprints[i]!;
      footprint.ageSeconds += dt;
      const alpha = 1 - footprint.ageSeconds / FILL_SECONDS;
      if (alpha <= 0) {
        footprint.sprite.destroy();
        footprint.normalSprite.destroy();
        this._footprints.splice(i, 1);
        continue;
      }
      footprint.sprite.alpha = alpha;
      footprint.normalSprite.alpha = alpha;
    }

    const { x, y } = walker.worldCenter;
    const direction = directionOf(walker.state);
    if (direction === null || walker.isDying || walker.isDead || walker.isFallingInTrap || this._lastX === null) {
      // Ripartendo, il primo passo cade di nuovo a un quarto di cella.
      if (direction === null) this._untilNextStep = STEP_UNITS / 2;
      this._lastX = x;
      this._lastY = y;
      return;
    }

    this._untilNextStep -= Math.hypot(x - this._lastX, y - (this._lastY ?? y));
    this._lastX = x;
    this._lastY = y;
    if (this._untilNextStep > 0) return;
    this._untilNextStep += STEP_UNITS;
    this._leftFoot = !this._leftFoot;

    // Il piede sinistro sta a sinistra di chi cammina: guardando in giù è a destra sullo schermo.
    const side = (this._leftFoot ? -1 : 1) * FOOT_SPREAD * GAME_PIXEL_UNITS;
    const across =
      direction === "up" ? { x: side, y: 0 }
      : direction === "down" ? { x: -side, y: 0 }
      : direction === "right" ? { x: 0, y: side }
      : { x: 0, y: -side };
    this._leave(direction, x + across.x, y + FEET_BELOW_CENTER + across.y);
  }

  destroy(): void {
    for (const footprint of this._footprints) {
      footprint.sprite.destroy();
      footprint.normalSprite.destroy();
    }
    this._footprints.length = 0;
    this._snowMasks.clear();
  }

  private _leave(direction: Direction, x: number, y: number): void {
    const { color, normal } = this._textures[direction];
    if (!this._isOnSnow(color, x, y)) return;

    const sprite = new Sprite(color);
    const normalSprite = new Sprite(normal);
    for (const s of [sprite, normalSprite]) {
      s.anchor.set(0.5);
      s.x = x;
      s.y = y;
    }
    this._grid.groundContainer.addChild(sprite);
    this._grid.groundNormalContainer.addChild(normalSprite);
    this._footprints.push({ sprite, normalSprite, ageSeconds: 0 });
  }

  /** Vero se almeno MIN_SNOW_SHARE dei pixel dell'impronta, centrata in (x, y), cadono su neve. */
  private _isOnSnow(texture: Texture, x: number, y: number): boolean {
    const width = Math.round(texture.width / GAME_PIXEL_UNITS);
    const height = Math.round(texture.height / GAME_PIXEL_UNITS);
    let pixels = 0;
    let snow = 0;
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        pixels++;
        const wx = x + (px - width / 2 + 0.5) * GAME_PIXEL_UNITS;
        const wy = y + (py - height / 2 + 0.5) * GAME_PIXEL_UNITS;
        if (this._isSnowAt(wx, wy)) snow++;
      }
    }
    return snow >= pixels * MIN_SNOW_SHARE;
  }

  private _isSnowAt(x: number, y: number): boolean {
    const ground = this._grid.getCellAtPixel(x, y)?.groundSprite;
    if (!ground || ground.width <= 0 || ground.height <= 0) return false;
    const mask = this._snowMask(ground.texture);
    const u = Math.floor(((x - ground.x) / ground.width) * mask.width);
    const v = Math.floor(((y - ground.y) / ground.height) * mask.height);
    if (u < 0 || v < 0 || u >= mask.width || v >= mask.height) return false;
    return mask.snow[v * mask.width + u] === 1;
  }

  /**
   * Neve è un pixel azzurro o bianco: nella neve del giardino (Grounds/pacco1) il blu non scende sotto 200, nel
   * sentiero verde non supera 40. Si legge dalla GPU una volta per texture.
   */
  private _snowMask(texture: Texture): SnowMask {
    const cached = this._snowMasks.get(texture);
    if (cached) return cached;
    const { pixels, width, height } = this._renderer.extract.pixels(texture);
    const snow = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) {
      snow[i] = pixels[i * 4 + 2]! >= 150 && pixels[i * 4 + 3]! > 0 ? 1 : 0;
    }
    const mask = { width, height, snow };
    this._snowMasks.set(texture, mask);
    return mask;
  }
}

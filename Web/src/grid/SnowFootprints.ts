import { Sprite, Spritesheet, Texture } from "pixi.js";
import { getTexture } from "../assets/AssetsLoader";
import type { Character } from "../characters/Character";
import { CharacterState } from "../characters/CharacterState";
import { FEET_BELOW_CENTER, GAME_PIXEL_UNITS, toGamePixel } from "../world/pixelGrid";
import { CELL_SIZE } from "./GameCell";
import type { GameGrid } from "./GameGrid";
import { Z_GROUND_FOOTPRINTS } from "./ZIndexCalculator";

/** La neve che cade riempie un'impronta in questo tempo: sbiadisce piano fino a sparire. */
const FILL_SECONDS = 120;
/** Due passi per cella, come il ciclo di camminata di Mark (Player.ts). */
const STEP_UNITS = CELL_SIZE / 2;
/** Mezza distanza fra i due piedi, di traverso al passo, in pixel di gioco. */
const FOOT_SPREAD = 3;

type Direction = "up" | "down" | "left" | "right";

interface Footprint {
  /** Colore, normal map e specular, nei tre container del pavimento. */
  sprites: Sprite[];
  ageSeconds: number;
}

interface FootprintTextures {
  color: Texture;
  normal: Texture;
  specular: Texture;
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
 * normal map e una specular spenta (la neve pressata non luccica), quindi prende la stessa luce e le stesse ombre
 * del terreno. Si lascia solo dove ogni suo pixel cade su neve, e mai sulle celle che non prendono decalcomanie
 * (trappole); sbiadisce mentre la neve la riempie.
 */
export class SnowFootprints {
  private readonly _grid: GameGrid;
  private readonly _textures: Record<Direction, FootprintTextures>;
  private readonly _footprints: Footprint[] = [];
  private readonly _snowMasks = new Map<Texture, SnowMask>();
  /** Distanza da percorrere prima del prossimo passo: il primo cade a un quarto di cella. */
  private _untilNextStep = STEP_UNITS / 2;
  private _leftFoot = false;
  private _lastX: number | null = null;
  private _lastY: number | null = null;

  constructor(sheets: Spritesheet[], grid: GameGrid) {
    this._grid = grid;
    const load = (direction: Direction) => ({
      color: getTexture(sheets, `Effects/footprint_${direction}`),
      normal: getTexture(sheets, `Effects/footprint_${direction}_normal`),
      specular: getTexture(sheets, `Effects/footprint_${direction}_spec`),
    });
    this._textures = { up: load("up"), down: load("down"), left: load("left"), right: load("right") };
    // Al caricamento: al primo passo la lettura dei pixel fermerebbe il gioco per un attimo.
    for (const texture of grid.groundTextures) this._snowMask(texture);
  }

  update(deltaMS: number, walker: Character): void {
    const dt = deltaMS / 1000;
    for (let i = this._footprints.length - 1; i >= 0; i--) {
      const footprint = this._footprints[i]!;
      footprint.ageSeconds += dt;
      const alpha = 1 - footprint.ageSeconds / FILL_SECONDS;
      if (alpha <= 0) {
        for (const sprite of footprint.sprites) sprite.destroy();
        this._footprints.splice(i, 1);
        continue;
      }
      for (const sprite of footprint.sprites) sprite.alpha = alpha;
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
      for (const sprite of footprint.sprites) sprite.destroy();
    }
    this._footprints.length = 0;
    this._snowMasks.clear();
  }

  private _leave(direction: Direction, x: number, y: number): void {
    const textures = this._textures[direction];
    // L'angolo in alto a sinistra cade sul pixel di gioco dove ShadowSystem disegnerà lo sprite (snapChildren):
    // la neve si controlla lì, non alla posizione continua.
    const left = toGamePixel(x - textures.color.width / 2);
    const top = toGamePixel(y - textures.color.height / 2);
    if (!this._isAllSnow(textures.color, left, top)) return;

    const containers = [this._grid.groundContainer, this._grid.groundNormalContainer, this._grid.groundSpecularContainer];
    const sprites = [textures.color, textures.normal, textures.specular].map((texture, i) => {
      const sprite = new Sprite(texture);
      sprite.x = left;
      sprite.y = top;
      // Senza uno zIndex proprio l'impronta finirebbe sopra sporco e trappole fino al prossimo riordino.
      sprite.zIndex = Z_GROUND_FOOTPRINTS;
      containers[i]!.addChild(sprite);
      return sprite;
    });
    this._footprints.push({ sprites, ageSeconds: 0 });
  }

  /** Vero se ogni pixel dell'impronta, con l'angolo in (left, top), cade su neve. */
  private _isAllSnow(texture: Texture, left: number, top: number): boolean {
    const width = Math.round(texture.width / GAME_PIXEL_UNITS);
    const height = Math.round(texture.height / GAME_PIXEL_UNITS);
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        if (!this._isSnowAt(left + (px + 0.5) * GAME_PIXEL_UNITS, top + (py + 0.5) * GAME_PIXEL_UNITS)) return false;
      }
    }
    return true;
  }

  private _isSnowAt(x: number, y: number): boolean {
    const cell = this._grid.getCellAtPixel(x, y);
    const ground = cell?.groundSprite;
    if (!cell || cell.noDecals || !ground || ground.width <= 0 || ground.height <= 0) return false;
    const mask = this._snowMask(ground.texture);
    const u = Math.floor(((x - ground.x) / ground.width) * mask.width);
    const v = Math.floor(((y - ground.y) / ground.height) * mask.height);
    if (u < 0 || v < 0 || u >= mask.width || v >= mask.height) return false;
    return mask.snow[v * mask.width + u] === 1;
  }

  /**
   * Neve è un pixel col blu sopra il verde e sopra il rosso di più di 45: la neve del giardino e del cortile, ombre
   * comprese, ha il blu almeno 61 sopra il rosso; la ghiaia del giardino è grigio-bruna, col blu quasi mai sopra il
   * verde, e il lastricato del cortile è grigio freddo, col blu sopra il verde ma al massimo una trentina sopra il rosso
   * (misurato il 02/12/2026). Così le impronte restano sulla neve e non vanno sulla pietra spalata.
   * Si legge dall'immagine dell'atlas, una volta per texture.
   */
  private _snowMask(texture: Texture): SnowMask {
    const cached = this._snowMasks.get(texture);
    if (cached) return cached;
    const { x, y, width: w, height: h } = texture.frame;
    const r = texture.source.resolution;
    const width = Math.round(w * r);
    const height = Math.round(h * r);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(texture.source.resource as CanvasImageSource, Math.round(x * r), Math.round(y * r), width, height, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const snow = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) {
      const red = pixels[i * 4]!, green = pixels[i * 4 + 1]!, blue = pixels[i * 4 + 2]!;
      snow[i] = blue > green && blue - red > 45 && pixels[i * 4 + 3]! > 0 ? 1 : 0;
    }
    const mask = { width, height, snow };
    this._snowMasks.set(texture, mask);
    return mask;
  }
}

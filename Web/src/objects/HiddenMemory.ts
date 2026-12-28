import { Container, Sprite, Spritesheet } from "pixi.js";
import { SpriteAnimation } from "../animation/SpriteAnimation";
import { getTexture } from "../assets/AssetsLoader";
import { LinkDirection } from "../grid/enums";
import { GameCell } from "../grid/GameCell";
import { zForCharacter } from "../grid/ZIndexCalculator";
import { MarkLight } from "../lighting/MarkLight";
import { segnaPiede } from "../lighting/piedi";
import { FEET_BELOW_CENTER, GAME_PIXEL_UNITS } from "../world/pixelGrid";
import { createNormalTwin, syncNormalTwin } from "./normalTwin";

const FRAME_COUNT = 11;
const FRAME_MS = 90;
/** Fra un luccichio e l'altro il nastro resta fermo: brilla ogni tanto, non lampeggia. */
const PAUSE_MS = 2600;
const FADE_MS = 700;
/** Appena sopra il buio: si nota passando vicino, non illumina la stanza. */
const LIGHT_OPACITY = 0.05;
/** Azzurro e scuro: pieno, sul marmo chiaro dell'atrio il bagliore è una chiazza bianca più forte del nastro. */
const GLOW_TINT = 0x3a5674;
/**
 * Il disegno ha la base alla riga dei piedi. Con un muro a sud, che copre la cella da metà in giù, non si vedrebbe:
 * lì il nastro sta nella metà alta.
 */
const LIFT = FEET_BELOW_CENTER + 2 * GAME_PIXEL_UNITS;
/** La luce sta bassa sul nastro: brilla lui più dell'alone a terra, e si spegne prima di ciò che è appeso al muro. */
const LIGHT_Z = 18;
const RIBBON_LIGHT = 8;
const RIBBON_LIGHT_FALLOFF = 600;
/** Mezza altezza del nastro: la luce parte da lì. */
const RIBBON_HALF = 8 * GAME_PIXEL_UNITS;

/**
 * Un ricordo segreto: il nastrino azzurro a terra nella cella di un testo facoltativo (`docs/STORIA.md`). Luccica e fa
 * una luce minima, che è una convenzione come quella della chiave; Mark ci passa, lo legge e il nastro svanisce.
 */
export class HiddenMemory {
  readonly surroundingLight: MarkLight;

  private readonly _sprite: Sprite;
  private readonly _normalSprite: Sprite;
  private readonly _shimmer: SpriteAnimation;
  private _pauseMs = PAUSE_MS / 2;
  private _collected = false;
  private _alpha = 1;

  constructor(sheets: Spritesheet[], cell: GameCell, container: Container, normalContainer: Container) {
    const frames = Array.from({ length: FRAME_COUNT }, (_, i) => `Objects/Ricordo/ricordo_${i + 1}`);
    this._shimmer = new SpriteAnimation(
      frames.map((n) => getTexture(sheets, n)),
      frames.map((n) => getTexture(sheets, `${n}_normal`)),
      FRAME_MS,
      false,
    );

    this._sprite = new Sprite(this._shimmer.currentFrame);
    this._sprite.anchor.set(0.5);
    const lift = cell.walls.has(LinkDirection.SouthLink) ? LIFT : 0;
    this._sprite.position.set(cell.centerX, cell.centerY - lift);
    // Un soffio sotto chi sta nella stessa cella, come gli oggetti che si calpestano.
    this._sprite.zIndex = zForCharacter(cell.centerY) - 0.0001;
    segnaPiede(this._sprite, this._sprite.y + FEET_BELOW_CENTER);
    container.addChild(this._sprite);
    this._normalSprite = createNormalTwin(this._sprite, this._shimmer.currentNormalFrame!, normalContainer);

    this.surroundingLight = new MarkLight({
      x: cell.centerX,
      y: this._sprite.y + FEET_BELOW_CENTER - RIBBON_HALF,
      z: LIGHT_Z,
      opacity: LIGHT_OPACITY,
      radius: 60,
      castsShadows: false,
      color1: 0x8fc8ff,
      color2: 0x6fb0f5,
      distanceSquared: 2_200,
      distanceSquaredForWall: RIBBON_LIGHT_FALLOFF,
    });
    this.surroundingLight.lightMaskScale = 0.7;
    this.surroundingLight.glowTint = GLOW_TINT;
    this.surroundingLight.wallOpacityFactor = RIBBON_LIGHT;
    this.surroundingLight.deltaForWall = { x: 0, y: 0 };
    this.surroundingLight.deltaForGround = { x: 0, y: 0 };
  }

  get isCollected(): boolean {
    return this._collected;
  }

  collect(): void {
    this._collected = true;
  }

  update(deltaMS: number): void {
    if (this._alpha <= 0) return;
    this.surroundingLight.update(deltaMS);

    if (this._shimmer.isFinished) {
      this._shimmer.reset();
      this._pauseMs = PAUSE_MS;
    }
    if (this._pauseMs > 0) this._pauseMs -= deltaMS;
    else this._shimmer.update(deltaMS);
    this._sprite.texture = this._shimmer.currentFrame;
    this._normalSprite.texture = this._shimmer.currentNormalFrame!;

    if (this._collected) {
      this._alpha = Math.max(0, this._alpha - deltaMS / FADE_MS);
      this._sprite.alpha = this._alpha;
      syncNormalTwin(this._sprite, this._normalSprite);
      this.surroundingLight.opacity = LIGHT_OPACITY * this._alpha;
      if (this._alpha <= 0) this.surroundingLight.enabled = false;
    }
  }

  destroy(): void {
    this._sprite.destroy();
    this._normalSprite.destroy();
  }
}

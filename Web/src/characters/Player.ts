import { Container, Spritesheet } from "pixi.js";
import { AnimationsManager } from "../animation/AnimationsManager";
import { buildFrameAnimation, FRAME_DURATION_MS } from "../animation/frameAnimation";
import { SpriteAnimation } from "../animation/SpriteAnimation";
import { getTexture } from "../assets/AssetsLoader";
import { GameGrid } from "../grid/GameGrid";
import { CharacterActions } from "../interaction/CharacterActions";
import { MarkLight } from "../lighting/MarkLight";
import { CandlesManager } from "../objects/CandlesManager";
import { GameTexts } from "../ui/GameTexts";
import { Character, ShadowConfig, ShadowOffsets, TorchOffsets } from "./Character";

const PLAYER_SPEED = 0.6; // seconds per cell (from C# GameConfig.PlayerSpeed)

// Sulla fiamma della candela nei frame di Mark (tela 64×80, grana 960×540): misurata sulla scheda.
const TORCH_OFFSETS: TorchOffsets = {
  up: { x: -44, y: -45 },
  left: { x: -33, y: -48 },
  right: { x: 33, y: -48 },
  down: { x: 39, y: -47 },
};
// PONTE TEMPORANEO: le ombre sono quelle disegnate per il Mark da 32 pixel (128 unità), ingrandite a una scala non
// intera perché Mark rifatto è alto 56 pixel da 8/3 di unità, circa 149 unità. Approvate così in partita; scala e
// offset da 32 spariscono quando le ombre si ridisegnano nell'atlas `fine` (ROADMAP, fase 3).
const TORCH_SHADOW_SCALE = (56 * 8) / 3 / 128;

// Task 1 parity: in C# the player torch is the shadow-casting light used by Penumbra.

// C# CharacterShadowConfiguration — TorchCharacter type (player, goblin, skeleton)
const TORCH_SHADOW_OFFSETS_32: ShadowOffsets = {
  up:       { x:  32, y: 32 },
  left:     { x:  32, y:  0 },  // sprite will be flipped
  right:    { x: -32, y:  0 },
  down:     { x:  -8, y:  0 },
  downIdle: { x: -32, y:  0 },
};

// I piedi stanno a +64 unità dal centro sia nel Mark da 32 sia in quello rifatto. L'ombra si ingrandisce
// intorno al centro della sua texture, quindi gli offset del Mark da 32 si scalano intorno ai piedi: scalati
// intorno al centro, l'ombra scivolerebbe sotto i piedi.
const FEET_Y = 64;
/** Oltre questo tempo senza passi Mark è fermo; sotto, è solo il frame fra un passo e il successivo. */
const WALK_GAP_MS = 100;
const TORCH_SHADOW_OFFSETS = Object.fromEntries(
  Object.entries(TORCH_SHADOW_OFFSETS_32).map(([dir, o]) => [
    dir,
    { x: o.x * TORCH_SHADOW_SCALE, y: FEET_Y + (o.y - FEET_Y) * TORCH_SHADOW_SCALE },
  ]),
) as unknown as ShadowOffsets;

function buildShadowAnim(sheets: Spritesheet[], baseName: string, frameCount: number): SpriteAnimation {
  const frames = Array.from({ length: frameCount }, (_, i) =>
    getTexture(sheets, `${baseName}_${i + 1}`),
  );
  return new SpriteAnimation(frames, [], FRAME_DURATION_MS, true);
}

function buildTorchCharacterShadowAnimations(sheets: Spritesheet[]): AnimationsManager {
  const mgr = new AnimationsManager();
  const base = 'Shadows/TorchCharacter/shadow';
  mgr.add('IdleDown',  buildShadowAnim(sheets, `${base}_front_iddle`, 4));
  mgr.add('IdleUp',    buildShadowAnim(sheets, `${base}_back_iddle`,  4));
  mgr.add('IdleSide',  buildShadowAnim(sheets, `${base}_side_iddle`,  4));
  mgr.add('WalkDown',  buildShadowAnim(sheets, `${base}_front_walking`, 4));
  mgr.add('WalkUp',    buildShadowAnim(sheets, `${base}_back_walking`,  4));
  mgr.add('WalkSide',  buildShadowAnim(sheets, `${base}_side_walking`,  4));
  return mgr;
}

function buildPlayerAnimations(sheets: Spritesheet[]): AnimationsManager {
  const mgr = new AnimationsManager();
  // Un ciclo di camminata (due passi) dura quanto una cella: con frame più lunghi i piedi scivolano sul terreno.
  const cellMs = PLAYER_SPEED * 1000;
  mgr.add("WalkDown", buildFrameAnimation(sheets, "Player/player_front_walking", 8, true, cellMs / 8));
  mgr.add("WalkUp", buildFrameAnimation(sheets, "Player/player_back_walking", 10, true, cellMs / 10));
  mgr.add("WalkSide", buildFrameAnimation(sheets, "Player/player_side_walking", 12, true, cellMs / 12));
  mgr.add("IdleDown", buildFrameAnimation(sheets, "Player/player_front_iddle", 8));
  mgr.add("IdleUp", buildFrameAnimation(sheets, "Player/player_back_iddle", 8));
  mgr.add("IdleSide", buildFrameAnimation(sheets, "Player/player_side_iddle", 8));
  // Una sola morte, vista di fronte, qualunque sia la direzione in cui guardava: si spappola, una volta.
  mgr.add("Dying", buildFrameAnimation(sheets, "Player/player_front_dying", 16, false));
  return mgr;
}

/** Concrete Player class (port of C# Player.cs). */
export class Player extends Character {
  // Spenta a fine animazione, la candela toglieva di colpo il chiaro a terra mentre il buio era a metà.
  protected override keepsLightWhenDead = true;
  // Colpito, Mark resta in piedi finché il mostro non ha finito; poi si spappola, e muore a fine animazione.
  protected override endsDyingItself = true;
  private _deathPlaying = false;
  private _candlesManager: CandlesManager | null = null;
  /** Called when the player tries to interact but gets a feedback message. */
  onMessage: ((text: string, color: string) => void) | undefined = undefined;

  private _isExiting = false;
  /** Da quanti ms Mark non è a metà di un passo: 0 mentre cammina. */
  private _msSinceStep = Infinity;
  // C# PlayerWinAnimation: 2px / 10ms = 0.2 px/ms upward; adapt to PixiJS scale
  private static readonly WIN_MOVE_RATE = 0.2; // px/ms
  // Fade from alpha 1 to 0 over ~1200ms (matches setTimeout(navigate, 1200))
  private static readonly WIN_FADE_RATE = 1 / 1200;

  constructor(
    grid: GameGrid,
    sheets: Spritesheet[],
    objectsContainer: Container,
    objectsNormalContainer: Container,
    shadowContainer: Container | null = null,
  ) {
    const startCell = grid.playerStartCell;
    const startX = startCell?.centerX ?? grid.playerStartCol * 192 + 96;
    const startY = startCell?.centerY ?? grid.playerStartRow * 192 + 96;

    const torchLight = new MarkLight({
      x: startX + TORCH_OFFSETS.down.x,
      y: startY + TORCH_OFFSETS.down.y,
      // C# z=90 is NOT scaled by C# camera zoom (0.8) — it stays as world-space z.
      // PixiJS XY screen-space deltas scale by zoom_pixi/zoom_c# = (8/15)/0.8 = 2/3.
      // To preserve nDotL (light direction), z must scale by the same 2/3 → 90 × 2/3 = 60.
      // To preserve attenuation, distSq scales by (2/3)² → 20_600 × 4/9 = 9156.
      z: 60, // C# 90 × (2/3)
      opacity: 1,
      radius: 1200,
      castsShadows: true,
      color1: 0xffedd6,
      color2: 0xffffff,
      distanceSquared: 9_156, // C# 20_600 × (2/3)²
    });
    // C#: player glow is used for specular, but excluded from additional lightmask composited on Penumbra lightmap.
    torchLight.drawInAdditionalLightMask = false;
    // Su sprite e muri la candela illumina dal petto (30 unità sotto la fiamma) e a metà intensità: col valore di
    // base (60 sopra) e piena intensità bruciava il viso e lasciava gambe e stivali al buio. Ombre e pavimento non
    // cambiano.
    torchLight.deltaForWall = { x: 0, y: 30 };
    torchLight.wallOpacityFactor = 0.5;

    const shadowConfig: ShadowConfig | null = shadowContainer !== null ? {
      container: shadowContainer,
      animations: buildTorchCharacterShadowAnimations(sheets),
      offsets: TORCH_SHADOW_OFFSETS,
      scale: TORCH_SHADOW_SCALE,
    } : null;

    super(grid, objectsContainer, objectsNormalContainer, {
      startX,
      startY,
      movementSpeed: PLAYER_SPEED,
      animations: buildPlayerAnimations(sheets),
      torch: { light: torchLight, offsets: TORCH_OFFSETS },
      ...(shadowConfig !== null ? { shadow: shadowConfig } : {}),
    });
  }

  /** Mark si spappola: parte l'animazione di morte, sempre di fronte, e la sua ombra da in piedi sparisce. */
  playDeath(): void {
    if (!this.isDying || this._deathPlaying) return;
    this._deathPlaying = true;
    this._shadowHidden = true;
    this._setFlip(false);
    this._animations.forcePlay("Dying");
  }

  get isPlayingDeath(): boolean {
    return this._deathPlaying;
  }

  /** Wire up the CandlesManager so the player can place candles. */
  setCandlesManager(mgr: CandlesManager): void {
    this._candlesManager = mgr;
  }

  /**
   * Mark sta camminando, contando anche il frame fra un passo e l'altro: all'arrivo in una cella `isMoving` è falso
   * finché il passo dopo non parte, e chi lo legge in quel frame (il Ghost) lo crederebbe fermo.
   */
  get isWalking(): boolean {
    return this._msSinceStep <= WALK_GAP_MS;
  }

  /** Sta uscendo dalla porta: la partita è vinta, i mostri non lo colpiscono più. */
  get isExiting(): boolean {
    return this._isExiting;
  }

  /** Avvia l'animazione di vittoria (port of C# Player.Win).
   *  exitCenterX: coordinata X del centro della porta — il player viene snappato
   *  prima di iniziare l'animazione (come fa il C# con exit.Position). */
  win(exitCenterX: number, exitCenterY: number): void {
    if (this._isExiting) return;
    this._isExiting = true;
    // C#: MainFigureDrawingInfos.Position = exit.Position — snap al centro porta
    this._x = exitCenterX;
    this._y = exitCenterY;
    this._animations.play('WalkUp');
    this._stopCurrentMovement();
  }

  override update(deltaMS: number): void {
    if (this._isExiting) {
      this._updateWinAnimation(deltaMS);
      return;
    }
    super.update(deltaMS);
    this._msSinceStep = this.isMoving ? 0 : this._msSinceStep + deltaMS;
    if (this._deathPlaying && !this.isDead && this._animations.currentAnimation?.isFinished) this.finishDying();
  }

  private _updateWinAnimation(deltaMS: number): void {
    this._animations.update(deltaMS);

    this._y -= Player.WIN_MOVE_RATE * deltaMS;

    const newAlpha = Math.max(0, this._mainSprite.alpha - Player.WIN_FADE_RATE * deltaMS);
    this._mainSprite.alpha = newAlpha;
    this._normalSprite.alpha = newAlpha;

    this._mainSprite.texture = this._animations.currentFrameTexture;
    this._mainSprite.x = this._x;
    this._mainSprite.y = this._y;
    this._normalSprite.x = this._x;
    this._normalSprite.y = this._y;

    if (this.surroundingLight) {
      this.surroundingLight.position.x = this._x + TORCH_OFFSETS.up.x;
      this.surroundingLight.position.y = this._y + TORCH_OFFSETS.up.y;
      this.surroundingLight.opacity = newAlpha;
      this.surroundingLight.update(deltaMS);
    }
  }

  override handleInput(action: CharacterActions): void {
    if (this.isDead || this.isDying) return;

    if (action === CharacterActions.DoorSwitch) {
      const cell = this.currentCell;
      if (!this.isMoving && cell && this._grid.hasDoorOnCell(cell)) {
        this._grid.switchDoorIfAny(cell);
      }
      return;
    }

    if (action === CharacterActions.Candle) {
      const cell = this.currentCell;
      if (this._candlesManager) {
        if (!this._candlesManager.doIHaveACandleLeft) {
          this.onMessage?.(GameTexts.notEnoughCandles, "#ff6b6b");
        } else if (cell && !this._candlesManager.isThereACandle(cell)) {
          this._candlesManager.placeCandle(cell.centerX, cell.centerY);
        }
      }
      return;
    }

    super.handleInput(action);
  }
}

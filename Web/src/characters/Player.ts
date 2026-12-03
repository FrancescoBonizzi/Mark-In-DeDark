import { Container, Spritesheet } from "pixi.js";
import { AnimationsManager } from "../animation/AnimationsManager";
import { buildFrameAnimation } from "../animation/frameAnimation";
import { GameGrid } from "../grid/GameGrid";
import { CharacterActions } from "../interaction/CharacterActions";
import { MarkLight } from "../lighting/MarkLight";
import { CandlesManager } from "../objects/CandlesManager";
import { GameTexts } from "../ui/GameTexts";
import { Character, ShadowConfig, ShadowOffsets, TorchOffsets } from "./Character";
import { FEET_BELOW_CENTER, GAME_PIXEL_UNITS } from "../world/pixelGrid";

const PLAYER_SPEED = 0.6; // seconds per cell (from C# GameConfig.PlayerSpeed)

// Sulla fiamma della candela nei frame di Mark (tela 64×80, grana 960×540): misurata sulla scheda.
const TORCH_OFFSETS: TorchOffsets = {
  up: { x: -44, y: -45 },
  left: { x: -33, y: -48 },
  right: { x: 33, y: -48 },
  down: { x: 39, y: -47 },
};
// L'ombra di ogni frame è calcolata da strumenti/ombre-personaggio.py e ritagliata, vista per vista, intorno a dove
// cade: qui il centro di ogni ritaglio rispetto al centro di Mark, in pixel di gioco. Lo strumento li ricava dai
// suoi RITAGLI e si ferma se non coincidono con questi. Di lato il frame guarda a destra; a sinistra si specchia, e lo spostamento con lui.
const px = (x: number, y: number) => ({ x: x * GAME_PIXEL_UNITS, y: y * GAME_PIXEL_UNITS });
const SHADOW_OFFSETS: ShadowOffsets = {
  up: px(23, 35),
  left: px(23, 34),
  right: px(-23, 34),
  down: px(-23, 12),
};
/** Oltre questo tempo senza passi Mark è fermo; sotto, è solo il frame fra un passo e il successivo. */
const WALK_GAP_MS = 100;

/**
 * Fermo e camminate di Mark, o della sua ombra (`Player/player_shadow`): stessi frame e stesse durate, così l'ombra
 * resta sincronizzata col corpo.
 */
function buildStandAndWalkAnimations(sheets: Spritesheet[], prefix: string, withNormals: boolean): AnimationsManager {
  const mgr = new AnimationsManager();
  // Un ciclo di camminata (due passi) dura quanto una cella: con frame più lunghi i piedi scivolano sul terreno.
  const cellMs = PLAYER_SPEED * 1000;
  mgr.add("WalkDown", buildFrameAnimation(sheets, `${prefix}_front_walking`, 8, true, cellMs / 8, withNormals));
  mgr.add("WalkUp", buildFrameAnimation(sheets, `${prefix}_back_walking`, 10, true, cellMs / 10, withNormals));
  mgr.add("WalkSide", buildFrameAnimation(sheets, `${prefix}_side_walking`, 12, true, cellMs / 12, withNormals));
  mgr.add("IdleDown", buildFrameAnimation(sheets, `${prefix}_front_iddle`, 8, true, undefined, withNormals));
  mgr.add("IdleUp", buildFrameAnimation(sheets, `${prefix}_back_iddle`, 8, true, undefined, withNormals));
  mgr.add("IdleSide", buildFrameAnimation(sheets, `${prefix}_side_iddle`, 8, true, undefined, withNormals));
  return mgr;
}

function buildPlayerAnimations(sheets: Spritesheet[]): AnimationsManager {
  const mgr = buildStandAndWalkAnimations(sheets, "Player/player", true);
  // Una sola morte, vista di fronte, qualunque sia la direzione in cui guardava: si spappola, una volta.
  mgr.add("Dying", buildFrameAnimation(sheets, "Player/player_front_dying", 16, false, undefined, false));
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
  /** Quanto Mark resta fermo sulla soglia prima di entrare: il tempo che le catene cadano e il portone si apra. */
  private _winWaitMs = 0;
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
      // Fiamma di candela resa leggibile: circa 3500 K e 3200 K invece dei 1900 K veri, che colorerebbero tutto.
      color1: 0xffc489,
      color2: 0xffbb78,
      distanceSquared: 9_156, // C# 20_600 × (2/3)²
    });
    // C#: player glow is used for specular, but excluded from additional lightmask composited on Penumbra lightmap.
    torchLight.drawInAdditionalLightMask = false;
    // Su sprite e muri la candela illumina dal petto (30 unità sotto la fiamma) e a metà intensità: col valore di
    // base (60 sopra) e piena intensità bruciava il viso e lasciava gambe e stivali al buio. Ombre e pavimento non
    // cambiano.
    torchLight.deltaForWall = { x: 0, y: 30 };
    torchLight.wallOpacityFactor = 0.5;
    torchLight.flicker = 0.08;

    const shadowConfig: ShadowConfig | null = shadowContainer !== null ? {
      container: shadowContainer,
      animations: buildStandAndWalkAnimations(sheets, "Player/player_shadow", false),
      offsets: SHADOW_OFFSETS,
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
    this._hideShadow();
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
  win(exitCenterX: number, exitCenterY: number, waitMs = 0): void {
    if (this._isExiting) return;
    this._isExiting = true;
    this._winWaitMs = waitMs;
    // C#: MainFigureDrawingInfos.Position = exit.Position — snap al centro porta
    this._x = exitCenterX;
    this._y = exitCenterY;
    this._animations.play(waitMs > 0 ? 'IdleUp' : 'WalkUp');
    this._stopCurrentMovement();
    // Fermo sulla soglia, l'ombra lo segue sulla soglia; quando sale svanendo nel portone si toglie, perché
    // resterebbe sul pavimento senza di lui.
    if (waitMs > 0) this._placeStillShadow('IdleUp', SHADOW_OFFSETS.up);
    else this._hideShadow();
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

    // Fermo sulla soglia, rivolto al portone, finché non si apre: la sua candela illumina le catene che cadono.
    if (this._winWaitMs > 0) {
      this._winWaitMs -= deltaMS;
      if (this._winWaitMs <= 0) {
        this._animations.play('WalkUp');
        this._hideShadow();
      }
      deltaMS = 0;
    }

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
      this.surroundingLight.floorY = this._y + FEET_BELOW_CENTER;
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

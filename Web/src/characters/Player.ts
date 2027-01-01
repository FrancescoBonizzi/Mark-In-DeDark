import { Container, Spritesheet } from "pixi.js";
import { AnimationsManager } from "../animation/AnimationsManager";
import { buildFrameAnimation } from "../animation/frameAnimation";
import { LinkDirection } from "../grid/enums";
import type { GameCell } from "../grid/GameCell";
import { GameGrid } from "../grid/GameGrid";
import { CharacterActions } from "../interaction/CharacterActions";
import { MarkLight } from "../lighting/MarkLight";
import { CandlesManager } from "../objects/CandlesManager";
import { CharacterState } from "./CharacterState";
import { Character, ShadowConfig, ShadowOffsets, TorchOffsets } from "./Character";
import Numbers from "../services/Numbers";
import { SoundManagerInstance } from "../services/SoundInstance";
import { FEET_BELOW_CENTER, GAME_PIXEL_UNITS } from "../world/pixelGrid";
import { CANDLE_FLAME } from "../lighting/candleFlame";

const PLAYER_SPEED = 0.6; // seconds per cell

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
/** Mark guarda la fiamma prima di chinarsi, e il giardino dopo essersi rialzato. */
const BEFORE_LAYING_MS = 700;
const AFTER_LAYING_MS = 500;
/** Oltre questo tempo senza passi Mark è fermo; sotto, è solo il frame fra un passo e il successivo. */
const WALK_GAP_MS = 100;
const LINKS: Partial<Record<CharacterActions, LinkDirection>> = {
  [CharacterActions.Up]: LinkDirection.NorthLink,
  [CharacterActions.Right]: LinkDirection.EastLink,
  [CharacterActions.Down]: LinkDirection.SouthLink,
  [CharacterActions.Left]: LinkDirection.WestLink,
};
const OPPOSITE: Partial<Record<CharacterActions, CharacterActions>> = {
  [CharacterActions.Up]: CharacterActions.Down,
  [CharacterActions.Right]: CharacterActions.Left,
  [CharacterActions.Down]: CharacterActions.Up,
  [CharacterActions.Left]: CharacterActions.Right,
};

/** Quanti frame dura un ciclo di camminata (due passi) in ogni vista. */
const WALK_FRAMES = { down: 8, up: 10, side: 12 } as const;
/** A mani vuote, dopo aver posato la candela nell'ultimo livello. */
const WALK_FRAMES_EMPTY_HANDED = { down: 7, up: 9, side: 11 } as const;

/**
 * Fermo e camminate di Mark, o della sua ombra (`Player/player_shadow`): stessi frame e stesse durate, così l'ombra
 * resta sincronizzata col corpo.
 */
function buildStandAndWalkAnimations(
  sheets: Spritesheet[],
  prefix: string,
  withNormals: boolean,
  frames: { down: number; up: number; side: number } = WALK_FRAMES,
): AnimationsManager {
  const mgr = new AnimationsManager();
  // Un ciclo di camminata (due passi) dura quanto una cella: con frame più lunghi i piedi scivolano sul terreno.
  const cellMs = PLAYER_SPEED * 1000;
  mgr.add("WalkDown", buildFrameAnimation(sheets, `${prefix}_front_walking`, frames.down, true, cellMs / frames.down, withNormals));
  mgr.add("WalkUp", buildFrameAnimation(sheets, `${prefix}_back_walking`, frames.up, true, cellMs / frames.up, withNormals));
  mgr.add("WalkSide", buildFrameAnimation(sheets, `${prefix}_side_walking`, frames.side, true, cellMs / frames.side, withNormals));
  mgr.add("IdleDown", buildFrameAnimation(sheets, `${prefix}_front_iddle`, 8, true, undefined, withNormals));
  mgr.add("IdleUp", buildFrameAnimation(sheets, `${prefix}_back_iddle`, 8, true, undefined, withNormals));
  mgr.add("IdleSide", buildFrameAnimation(sheets, `${prefix}_side_iddle`, 8, true, undefined, withNormals));
  return mgr;
}

function buildPlayerAnimations(sheets: Spritesheet[]): AnimationsManager {
  const mgr = buildStandAndWalkAnimations(sheets, "Player/player", true);
  // Una sola morte, vista di fronte, qualunque sia la direzione in cui guardava: si spappola, una volta.
  mgr.add("Dying", buildFrameAnimation(sheets, "Player/player_front_dying", 16, false, undefined, false));
  mgr.add("LayCandle", buildFrameAnimation(sheets, "Player/player_front_placing", 11, false, 140));
  return mgr;
}

/** Concrete Player class. */
export class Player extends Character {
  // Spenta a fine animazione, la candela toglieva di colpo il chiaro a terra mentre il buio era a metà.
  protected override keepsLightWhenDead = true;
  // Colpito, Mark resta in piedi finché il mostro non ha finito; poi si spappola, e muore a fine animazione.
  protected override endsDyingItself = true;
  private _deathPlaying = false;
  private _candlesManager: CandlesManager | null = null;
  /** Called when the player tries to interact but gets a feedback message. */
  onNoCandles: (() => void) | undefined = undefined;

  /** Il volo di Mark travolto dal Taurus: da dove a dove, e da quanto; null se nessuno l'ha travolto. */
  private _throw: { fromX: number; fromY: number; toX: number; toY: number; ms: number } | null = null;
  private static readonly THROW_MS = 450;
  /** Quanto si alza da terra a metà volo: 18 pixel di gioco. */
  private static readonly THROW_HEIGHT = 18 * GAME_PIXEL_UNITS;

  /** Mark sta posando la candela: quanto resta fermo prima e dopo il gesto, e a chi dire che la candela è a terra. */
  private _laying: { beforeMs: number; afterMs: number; onLaid: ((x: number, y: number) => void) | null } | null = null;

  private _isExiting = false;
  /** Quanto Mark resta fermo sulla soglia prima di entrare: il tempo che le catene cadano e il portone si apra. */
  private _winWaitMs = 0;
  /** Da quanti ms Mark non è a metà di un passo: 0 mentre cammina. */
  private _msSinceStep = Infinity;
  private static readonly WIN_MOVE_RATE = 0.2; // px/ms, verso l'alto
  // Svanisce in 1200 ms: la schermata finale arriva quando è sparito (`hasExited`).
  private static readonly WIN_FADE_RATE = 1 / 1200;

  constructor(
    grid: GameGrid,
    private readonly _sheets: Spritesheet[],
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
      z: 60,
      opacity: 1,
      radius: CANDLE_FLAME.radius,
      castsShadows: true,
      color1: CANDLE_FLAME.color1,
      color2: CANDLE_FLAME.color2,
      distanceSquared: CANDLE_FLAME.distanceSquared,
    });
    // Player glow is used for specular, but excluded from the additional glow mask on the lightmap.
    torchLight.drawInAdditionalLightMask = false;
    // Su sprite e muri la candela illumina dal petto (30 unità sotto la fiamma): col valore di base (60 sopra)
    // bruciava il viso e lasciava gambe e stivali al buio. Ombre e pavimento non cambiano.
    torchLight.deltaForWall = { x: 0, y: 30 };
    torchLight.wallOpacityFactor = CANDLE_FLAME.wallOpacityFactor;
    torchLight.flicker = CANDLE_FLAME.flicker;
    torchLight.isFlame = true;

    const shadowConfig: ShadowConfig | null = shadowContainer !== null ? {
      container: shadowContainer,
      animations: buildStandAndWalkAnimations(_sheets, "Player/player_shadow", false),
      offsets: SHADOW_OFFSETS,
    } : null;

    super(grid, objectsContainer, objectsNormalContainer, {
      startX,
      startY,
      movementSpeed: PLAYER_SPEED,
      animations: buildPlayerAnimations(_sheets),
      torch: { light: torchLight, offsets: TORCH_OFFSETS },
      ...(shadowConfig !== null ? { shadow: shadowConfig } : {}),
    });
  }

  /** Mark si spappola: parte l'animazione di morte, sempre di fronte, e la sua ombra da in piedi sparisce. */
  playDeath(): void {
    if (!this.isDying || this._deathPlaying) return;
    this._deathPlaying = true;
    SoundManagerInstance.play("markDeath");
    this._hideShadow();
    this._setFlip(false);
    this._animations.forcePlay("Dying");
  }

  /** La cella da cui arriva chi lo travolge andando in quella direzione. */
  cellBehind(direction: CharacterActions): GameCell | null {
    return this.currentCell?.links.get(LINKS[OPPOSITE[direction]!]!) ?? null;
  }

  /** Travolto da una carica: muore sul colpo e vola via nella direzione dell'urto, fino a una cella, se non c'è un muro. */
  throwBack(direction: CharacterActions): void {
    if (this.isDead || this.isDying) return;
    const cell = this.currentCell;
    const landing = cell?.links.get(LINKS[direction]!) ?? cell;
    this._throw = {
      fromX: this._x,
      fromY: this._y,
      toX: landing?.centerX ?? this._x,
      toY: landing?.centerY ?? this._y,
      ms: 0,
    };
    this.die();
  }

  /** Sta ancora volando: si spappola quando tocca terra. */
  get isBeingThrown(): boolean {
    return this._throw !== null && this._throw.ms < Player.THROW_MS;
  }

  private _updateThrow(deltaMS: number): number {
    const t = this._throw;
    if (!t || !this.isBeingThrown) return 0;
    t.ms = Math.min(Player.THROW_MS, t.ms + deltaMS);
    const progress = t.ms / Player.THROW_MS;
    const eased = Numbers.easeOutCubic(progress);
    this._x = Numbers.lerp(t.fromX, t.toX, eased);
    this._y = Numbers.lerp(t.fromY, t.toY, eased);
    return Math.sin(progress * Math.PI) * Player.THROW_HEIGHT;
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

  /**
   * Mark esce: finisce il passo che lo porta al centro della cella d'uscita, resta sulla soglia finché non sono passati
   * `waitMs` da adesso, poi entra nel portone svanendo.
   */
  win(waitMs = 0): void {
    if (this._isExiting) return;
    this._isExiting = true;
    this._winWaitMs = waitMs;
    // Il tasto ancora premuto farebbe partire un altro passo all'arrivo, o girare indietro quello in corso.
    super.handleInput(CharacterActions.Idle);
  }

  /**
   * Mark finisce il passo, posa la candela accesa accanto a sé e da lì cammina a mani vuote. Finché non si è rialzato i tasti non fanno niente.
   * `onLaid` riceve il centro della tela di Mark, su cui è disegnata anche la candela.
   */
  layDownCandle(onLaid: (x: number, y: number) => void): void {
    if (this._laying) return;
    this._laying = { beforeMs: BEFORE_LAYING_MS, afterMs: AFTER_LAYING_MS, onLaid };
    super.handleInput(CharacterActions.Idle);
  }

  private _updateLaying(deltaMS: number): void {
    // Colpito mentre si ferma, tornerebbe in piedi e la partita non finirebbe mai.
    if (this.isDying || this.isDead) this._laying = null;
    const laying = this._laying;
    if (!laying || this.isMoving) return;
    if (laying.beforeMs > 0) {
      this.setDirectionAnimation(CharacterActions.IdleDown);
      this._state = CharacterState.IdleDown;
      laying.beforeMs -= deltaMS;
      if (laying.beforeMs <= 0) this._animations.play("LayCandle");
    } else if (laying.onLaid) {
      if (!this._animations.currentAnimation?.isFinished) return;
      this._animations.replaceWith(buildStandAndWalkAnimations(this._sheets, "Player/player_nocandle", true, WALK_FRAMES_EMPTY_HANDED));
      this._animations.forcePlay("IdleDown");
      laying.onLaid(this._x, this._y);
      laying.onLaid = null;
    } else {
      laying.afterMs -= deltaMS;
      if (laying.afterMs <= 0) this._laying = null;
    }
  }

  /** L'uscita è finita: Mark è svanito nel portone. */
  get hasExited(): boolean {
    return this._isExiting && this._mainSprite.alpha <= 0;
  }

  override update(deltaMS: number): void {
    if (this._isExiting && !this.isMoving) {
      this._updateWinAnimation(deltaMS);
      return;
    }
    if (this._isExiting) this._winWaitMs -= deltaMS;
    this._updateLaying(deltaMS);
    const height = this._updateThrow(deltaMS);
    super.update(deltaMS);
    // L'ombra resta a terra: è la distanza fra lei e Mark che fa vedere il volo.
    this._mainSprite.y -= height;
    this._normalSprite.y -= height;
    this._msSinceStep = this.isMoving ? 0 : this._msSinceStep + deltaMS;
    if (this._deathPlaying && !this.isDead && this._animations.currentAnimation?.isFinished) this.finishDying();
  }

  /** Sta entrando nel portone aperto. */
  get isWalkingOut(): boolean {
    return this._isExiting && this._winWaitMs <= 0 && !this.hasExited;
  }

  private _updateWinAnimation(deltaMS: number): void {
    this._animations.update(deltaMS);

    // Fermo sulla soglia, rivolto al portone, finché non si apre: la sua candela illumina le catene che cadono.
    if (this._winWaitMs > 0) {
      this._animations.play('IdleUp');
      this._setFlip(false);
      this._placeStillShadow('IdleUp', SHADOW_OFFSETS.up);
      this._winWaitMs -= deltaMS;
      deltaMS = 0;
    } else {
      // Sale svanendo: l'ombra resterebbe sul pavimento senza di lui.
      this._animations.play('WalkUp');
      this._setFlip(false);
      this._hideShadow();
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
    if (this.isDead || this.isDying || this._laying) return;

    if (action === CharacterActions.Candle) {
      const cell = this.currentCell;
      if (this._candlesManager && cell) {
        // Sulla propria candela lo stesso tasto la riprende: una posata troppo lontano dai mostri non è persa.
        const own = this._candlesManager.getCandleToTakeBack(cell, this._grid);
        if (own) this._candlesManager.takeBack(own);
        else if (this._candlesManager.isThereACandle(cell)) return;
        else if (!this._candlesManager.doIHaveACandleLeft) this.onNoCandles?.();
        else this._candlesManager.placeCandle(cell.centerX, cell.centerY);
      }
      return;
    }

    super.handleInput(action);
  }
}

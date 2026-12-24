import { Container, Rectangle, Sprite, Texture } from "pixi.js";
import { AnimationsManager } from "../animation/AnimationsManager";
import { LinkDirection } from "../grid/enums";
import { GameCell } from "../grid/GameCell";
import { GameGrid } from "../grid/GameGrid";
import { zForCharacter } from "../grid/ZIndexCalculator";
import { CharacterActions } from "../interaction/CharacterActions";
import { MarkLight } from "../lighting/MarkLight";
import { segnaPiede } from "../lighting/piedi";
import { FEET_BELOW_CENTER } from "../world/pixelGrid";
import { SoundManagerInstance } from "../services/SoundInstance";
import Numbers from "../services/Numbers";
import { CharacterState } from "./CharacterState";
const lerp = Numbers.lerp;

export interface ShadowOffsets {
  down: { x: number; y: number };
  up: { x: number; y: number };
  left: { x: number; y: number };
  right: { x: number; y: number };
}

export interface ShadowConfig {
  container: Container;
  animations: AnimationsManager;
  offsets: ShadowOffsets;
}

/** Directional offsets for the torch light position relative to worldCenter. */
export interface TorchOffsets {
  up: { x: number; y: number };
  down: { x: number; y: number };
  left: { x: number; y: number };
  right: { x: number; y: number };
}

export interface CharacterConfig {
  startX: number;
  startY: number;
  /** Seconds to traverse one cell. */
  movementSpeed: number;
  animations: AnimationsManager;
  canGoOverWalls?: boolean;
  torch?: {
    light: MarkLight;
    offsets: TorchOffsets;
    /**
     * deltaForWall della luce per direzione, quando la parte da illuminare cambia di posto con la vista (la testa
     * del Taurus sta davanti di lato e in alto di schiena). Senza, resta quello impostato sulla luce.
     */
    spriteDeltas?: TorchOffsets;
  };
  shadow?: ShadowConfig;
}

/**
 * Abstract base class for all characters.
 * Implements cell-to-cell movement with linear interpolation, buffered
 * directional input with reversal support, sprite animation, and an
 * optional torch light that follows the character.
 */
export abstract class Character {
  protected readonly _grid: GameGrid;
  protected readonly _objectsContainer: Container;
  protected readonly _objectsNormalContainer: Container;

  protected _state: CharacterState = CharacterState.IdleDown;

  /** Callback invocato alla morte per applicare blood decal al suolo. */
  onDeath: ((x: number, y: number) => void) | undefined;

  // Sprites
  protected readonly _mainSprite: Sprite;
  protected readonly _normalSprite: Sprite;

  // World position (equals sprite anchor = center of sprite)
  protected _x: number;
  protected _y: number;

  // Cell-to-cell lerp movement
  private _startX: number;
  private _startY: number;
  private _nextX: number;
  private _nextY: number;
  private _lerpAmount = 1; // 1 = idle (arrived)
  private _elapsedMS = 0;
  protected _movementSpeedMS: number; // ms per cell
  /** La velocità per cui è tarato il ciclo di camminata: le IA che accelerano (inseguimento) la cambiano. */
  private readonly _baseMovementSpeedMS: number;

  // Buffered input
  private _nextAction: CharacterActions = CharacterActions.Idle;
  /** Arrivato in una cella, l'animazione da fermo parte all'update dopo se non riparte una mossa. */
  private _idleAfterArrival = false;
  /** Durata del passo in corso se è stato accorciato (hurryCurrentStep); null = la velocità del personaggio. */
  private _stepDurationMS: number | null = null;
  /** Il passo in corso non si gira più indietro (commitToStep). */
  private _stepCommitted = false;

  // Movement config
  protected readonly _canGoOverWalls: boolean;

  // Torch
  readonly surroundingLight: MarkLight | null;
  private readonly _torchOffsets: TorchOffsets | null;
  private readonly _torchSpriteDeltas: TorchOffsets | null;

  // Shadow
  private readonly _shadowSprite: Sprite | null;
  private readonly _shadowAnimations: AnimationsManager | null;
  private readonly _shadowOffsets: ShadowOffsets | null;
  private readonly _shadowContainer: Container | null;
  /** Current offset applied to the shadow sprite — updated whenever direction changes, read every frame. */
  private _currentShadowOffset: { x: number; y: number } | null = null;

  /** When true, _playWalkAnimation and _playIdleAnimation are no-ops (used by Taurus charge). */
  dontPlayDefaultAnimations = false;

  // Caduta nella trappola: il personaggio sprofonda nel buco, tagliato a righe intere di pixel, e svanisce.
  // Non si rimpicciolisce né ruota: la pixel art non lo regge. Lo stato sta qui, non nello sprite.
  private _isFallingInTrap = false;
  private _fallElapsedMs = 0;
  private _fallAlpha = 1;
  private _fallStartAlpha = 1;
  private _fallTop = 0;
  /** L'orlo anteriore del buco, in unità di mondo: ciò che scende sotto questa riga è dentro il buco e non si vede. */
  private _fallRimY = 0;
  /** Se la normal era visibile quando la caduta è cominciata: un'animazione senza normal la tiene spenta. */
  private _fallNormalVisible = true;
  private _fallTextures: { main: Texture; normal: Texture } | null = null;
  private _fallSunkRows = 0;
  // Opacità a zero in ~3,9 s, che decide quando il personaggio è morto.
  private static readonly TRAP_OPACITY_RATE = 0.009 / 35;
  /** Tempo in cui lo sprite scende nel buco per metà della sua altezza. */
  private static readonly TRAP_SINK_MS = 500;
  /** Dissolvenza dello sprite dopo la discesa; la morte resta alla scadenza di TRAP_OPACITY_RATE. */
  private static readonly TRAP_FADE_MS = 500;

  // Dal morente al morto dopo un tempo fisso, per chi non chiude la morte da sé.
  private _dyingTimerMs = 0;
  private static readonly DYING_DURATION_MS = 1000;

  /** Metà del frame di riferimento in unità di mondo: 32 pixel da 4 unità. */
  private static readonly FRAME_HALF = 64;
  private static readonly HIT_X = 24;
  private static readonly HIT_Y = 24;
  private static readonly HIT_W = 48;
  private static readonly HIT_H = 48;

  constructor(
    grid: GameGrid,
    objectsContainer: Container,
    objectsNormalContainer: Container,
    config: CharacterConfig,
  ) {
    this._grid = grid;
    this._objectsContainer = objectsContainer;
    this._objectsNormalContainer = objectsNormalContainer;
    this._movementSpeedMS = config.movementSpeed * 1000;
    this._baseMovementSpeedMS = this._movementSpeedMS;
    this._canGoOverWalls = config.canGoOverWalls ?? false;

    // Initial position
    this._x = config.startX;
    this._y = config.startY;
    this._startX = this._x;
    this._startY = this._y;
    this._nextX = this._x;
    this._nextY = this._y;

    // Main sprite
    config.animations.play("IdleDown");
    this._mainSprite = new Sprite(config.animations.currentFrameTexture);
    this._mainSprite.anchor.set(0.5);
    this._mainSprite.x = this._x;
    this._mainSprite.y = this._y;
    objectsContainer.addChild(this._mainSprite);

    // Normal map sprite
    const normalTex = config.animations.currentNormalFrameTexture;
    this._normalSprite = new Sprite(normalTex ?? this._mainSprite.texture);
    this._normalSprite.visible = normalTex !== null;
    this._normalSprite.anchor.set(0.5);
    this._normalSprite.x = this._x;
    this._normalSprite.y = this._y;
    objectsNormalContainer.addChild(this._normalSprite);

    this._recalculateZIndex();

    // Torch
    if (config.torch) {
      this.surroundingLight = config.torch.light;
      this._torchOffsets = config.torch.offsets;
      this._torchSpriteDeltas = config.torch.spriteDeltas ?? null;
      this.surroundingLight.position.x = this._x + this._torchOffsets.down.x;
      this.surroundingLight.position.y = this._y + this._torchOffsets.down.y;
    } else {
      this.surroundingLight = null;
      this._torchOffsets = null;
      this._torchSpriteDeltas = null;
    }

    // Shadow: black sprite, alpha 0.9, drawn on ground RT
    if (config.shadow) {
      this._shadowAnimations = config.shadow.animations;
      this._shadowOffsets = config.shadow.offsets;
      this._shadowContainer = config.shadow.container;
      this._shadowAnimations.play("IdleDown");
      this._shadowSprite = new Sprite(
        this._shadowAnimations.currentFrameTexture,
      );
      this._shadowSprite.anchor.set(0.5);
      this._shadowSprite.tint = 0x000000;
      this._shadowSprite.alpha = 0.9;
      // Position at idle-down offset
      this._shadowSprite.x = this._x + this._shadowOffsets.down.x;
      this._shadowSprite.y = this._y + this._shadowOffsets.down.y;
      this._shadowContainer.addChild(this._shadowSprite);
    } else {
      this._shadowSprite = null;
      this._shadowAnimations = null;
      this._shadowOffsets = null;
      this._shadowContainer = null;
    }

    // Store animations reference for subclasses
    this._animations = config.animations;
  }

  protected readonly _animations: AnimationsManager;

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /** Buffers the next action to process on the next update. */
  handleInput(action: CharacterActions): void {
    this._nextAction = action;
  }

  update(deltaMS: number): void {
    if (this.isDead) return;

    if (this._isFallingInTrap) {
      this._updateFallingAnimation(deltaMS);
      return;
    }

    if (!this.isDying) {
      this._handleBufferedInput();
      if (this._idleAfterArrival) {
        // L'arrivo nella cella è del frame prima: se nel frattempo non è
        // partita un'altra mossa, ora sì che il personaggio è fermo.
        this._idleAfterArrival = false;
        if (!this.isMoving) this._playIdleAnimation(this._state);
      }
      this._advanceLerp(deltaMS);
    }

    // Senza un'animazione di morte, il morente diventa morto dopo un tempo fisso; Mark invece a fine animazione
    // (finishDying, da Player).
    if (this.isDying && !this._isFallingInTrap && !this.endsDyingItself) {
      this._dyingTimerMs -= deltaMS;
      if (this._dyingTimerMs <= 0) this.finishDying();
    }

    // Camminando più veloce del solito (inseguimento), il ciclo accelera di pari passo: altrimenti i piedi
    // scivolano. Le animazioni prese in mano dall'IA (la carica del Taurus) restano alla loro velocità.
    const walkRate = this._isMovingState(this._state) && !this.dontPlayDefaultAnimations
      ? this._baseMovementSpeedMS / this._movementSpeedMS
      : 1;
    this._animations.update(deltaMS * walkRate);
    if (this._shadowAnimations) this._shadowAnimations.update(deltaMS * walkRate);
    this._syncSprites();
    this._recalculateZIndex();

    if (this.surroundingLight) {
      this._updateLightPosition(deltaMS);
      this.surroundingLight.update(deltaMS);
    }
  }

  get worldCenter(): { x: number; y: number } {
    return { x: this._x, y: this._y };
  }

  get collisionRectangle(): Rectangle {
    // La hitbox non dipende dal disegno: un personaggio ridisegnato più grande (Mark a 960×540) non deve
    // spostare le collisioni. FRAME_HALF è la metà dei frame da 32 pixel dei personaggi originali, su cui sono
    // tarati HIT_*; vale anche durante la caduta, che ritaglia la texture dal basso.
    return new Rectangle(
      this._x - Character.FRAME_HALF + Character.HIT_X,
      this._y - Character.FRAME_HALF + Character.HIT_Y,
      Character.HIT_W,
      Character.HIT_H,
    );
  }

  get currentCell(): GameCell | null {
    return this._grid.getCellAtPixel(this._x, this._y);
  }

  get isMoving(): boolean {
    return this._lerpAmount < 1 && !this.isDead && !this.isDying;
  }

  /** La cella verso cui sta andando (quella in cui si trova, se è fermo). */
  get nextCell(): GameCell | null {
    return this._grid.getCellAtPixel(this._nextX, this._nextY);
  }

  /**
   * Chiude il passo in corso in `durationMS`, da dove si trova: per chi deve reagire subito invece di aspettare la
   * fine di un passo lento (il Taurus ne fa uno ogni 1,5 s, e l'IA decide solo al centro di una cella).
   */
  hurryCurrentStep(durationMS: number): void {
    if (!this.isMoving || this._stepDurationMS !== null) return;
    // Se al passo manca già meno di `durationMS`, ripartire da qui lo allungherebbe.
    if ((1 - this._lerpAmount) * this._movementSpeedMS <= durationMS) return;
    this._startX = this._x;
    this._startY = this._y;
    this._elapsedMS = 0;
    this._lerpAmount = 0;
    this._stepDurationMS = durationMS;
  }

  /** Rimbalza in `cell`, da dove si trova, senza girarsi: il contraccolpo di un urto. */
  protected _recoilTo(cell: GameCell, durationMS: number): void {
    this._startX = this._x;
    this._startY = this._y;
    this._nextX = cell.centerX;
    this._nextY = cell.centerY;
    this._elapsedMS = 0;
    this._lerpAmount = 0;
    this._stepDurationMS = durationMS;
    this._stepCommitted = true;
  }

  /**
   * Il passo in corso arriva in fondo, senza potersi girare indietro e in `maxMs` al massimo: chi ha già un piede nel
   * buco di una trappola non torna sull'orlo, e un mostro lento non ci cammina sopra a lungo.
   */
  commitToStep(maxMs: number): void {
    if (!this.isMoving) return;
    this._stepCommitted = true;
    this.hurryCurrentStep(maxMs);
  }

  get state(): CharacterState {
    return this._state;
  }

  get movementSpeedMS(): number {
    return this._movementSpeedMS;
  }
  set movementSpeedMS(value: number) {
    this._movementSpeedMS = value;
  }

  get isDying(): boolean {
    return this._state === CharacterState.Dying;
  }

  get isDead(): boolean {
    return this._state === CharacterState.Dead;
  }

  get canTriggerFloorTraps(): boolean {
    return true;
  }

  /** Sta cadendo in una trappola: la morte la disegna l'overlay sopra il buio, non un'esplosione. */
  get isFallingInTrap(): boolean {
    return this._isFallingInTrap;
  }

  /** Exposes the main display sprite (texture + scale.x flip) for external death overlay rendering. */
  get mainSprite(): Sprite {
    return this._mainSprite;
  }

  die(): void {
    if (this.isDead || this.isDying) return;
    this.onDeath?.(this._x, this._y);
    // Chi chiude la morte da sé (Mark, che si spappola dopo i colpi) resta fermo sul posto, girato com'era: senza,
    // l'animazione in corso (la camminata) continuava sul posto.
    if (this.endsDyingItself) this._playIdleAnimation(this._isMovingState(this._state) ? this._idleStateFor(this._state) : this._state);
    this._state = CharacterState.Dying;
    this._dyingTimerMs = Character.DYING_DURATION_MS;
  }

  /**
   * Starts the falling-in-trap animation.
   * Il personaggio si porta al centro della trappola, scende di metà altezza nel buco e svanisce. Si taglia
   * sull'orlo anteriore del buco (`rimY`), non sul fondo della sua tela, che sta sotto i piedi.
   */
  fallInTrap(trapCenterX: number, trapCenterY: number, rimY: number): void {
    // Già morente (Mark colpito, poi in pezzi) non cade: i pezzi resterebbero fermi a mezz'aria.
    if (this.isDead || this.isDying || this._isFallingInTrap) return;
    this._isFallingInTrap = true;
    SoundManagerInstance.play("fall", { x: trapCenterX, y: trapCenterY });
    this._hideShadow();
    this._state = CharacterState.Dying;
    // Di solito è già al centro; ne sta fuori un mostro che si è fermato a colpire a metà di un passo.
    this._x = trapCenterX;
    this._y = trapCenterY;
    this._mainSprite.x = this._x;
    this._mainSprite.y = this._y;
    this._normalSprite.x = this._x;
    this._normalSprite.y = this._y;
    this._fallElapsedMs = 0;
    this._fallAlpha = this._mainSprite.alpha;
    this._fallStartAlpha = this._fallAlpha;
    this._fallSunkRows = -1; // il primo aggiornamento taglia già sull'orlo
    this._fallTextures = { main: this._mainSprite.texture, normal: this._normalSprite.texture };
    this._fallTop = this._y - this._mainSprite.texture.height / 2;
    this._fallRimY = rimY;
    this._fallNormalVisible = this._normalSprite.visible;
  }

  /** Le prime `rows` righe di pixel di gioco del fotogramma di partenza: la parte non ancora nel buco. */
  private static _topRows(texture: Texture, rows: number): Texture {
    const f = texture.frame;
    const unit = Character._pixelUnits(texture);
    const h = Math.min(f.height, Math.max(1, rows) * unit);
    return new Texture({ source: texture.source, frame: new Rectangle(f.x, f.y, f.width, h) });
  }

  /** Unità di mondo di un pixel del fotogramma: 8/3 nell'atlas `fine`, 4 in `pixel` finché il revamp non è finito. */
  private static _pixelUnits(texture: Texture): number {
    return 1 / texture.source.resolution;
  }

  private _updateFallingAnimation(deltaMS: number): void {
    this._fallElapsedMs += deltaMS;
    this._fallAlpha = Math.max(0, this._fallAlpha - Character.TRAP_OPACITY_RATE * deltaMS);

    const start = this._fallTextures!;
    const unit = Character._pixelUnits(start.main);
    const totalRows = Math.round(start.main.height / unit);
    const sinkRows = Math.round(totalRows / 2);
    const rows = Math.min(sinkRows, Math.floor((this._fallElapsedMs / Character.TRAP_SINK_MS) * sinkRows));
    // Lo sprite scende di `rows` righe; si vede solo ciò che sta sopra l'orlo del buco.
    const top = this._fallTop + rows * unit;
    const visibleRows = Math.max(0, Math.min(totalRows, Math.round((this._fallRimY - top) / unit)));
    if (rows !== this._fallSunkRows) {
      this._fallSunkRows = rows;
      for (const [sprite, texture] of [[this._mainSprite, start.main], [this._normalSprite, start.normal]] as const) {
        if (sprite.texture !== texture) sprite.texture.destroy(false);
        sprite.texture = visibleRows >= totalRows ? texture : Character._topRows(texture, visibleRows);
        sprite.visible = visibleRows > 0 && (sprite === this._mainSprite || this._fallNormalVisible);
      }
    }
    const visibleHeight = this._mainSprite.texture.height;
    const y = top + visibleHeight / 2;
    const fadeMs = Math.max(0, this._fallElapsedMs - Character.TRAP_SINK_MS);
    const alpha = Math.min(this._fallAlpha, this._fallStartAlpha * Math.max(0, 1 - fadeMs / Character.TRAP_FADE_MS));

    this._mainSprite.alpha = alpha;
    this._mainSprite.y = y;
    this._normalSprite.alpha = alpha;
    this._normalSprite.y = y;

    if (this.surroundingLight) {
      this.surroundingLight.opacity = this._fallAlpha;
    }

    if (this._fallAlpha <= 0) {
      this._state = CharacterState.Dead;
      if (this.surroundingLight) this.surroundingLight.enabled = false;
    }
  }

  /** Snaps character to current position and resets movement (used by Enemy after killing player). */
  protected _stopCurrentMovement(): void {
    this._lerpAmount = 1;
    this._startX = this._x;
    this._startY = this._y;
    this._nextX = this._x;
    this._nextY = this._y;
    this._elapsedMS = 0;
    this._stepDurationMS = null;
    this._stepCommitted = false;
  }

  /** Plays the idle animation for a given direction action (used by Enemy.attack and ChargeDirectionAI). */
  setDirectionAnimation(action: CharacterActions): void {
    switch (action) {
      case CharacterActions.Up:
        this._playIdleAnimation(CharacterState.IdleUp);
        break;
      case CharacterActions.Down:
        this._playIdleAnimation(CharacterState.IdleDown);
        break;
      case CharacterActions.Left:
        this._playIdleAnimation(CharacterState.IdleLeft);
        break;
      case CharacterActions.Right:
        this._playIdleAnimation(CharacterState.IdleRight);
        break;
      case CharacterActions.IdleUp:
        this._playIdleAnimation(CharacterState.IdleUp);
        break;
      case CharacterActions.IdleDown:
        this._playIdleAnimation(CharacterState.IdleDown);
        break;
      case CharacterActions.IdleLeft:
        this._playIdleAnimation(CharacterState.IdleLeft);
        break;
      case CharacterActions.IdleRight:
        this._playIdleAnimation(CharacterState.IdleRight);
        break;
    }
  }

  destroy(): void {
    // I ritagli della caduta sono texture create qui, non frame dell'atlas: vanno distrutti a mano.
    if (this._fallTextures) {
      if (this._mainSprite.texture !== this._fallTextures.main) this._mainSprite.texture.destroy(false);
      if (this._normalSprite.texture !== this._fallTextures.normal) this._normalSprite.texture.destroy(false);
    }
    this._objectsContainer.removeChild(this._mainSprite);
    this._objectsNormalContainer.removeChild(this._normalSprite);
    this._mainSprite.destroy();
    this._normalSprite.destroy();
    if (this._shadowSprite && this._shadowContainer) {
      this._shadowContainer.removeChild(this._shadowSprite);
      this._shadowSprite.destroy();
    }
  }

  // -------------------------------------------------------------------------
  // Movement
  // -------------------------------------------------------------------------

  private _handleBufferedInput(): void {
    const action = this._nextAction;

    if (this.isMoving) {
      // Support direction reversal while moving
      if (!this._stepCommitted) this._handleReversal(action);
      return;
    }

    const cell = this.currentCell;
    if (!cell) return;

    switch (action) {
      case CharacterActions.Up:
        this._tryMove(cell, LinkDirection.NorthLink, CharacterState.GoingUp);
        break;
      case CharacterActions.Down:
        this._tryMove(cell, LinkDirection.SouthLink, CharacterState.GoingDown);
        break;
      case CharacterActions.Right:
        this._tryMove(cell, LinkDirection.EastLink, CharacterState.GoingRight);
        break;
      case CharacterActions.Left:
        this._tryMove(cell, LinkDirection.WestLink, CharacterState.GoingLeft);
        break;
      case CharacterActions.IdleUp:
        this._setIdle(CharacterState.IdleUp);
        break;
      case CharacterActions.IdleDown:
        this._setIdle(CharacterState.IdleDown);
        break;
      case CharacterActions.IdleLeft:
        this._setIdle(CharacterState.IdleLeft);
        break;
      case CharacterActions.IdleRight:
        this._setIdle(CharacterState.IdleRight);
        break;
      default:
        // Idle / unrecognized — maintain current idle state
        if (!this._isMovingState(this._state)) {
          // already idle, no change needed
        }
        break;
    }
  }

  private _tryMove(
    fromCell: GameCell,
    dir: LinkDirection,
    movingState: CharacterState,
  ): void {
    let nextCell: GameCell | null;

    if (this._canGoOverWalls) {
      // Ghost: bypass wall links, navigate raw grid
      const [dc, dr] = this._dirDelta(dir);
      nextCell = this._grid.getCell(fromCell.col + dc, fromCell.row + dr);
    } else {
      nextCell = fromCell.links.get(dir) ?? null;
    }

    if (!nextCell) return;
    if (nextCell.isUnwalkable) return;

    this._startX = this._x;
    this._startY = this._y;
    this._nextX = nextCell.centerX;
    this._nextY = nextCell.centerY;
    this._lerpAmount = 0;
    this._elapsedMS = 0;
    this._stepDurationMS = null;
    this._stepCommitted = false;
    this._state = movingState;

    this._playWalkAnimation(movingState);
  }

  private _handleReversal(action: CharacterActions): void {
    const reverse = this._reverseOf(action);
    if (reverse !== this._state) return;

    // Swap endpoints and mirror elapsed time
    const tmpX = this._startX;
    const tmpY = this._startY;
    this._startX = this._nextX;
    this._startY = this._nextY;
    this._nextX = tmpX;
    this._nextY = tmpY;
    this._elapsedMS = (this._stepDurationMS ?? this._movementSpeedMS) - this._elapsedMS;
    this._lerpAmount = 1 - this._lerpAmount;

    const newState = this._stateForAction(action);
    if (newState !== null) {
      this._state = newState;
      this._playWalkAnimation(newState);
    }
  }

  private _advanceLerp(deltaMS: number): void {
    if (this._lerpAmount >= 1) return;
    this._elapsedMS += deltaMS;
    this._lerpAmount = Math.min(this._elapsedMS / (this._stepDurationMS ?? this._movementSpeedMS), 1);
    this._x = lerp(this._startX, this._nextX, this._lerpAmount);
    this._y = lerp(this._startY, this._nextY, this._lerpAmount);

    if (this._lerpAmount >= 1) {
      this._x = this._nextX;
      this._y = this._nextY;
      this._stepDurationMS = null;
      // Arrivato: lo stato è subito fermo, ma l'animazione da fermo aspetta il
      // frame dopo. Chi continua a camminare riparte di lì, e far passare la
      // camminata per il fermo la riporterebbe al primo frame a ogni cella.
      this._state = this._idleStateFor(this._state);
      // Chi ha preso le animazioni in mano (la carica del Taurus) non riceve il fermo: prima scattava all'arrivo
      // e non faceva niente, rimandato lo vedrebbe dopo che l'IA le ha restituite.
      this._idleAfterArrival = !this.dontPlayDefaultAnimations;
    }
  }

  // -------------------------------------------------------------------------
  // Animation helpers
  // -------------------------------------------------------------------------

  private _playWalkAnimation(state: CharacterState): void {
    if (this.dontPlayDefaultAnimations) return;
    switch (state) {
      case CharacterState.GoingUp:
        this._animations.play("WalkUp");
        this._setFlip(false);
        this._setShadow("WalkUp", false, this._shadowOffsets?.up ?? null);
        break;
      case CharacterState.GoingDown:
        this._animations.play("WalkDown");
        this._setFlip(false);
        this._setShadow(
          "WalkDown",
          false,
          this._shadowOffsets?.down ?? null,
        );
        break;
      case CharacterState.GoingRight:
        this._animations.play("WalkSide");
        this._setFlip(false);
        this._setShadow(
          "WalkSide",
          false,
          this._shadowOffsets?.right ?? null,
        );
        break;
      case CharacterState.GoingLeft:
        this._animations.play("WalkSide");
        this._setFlip(true);
        this._setShadow(
          "WalkSide",
          true,
          this._shadowOffsets?.left ?? null,
        );
        break;
    }
  }

  private _playIdleAnimation(state: CharacterState): void {
    if (this.dontPlayDefaultAnimations) return;
    switch (state) {
      case CharacterState.IdleUp:
        this._animations.play("IdleUp");
        this._setFlip(false);
        this._setShadow("IdleUp", false, this._shadowOffsets?.up ?? null);
        break;
      case CharacterState.IdleDown:
        this._animations.play("IdleDown");
        this._setFlip(false);
        this._setShadow(
          "IdleDown",
          false,
          this._shadowOffsets?.down ?? null,
        );
        break;
      case CharacterState.IdleRight:
        this._animations.play("IdleSide");
        this._setFlip(false);
        this._setShadow(
          "IdleSide",
          false,
          this._shadowOffsets?.right ?? null,
        );
        break;
      case CharacterState.IdleLeft:
        this._animations.play("IdleSide");
        this._setFlip(true);
        this._setShadow(
          "IdleSide",
          true,
          this._shadowOffsets?.left ?? null,
        );
        break;
    }
  }

  private _setShadow(animName: string, flipped: boolean, offset: { x: number; y: number } | null): void {
    if (!this._shadowSprite || !this._shadowAnimations || !offset) return;
    this._shadowAnimations.play(animName);
    this._shadowSprite.scale.x = flipped ? -1 : 1;
    this._currentShadowOffset = offset;
    this._shadowSprite.x = this._x + offset.x;
    this._shadowSprite.y = this._y + offset.y;
  }

  /**
   * L'ombra non si disegna più: per chi smette di stare in piedi dov'era (Mark che si spappola, che cade in una
   * trappola o che esce dalla porta), altrimenti resterebbe ferma sul pavimento senza di lui.
   */
  protected _hideShadow(): void {
    if (this._shadowSprite) this._shadowSprite.visible = false;
  }

  /** Mette l'ombra ferma sotto il personaggio, col primo frame di `animName` (per chi resta fermo fuori dagli stati). */
  protected _placeStillShadow(animName: string, offset: { x: number; y: number }): void {
    if (!this._shadowSprite || !this._shadowAnimations) return;
    this._setShadow(animName, false, offset);
    this._shadowSprite.texture = this._shadowAnimations.currentFrameTexture;
    this._shadowSprite.visible = true;
  }

  protected _setFlip(flipped: boolean): void {
    this._mainSprite.scale.x = flipped ? -1 : 1;
    this._normalSprite.scale.x = flipped ? -1 : 1;
  }

  private _setIdle(idleState: CharacterState): void {
    if (this._state === idleState) return;
    this._state = idleState;
    this._playIdleAnimation(idleState);
  }

  // -------------------------------------------------------------------------
  // Sprite sync & zIndex
  // -------------------------------------------------------------------------

  private _syncSprites(): void {
    const tex = this._animations.currentFrameTexture;
    this._mainSprite.texture = tex;
    this._mainSprite.x = this._x;
    this._mainSprite.y = this._y;
    segnaPiede(this._mainSprite, this._y + FEET_BELOW_CENTER);

    const normalTex = this._animations.currentNormalFrameTexture;
    if (normalTex) {
      this._normalSprite.texture = normalTex;
      this._normalSprite.visible = true;
    } else {
      this._normalSprite.visible = false;
    }
    this._normalSprite.x = this._x;
    this._normalSprite.y = this._y;

    if (this._shadowSprite && this._shadowAnimations) {
      this._shadowSprite.texture = this._shadowAnimations.currentFrameTexture;
      // Update position every frame so the shadow follows during cell-to-cell lerp
      if (this._currentShadowOffset) {
        this._shadowSprite.x = this._x + this._currentShadowOffset.x;
        this._shadowSprite.y = this._y + this._currentShadowOffset.y;
      }
    }
  }

  /** Disegnato sempre davanti a questo personaggio (il mostro che colpisce Mark), qualunque sia la riga. */
  protected _drawInFrontOf: Character | null = null;

  /** La luce resta accesa a morte finita: Mark muore mentre il mondo sfuma al nero, che la porta via con sé. */
  protected keepsLightWhenDead = false;

  /** La morte la chiude la sottoclasse con finishDying(), non il timer di 1 s (Mark: a fine animazione). */
  protected endsDyingItself = false;

  protected finishDying(): void {
    this._state = CharacterState.Dead;
    if (this.surroundingLight && !this.keepsLightWhenDead) this.surroundingLight.enabled = false;
  }

  private _recalculateZIndex(): void {
    let z = zForCharacter(this._y);
    if (this._drawInFrontOf) z = Math.max(z, zForCharacter(this._drawInFrontOf._y) + 0.00001);
    this._mainSprite.zIndex = z;
    this._normalSprite.zIndex = z;
  }

  // -------------------------------------------------------------------------
  // Torch
  // -------------------------------------------------------------------------

  private _updateLightPosition(deltaMS: number): void {
    if (!this.surroundingLight || !this._torchOffsets) return;
    const offset = this._forDirection(this._torchOffsets);
    if (this._torchSpriteDeltas) {
      this.surroundingLight.deltaForWall = this._forDirection(this._torchSpriteDeltas);
    }
    this.surroundingLight.floorY = this._y + FEET_BELOW_CENTER;
    const targetX = this._x + offset.x;
    const targetY = this._y + offset.y;
    const k = Numbers.lerpFactor(0.2, deltaMS);
    this.surroundingLight.position.x = lerp(
      this.surroundingLight.position.x,
      targetX,
      k,
    );
    this.surroundingLight.position.y = lerp(
      this.surroundingLight.position.y,
      targetY,
      k,
    );
  }

  /** Il valore della direzione in cui il personaggio guarda. */
  private _forDirection(values: TorchOffsets): { x: number; y: number } {
    switch (this._state) {
      case CharacterState.GoingUp:
      case CharacterState.IdleUp:
        return values.up;
      case CharacterState.GoingLeft:
      case CharacterState.IdleLeft:
        return values.left;
      case CharacterState.GoingRight:
      case CharacterState.IdleRight:
        return values.right;
      default:
        return values.down;
    }
  }

  // -------------------------------------------------------------------------
  // State helpers
  // -------------------------------------------------------------------------

  private _idleStateFor(movingState: CharacterState): CharacterState {
    switch (movingState) {
      case CharacterState.GoingUp:
        return CharacterState.IdleUp;
      case CharacterState.GoingDown:
        return CharacterState.IdleDown;
      case CharacterState.GoingLeft:
        return CharacterState.IdleLeft;
      case CharacterState.GoingRight:
        return CharacterState.IdleRight;
      default:
        return CharacterState.IdleDown;
    }
  }

  private _isMovingState(state: CharacterState): boolean {
    return (
      state === CharacterState.GoingUp ||
      state === CharacterState.GoingDown ||
      state === CharacterState.GoingLeft ||
      state === CharacterState.GoingRight
    );
  }

  /** Returns the moving state for a given action, or null if not a direction. */
  private _stateForAction(action: CharacterActions): CharacterState | null {
    switch (action) {
      case CharacterActions.Up:
        return CharacterState.GoingUp;
      case CharacterActions.Down:
        return CharacterState.GoingDown;
      case CharacterActions.Left:
        return CharacterState.GoingLeft;
      case CharacterActions.Right:
        return CharacterState.GoingRight;
      default:
        return null;
    }
  }

  /** Returns the CharacterState that is the reverse of the given action. */
  private _reverseOf(action: CharacterActions): CharacterState {
    switch (action) {
      case CharacterActions.Up:
        return CharacterState.GoingDown;
      case CharacterActions.Down:
        return CharacterState.GoingUp;
      case CharacterActions.Left:
        return CharacterState.GoingRight;
      case CharacterActions.Right:
        return CharacterState.GoingLeft;
      default:
        return CharacterState.IdleDown;
    }
  }

  private _dirDelta(dir: LinkDirection): [number, number] {
    switch (dir) {
      case LinkDirection.NorthLink:
        return [0, -1];
      case LinkDirection.SouthLink:
        return [0, 1];
      case LinkDirection.EastLink:
        return [1, 0];
      case LinkDirection.WestLink:
        return [-1, 0];
    }
  }
}

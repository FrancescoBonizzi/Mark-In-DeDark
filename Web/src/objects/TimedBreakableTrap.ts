import { Container, Rectangle, Sprite, Spritesheet } from "pixi.js";
import { SpriteAnimation } from "../animation/SpriteAnimation";
import { getTexture } from "../assets/AssetsLoader";
import { Character } from "../characters/Character";
import { Z_GROUND_OBJECTS } from "../grid/ZIndexCalculator";
import { MarkLight } from "../lighting/MarkLight";
import { SoundManagerInstance } from "../services/SoundInstance";
import { InstantlyDieTrap } from "./InstantlyDieTrap";
import { TriggerObject } from "./TriggerObject";

const BREAK_TIME_MS = 2000; // GameConfig.BreakableTrapBreakingTimeSeconds
const COVER_FRAME_MS = 200;
const BREAK_FRAME_MS = 80;

/** Un chiarore che sale dalle crepe: al buio la lastra si riconosce da qualche passo, e dopo il crollo si vede il buco. */
const LIGHT_COLOR = 0xd9c7a0;
const LIGHT_OPACITY = 0.5;
const GLOW_TINT = 0x6b6252;

const enum BreakState {
  Idle,
  GoingToBreak,
  Breaking,
  Broken,
}

/** Breakable cover trap — breaks after standing on it. */
export class TimedBreakableTrap extends TriggerObject {
  private _breakState: BreakState = BreakState.Idle;
  private _elapsed = 0;
  /** Chi ci stava sopra quando è crollata: gli altri nel buco ci camminano. */
  openedBy: Character | null = null;

  private readonly _coverSprite: Sprite;
  private readonly _coverAnim: SpriteAnimation;
  private readonly _breakingAnim: SpriteAnimation;
  private readonly _brokenSprite: Sprite;
  private readonly _holeTrap: InstantlyDieTrap;
  private readonly _lightMapSprites: Sprite[] = [];

  readonly surroundingLight: MarkLight;

  private readonly _container: Container;
  private readonly _center: { x: number; y: number };
  private _stopCracking: (() => void) | null = null;

  constructor(
    sheets: Spritesheet[],
    cellX: number,
    cellY: number,
    cellSize: number,
    container: Container,
    normalContainer: Container,
    specularContainer: Container,
    affectedCharacters: Character[] = [],
  ) {
    const cx = cellX + cellSize / 2;
    const cy = cellY + cellSize / 2;
    // HitBoxTolerance(30, 30, 60, 60)
    super(new Rectangle(cx - 30, cy - 30, 60, 60), false, affectedCharacters);

    this._container = container;
    this._center = { x: cx, y: cy };

    this._holeTrap = new InstantlyDieTrap(
      sheets,
      cellX,
      cellY,
      cellSize,
      container,
      affectedCharacters,
    );
    this._holeTrap.setVisible(false);

    // Cover animation (idle: 2 frames)
    // La trappola è la stessa in tutte le ambientazioni, perché si riconosca sempre: attorno si vede il loro pavimento.
    const coverFrames = [1, 2].map((n) => getTexture(sheets, `Grounds/trap/trap_${n}`));
    this._coverAnim = new SpriteAnimation(
      coverFrames,
      [],
      COVER_FRAME_MS,
      true,
    );
    this._coverSprite = new Sprite(coverFrames[0]!);
    this._coverSprite.anchor.set(0.5);
    this._coverSprite.x = cx;
    this._coverSprite.y = cy;
    this._coverSprite.zIndex = Z_GROUND_OBJECTS;
    container.addChild(this._coverSprite);

    // Sotto la pietra il rilievo e il lucido del pavimento non valgono: li coprono due mappe neutre della sua sagoma.
    for (const [mappa, strato] of [["normal", normalContainer], ["spec", specularContainer]] as const) {
      const s = new Sprite(getTexture(sheets, `Grounds/trap/trap_${mappa}`));
      s.anchor.set(0.5);
      s.position.set(cx, cy);
      s.zIndex = Z_GROUND_OBJECTS;
      strato.addChild(s);
      this._lightMapSprites.push(s);
    }

    this.surroundingLight = new MarkLight({
      x: cx,
      y: cy,
      z: 45,
      opacity: LIGHT_OPACITY,
      radius: 110,
      castsShadows: false,
      color1: LIGHT_COLOR,
      color2: LIGHT_COLOR,
      distanceSquared: 2_200,
    });
    this.surroundingLight.lightMaskScale = 1.1;
    this.surroundingLight.glowTint = GLOW_TINT;
    this.surroundingLight.wallOpacityFactor = 0.2;
    this.surroundingLight.deltaForGround = { x: 0, y: 0 };

    // Breaking animation (7 frames)
    const breakFrames = Array.from({ length: 7 }, (_, i) => getTexture(sheets, `Grounds/trap/trap_breaking_${i + 1}`));
    this._breakingAnim = new SpriteAnimation(
      breakFrames,
      [],
      BREAK_FRAME_MS,
      false,
    );

    // Broken state sprite
    this._brokenSprite = new Sprite(getTexture(sheets, "Grounds/trap/trap_broken"));
    this._brokenSprite.anchor.set(0.5);
    this._brokenSprite.x = cx;
    this._brokenSprite.y = cy;
    this._brokenSprite.zIndex = Z_GROUND_OBJECTS;
    this._brokenSprite.visible = false;
    container.addChild(this._brokenSprite);
  }

  override addAffectedCharacter(character: Character): void {
    this._holeTrap.addAffectedCharacter(character);
    super.addAffectedCharacter(character);
  }

  override removeAffectedCharacter(character: Character): void {
    this._holeTrap.removeAffectedCharacter(character);
    super.removeAffectedCharacter(character);
  }

  protected _onTrigger(character: Character, deltaMS: number): void {
    if (this._breakState === BreakState.Idle) {
      this._breakState = BreakState.GoingToBreak;
      this._stopCracking = SoundManagerInstance.play("trapCrack", this._center);
      this._elapsed = 0;
      return;
    }

    if (this._breakState === BreakState.GoingToBreak) {
      this._elapsed += deltaMS;
      if (this._elapsed >= BREAK_TIME_MS) this.openedBy = character;
    }
  }

  protected override _onTriggerLeft(): void {
    if (this._breakState === BreakState.GoingToBreak) {
      this._breakState = BreakState.Idle;
      this._stopCracking?.();
      this._elapsed = 0;
      this._coverSprite.texture = this._coverAnim.currentFrame;
    }
  }

  override update(deltaMS: number): void {
    switch (this._breakState) {
      case BreakState.Idle:
        super.update(deltaMS);
        this._coverSprite.visible = true;
        this._brokenSprite.visible = false;
        this._holeTrap.setVisible(false);
        break;

      case BreakState.GoingToBreak:
        super.update(deltaMS);
        this._coverAnim.update(deltaMS);
        this._coverSprite.texture = this._coverAnim.currentFrame;
        if (this._elapsed >= BREAK_TIME_MS) {
          this._breakState = BreakState.Breaking;
          this._stopCracking?.();
          SoundManagerInstance.play("trapCollapse", this._center);
          this._breakingAnim.reset();
          this._coverSprite.texture = this._breakingAnim.currentFrame;
          this._brokenSprite.visible = true;
          this._holeTrap.setVisible(true);
        }
        break;

      case BreakState.Breaking:
        this._brokenSprite.visible = true;
        this._holeTrap.setVisible(true);
        this._breakingAnim.update(deltaMS);
        this._coverSprite.texture = this._breakingAnim.currentFrame;
        if (this._breakingAnim.isFinished) {
          this._breakState = BreakState.Broken;
          this._coverSprite.visible = false;
          this._brokenSprite.visible = true;
          this.resetTriggerState();
        }
        break;

      case BreakState.Broken:
        this._brokenSprite.visible = true;
        this._holeTrap.setVisible(true);
        this._holeTrap.update(deltaMS);
        break;
    }
  }

  override destroy(): void {
    this._holeTrap.destroy();
    this._container.removeChild(this._coverSprite);
    this._container.removeChild(this._brokenSprite);
    this._coverSprite.destroy();
    this._brokenSprite.destroy();
    for (const s of this._lightMapSprites) s.destroy();
  }
}

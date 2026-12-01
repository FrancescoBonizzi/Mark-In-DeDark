import { Container, Rectangle, Sprite, Texture } from "pixi.js";
import { GameGrid } from "../grid/GameGrid";
import type { UscitaLanterna } from "../grid/LevelConfig";
import { WallEsteticDoor } from "../grid/WallEsteticDoor";
import { Z_OVERALL, zForWall } from "../grid/ZIndexCalculator";
import { MarkLight } from "../lighting/MarkLight";
import { GAME_PIXEL_UNITS } from "../world/pixelGrid";
import { createNormalTwin } from "./normalTwin";

/** Dove si appendono le lanterne sul portone, in pixel di gioco: i bracci sugli stipiti, a questa altezza. */
const LANTERNA_STIPITE_X = 8;
const LANTERNA_Y = 18;
/** La luce delle lanterne accese: più forte di quella che l'uscita aveva sempre, perché adesso dice «aperta». */
const OPACITA_ACCESA = 0.5;
/** Il bagliore sul lucchetto che scatta aperto: sale e si spegne in questo tempo. */
const BAGLIORE_MS = 700;
/** Il colore del bagliore: quello delle fiamme delle lanterne che l'hanno appena illuminato. */
const BAGLIORE_COLORE = 0xffc070;

/**
 * La zona d'uscita (port di C# Exit.cs). La sua luce è spenta finché Mark non prende la chiave: si accende con
 * `turnOn`, insieme alle lanterne del portone dove il pacco le ha. Toccata con la chiave, `setOpen` apre il
 * passaggio e il portone (catene comprese).
 */
export class Exit {
  readonly collisionRectangle: Rectangle;
  readonly surroundingLight: MarkLight;
  readonly centerX: number;
  readonly centerY: number;

  private readonly _exitDoor: WallEsteticDoor | null;
  private readonly _grid: GameGrid;
  private _isOpen = false;
  private _isLit = false;
  private readonly _lanterne: { sprite: Sprite; accesa: UscitaLanterna["accesa"] }[] = [];
  private readonly _bagliore: Sprite | null = null;
  /** Ms dallo scatto del lucchetto; -1 prima. */
  private _baglioreMs = -1;
  private _pulseTimer = 0;
  private static readonly PULSE_BASE_OPACITY = OPACITA_ACCESA;
  private static readonly PULSE_AMP = 0.15;
  private static readonly PULSE_SPEED = 0.003; // rad/ms

  constructor(
    centerX: number,
    centerY: number,
    exitDoor: WallEsteticDoor | null,
    grid: GameGrid,
    lanterne: [UscitaLanterna, UscitaLanterna] | null = null,
    container: Container | null = null,
    normalContainer: Container | null = null,
    glowTexture: Texture | null = null,
  ) {
    this._exitDoor = exitDoor;
    this._grid = grid;
    this.centerX = centerX;
    this.centerY = centerY;
    // HitBoxTolerance(60, 60, 120, 120)
    this.collisionRectangle = new Rectangle(
      centerX - 60,
      centerY - 60,
      120,
      120,
    );

    this.surroundingLight = new MarkLight({
      x: centerX,
      y: centerY,
      z: 31,
      opacity: 0.3,
      radius: 80,
      castsShadows: false,
      color1: 0xffaa44,
      color2: 0xff8800,
      distanceSquared: 2_200,
      distanceSquaredForWall: 7_000,
    });
    this.surroundingLight.lightMaskScale = 0.9;
    // La porta è sul bordo alto della cella; spostiamo la luce verso l'alto
    this.surroundingLight.deltaForWall = { x: 0, y: -110 };
    this.surroundingLight.deltaForGround = { x: 0, y: -20 };
    this.surroundingLight.enabled = false;

    if (lanterne && exitDoor && container && normalContainer) {
      const porta = exitDoor.position;
      const largo = 2 * (exitDoor.centerPosition.x - porta.x);
      const z = zForWall(exitDoor.centerPosition.y) + 0.0002;
      // La sinistra ha il braccio a destra, che finisce sullo stipite; la destra è il suo specchio.
      const [sinistra, destra] = lanterne;
      const posti = [
        { l: sinistra, x: porta.x + LANTERNA_STIPITE_X * GAME_PIXEL_UNITS - sinistra.spenta.width },
        { l: destra, x: porta.x + largo - LANTERNA_STIPITE_X * GAME_PIXEL_UNITS },
      ];
      for (const { l, x } of posti) {
        const sprite = new Sprite(l.spenta);
        sprite.x = x;
        sprite.y = porta.y + LANTERNA_Y * GAME_PIXEL_UNITS;
        sprite.zIndex = z;
        container.addChild(sprite);
        if (l.normal) createNormalTwin(sprite, l.normal, normalContainer);
        this._lanterne.push({ sprite, accesa: l.accesa });
      }
    }

    // Il bagliore è luce, non pixel art: si scala liberamente, come l'alone dei bracieri.
    if (glowTexture && exitDoor?.hasChains && container) {
      const p = exitDoor.padlockPosition;
      const b = new Sprite(glowTexture);
      b.anchor.set(0.5);
      b.x = p.x;
      b.y = p.y;
      b.scale.set(0.35);
      b.blendMode = "add";
      b.tint = BAGLIORE_COLORE;
      b.alpha = 0;
      b.zIndex = Z_OVERALL;
      container.addChild(b);
      this._bagliore = b;
    }
  }

  /** Quanto resta Mark sulla soglia prima di entrare: il tempo che le catene cadano. */
  get unlockMs(): number {
    return this._exitDoor?.unlockMs ?? 0;
  }

  /** Il lucchetto delle catene scatta aperto, con un bagliore: la chiave ha fatto effetto. */
  openPadlock(): void {
    if (this._baglioreMs >= 0) return;
    this._exitDoor?.openPadlock();
    this._baglioreMs = 0;
  }

  get isLit(): boolean {
    return this._isLit;
  }

  /** Mark ha la chiave: le lanterne si accendono e l'uscita fa luce. */
  turnOn(): void {
    if (this._isLit) return;
    this._isLit = true;
    for (const l of this._lanterne) l.sprite.texture = l.accesa;
    this.surroundingLight.enabled = true;
    this.surroundingLight.opacity = OPACITA_ACCESA;
  }

  get isOpen(): boolean {
    return this._isOpen;
  }

  setOpen(): void {
    if (this._isOpen) return;
    this._isOpen = true;
    this._exitDoor?.unlock();
    this._grid.openExitPassage();
  }

  /** Il bagliore del lucchetto e, a porta aperta, la luce che pulsa. */
  update(deltaMS: number): void {
    if (this._bagliore && this._baglioreMs >= 0 && this._baglioreMs <= BAGLIORE_MS) {
      this._baglioreMs += deltaMS;
      // Sale in fretta e si spegne piano.
      const t = this._baglioreMs / BAGLIORE_MS;
      this._bagliore.alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
    }
    if (!this._isOpen) return;
    this._pulseTimer += deltaMS;
    this.surroundingLight.opacity =
      Exit.PULSE_BASE_OPACITY +
      Math.sin(this._pulseTimer * Exit.PULSE_SPEED) * Exit.PULSE_AMP;
    this.surroundingLight.update(deltaMS);
  }
}

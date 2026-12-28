import { Container, Rectangle, Sprite } from "pixi.js";
import { CELL_SIZE } from "../grid/GameCell";
import { GameGrid } from "../grid/GameGrid";
import type { UscitaLanterna } from "../grid/LevelConfig";
import { WallEsteticDoor } from "../grid/WallEsteticDoor";
import { zForWall } from "../grid/ZIndexCalculator";
import { lampColors, setDoorLightMotion } from "../lighting/lampLight";
import { MarkLight } from "../lighting/MarkLight";
import { segnaMuro, segnaPiede } from "../lighting/piedi";
import { SoundManagerInstance } from "../services/SoundInstance";
import { GAME_PIXEL_UNITS } from "../world/pixelGrid";
import { createNormalTwin } from "./normalTwin";

/** Dove si appendono le lanterne sul portone, in pixel di gioco: i bracci sugli stipiti, a questa altezza. */
const LANTERNA_STIPITE_X = 8;
const LANTERNA_Y = 18;
/** La luce delle lanterne accese: più forte di quella che l'uscita aveva sempre, perché adesso dice «aperta». */
const OPACITA_ACCESA = 0.5;
/**
 * La luce al minimo, prima della chiave: quanto basta perché catene e lucchetto si intravedano nel buio, anche dove
 * l'ambientazione non ha le lanterne. Una luce sola al centro del portone, come quella accesa.
 */
const OPACITA_MINIMO = 0.12;
/** Quanto la fiamma di una lanterna illumina sé stessa, accesa e al minimo. */
const FIAMMA_ACCESA = 1;
const FIAMMA_MINIMO = 0.35;

/**
 * La zona d'uscita. Nasce con una luce flebile, e con le lanterne al minimo dove
 * l'ambientazione le ha. Presa la chiave, `turnOn` accende lanterne e luce. Toccata con la
 * chiave, `setOpen` apre il passaggio e il portone (catene comprese).
 */
export class Exit {
  readonly collisionRectangle: Rectangle;
  readonly surroundingLight: MarkLight;
  /** Una lucina su ogni fiamma: quella al centro del portone le prende di striscio e le lascerebbe nere. */
  readonly flameLights: MarkLight[] = [];
  readonly centerX: number;
  readonly centerY: number;

  private readonly _exitDoor: WallEsteticDoor | null;
  private readonly _grid: GameGrid;
  private _isOpen = false;
  private _isLit = false;
  private readonly _lanterne: { sprite: Sprite; accesa: UscitaLanterna["accesa"] }[] = [];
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
    ambientazioneId = 0,
  ) {
    const [color1, color2] = lampColors(ambientazioneId, [0xffaa44, 0xff8800]);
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
      color1,
      color2,
      distanceSquared: 2_200,
      distanceSquaredForWall: 7_000,
    });
    this.surroundingLight.lightMaskScale = 0.9;
    // Senza lanterne la luce sui muri sta a metà del portone, dove la tarano le normal disegnate delle ambientazioni vecchie.
    this.surroundingLight.deltaForWall = { x: 0, y: -110 };
    this.surroundingLight.deltaForGround = { x: 0, y: -20 };
    this.surroundingLight.enabled = true;
    this.surroundingLight.opacity = OPACITA_MINIMO;

    if (lanterne && exitDoor && container && normalContainer) {
      const porta = exitDoor.position;
      const largo = 2 * (exitDoor.centerPosition.x - porta.x);
      // Mezza cella più avanti del centro della cella, come il portone (`WallEsteticDoor`), e appena davanti a lui,
      // catene e lucchetto: più indietro la siepe che scende accanto all'uscita (livello 1) copriva la lanterna di
      // destra. Resta dietro a chi sta nella cella davanti.
      const z = zForWall(exitDoor.centerPosition.y + 96) + 0.0002;
      // La sinistra ha il braccio a destra, che finisce sullo stipite; la destra è il suo specchio.
      const [sinistra, destra] = lanterne;
      const posti = [
        { l: sinistra, x: porta.x + LANTERNA_STIPITE_X * GAME_PIXEL_UNITS - sinistra.minimo.width },
        { l: destra, x: porta.x + largo - LANTERNA_STIPITE_X * GAME_PIXEL_UNITS },
      ];
      for (const { l, x } of posti) {
        const sprite = new Sprite(l.minimo);
        sprite.x = x;
        sprite.y = porta.y + LANTERNA_Y * GAME_PIXEL_UNITS;
        sprite.zIndex = z;
        // Appese al portone, poggiano dove poggia lui.
        segnaPiede(sprite, exitDoor.collisionRectangle.y + exitDoor.collisionRectangle.height / 2);
        container.addChild(sprite);
        const appesi = l.normal ? [sprite, createNormalTwin(sprite, l.normal, normalContainer)] : [sprite];
        segnaMuro({ x: exitDoor.centerPosition.x, y: exitDoor.centerPosition.y - CELL_SIZE / 2 }, ...appesi);
        this._lanterne.push({ sprite, accesa: l.accesa });
        this.flameLights.push(lucinaDellaFiamma(sprite, lampColors(ambientazioneId, [0xffcc88, 0xffaa55])));
      }
      // Con le lanterne la luce sui muri parte da loro, appese alla facciata poco davanti alla faccia: sullo schermo
      // è il piede del portone. Più a nord starebbe dietro la faccia, che guarda verso chi gioca, e non la
      // illuminerebbe.
      this.surroundingLight.deltaForWall = { x: 0, y: -20 };
    }
    for (const l of [this.surroundingLight, ...this.flameLights]) setDoorLightMotion(l, ambientazioneId);
  }

  /** Quanto resta Mark sulla soglia prima di entrare: le catene cadono col lucchetto che svanisce, i battenti si aprono. */
  get unlockMs(): number {
    return this._exitDoor?.unlockMs ?? 0;
  }

  /** Mark ha la chiave: le lanterne si accendono e l'uscita fa luce. */
  turnOn(): void {
    if (this._isLit) return;
    this._isLit = true;
    SoundManagerInstance.play("lanternsLit");
    for (const l of this._lanterne) l.sprite.texture = l.accesa;
    for (const l of this.flameLights) l.opacity = FIAMMA_ACCESA;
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

  /** A porta aperta, la luce che pulsa. */
  update(deltaMS: number): void {
    if (!this._isOpen) return;
    this._pulseTimer += deltaMS;
    this.surroundingLight.opacity =
      Exit.PULSE_BASE_OPACITY +
      Math.sin(this._pulseTimer * Exit.PULSE_SPEED) * Exit.PULSE_AMP;
  }
}

/** Arriva alla lanterna e poco oltre: a terra e sul portone la luce la fa quella dell'uscita. */
function lucinaDellaFiamma(lanterna: Sprite, [color1, color2]: readonly [number, number]): MarkLight {
  const luce = new MarkLight({
    x: lanterna.x + lanterna.width / 2,
    y: lanterna.y + lanterna.height * 0.4,
    z: 20,
    opacity: FIAMMA_MINIMO,
    radius: 50,
    color1,
    color2,
    castsShadows: false,
    distanceSquared: 1,
    distanceSquaredForWall: 500,
  });
  luce.isFlame = true;
  luce.lightMaskScale = 0.35;
  luce.deltaForWall = { x: 0, y: 0 };
  luce.deltaForGround = { x: 0, y: 0 };
  return luce;
}

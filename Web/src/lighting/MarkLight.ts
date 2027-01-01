/**
 * Game-level light source. Animates color between color1 and color2 with a
 * linear ping-pong cycle.
 */

/**
 * Zoom della camera a cui sono tarati z e distanceSquared di ogni luce: sono in pixel della canvas logica,
 * non in unità di mondo. ShadowSystem li riporta allo zoom attuale (z × k, distanze² × k², k = zoom / questo).
 */
export const LIGHT_CALIBRATION_ZOOM = 8 / 15;

/**
 * Frazione del raggio fino a cui il cerchio di luce delle ombre è pieno, poi cala a zero sul bordo. Bassa perché una
 * fiamma è forte vicino e fioca lontano: la luce arriva fino allo stesso bordo, senza il taglio netto di un faro.
 * WARNING: la neve rifà lo stesso cerchio a codice (SnowingManager), quindi legge questo valore.
 */
export const LIGHTMAP_FLAT_EDGE = 0.4;

/** Un colore 0xRRGGBB come canali 0-1. */
export function colorChannels(color: number): { r: number; g: number; b: number } {
  return { r: ((color >> 16) & 0xff) / 255, g: ((color >> 8) & 0xff) / 255, b: (color & 0xff) / 255 };
}

export class MarkLight {
  position: { x: number; y: number };
  color1: number;
  color2: number;
  currentColor: number;
  opacity: number;
  /** World-space illumination radius in pixels. */
  radius: number;
  castsShadows: boolean;
  enabled: boolean;
  /** Altezza sul pavimento per le normal map, in pixel della canvas logica a LIGHT_CALIBRATION_ZOOM. */
  z: number;
  /** Radius of the physical light source — controls penumbra softness. */
  sourceRadius: number;

  /** World-space position offset applied when computing the light for ground tiles. */
  deltaForGround: { x: number; y: number } = { x: 0, y: 100 };
  /**
   * World-space position offset applied when computing the light for wall/pillar tiles.
   * Vale anche per gli sprite: per illuminare un'altra parte della figura (petto, fiamma) si cambia questo, non
   * la posizione della luce, che sposterebbe anche le ombre proiettate e il bagliore a terra.
   */
  deltaForWall: { x: number; y: number } = { x: 0, y: -60 };
  /** Whether this light draws a glow sprite on the specular lightmask and the shadow lightmap. */
  isGlowEnabled = true;
  /** Whether this light contributes to the additional glow mask composited on the shadow lightmap. */
  drawInAdditionalLightMask = true;
  /**
   * Quota dell'intensità usata sugli sprite e sui muri (passata con deltaForWall), il pavimento resta a piena
   * intensità. Serve a una luce tenuta vicino al viso, che altrimenti lo brucia.
   */
  wallOpacityFactor = 1;
  /** Scale of the glow sprite for this light. */
  lightMaskScale = 2.0;
  /** Colore e forza del bagliore a terra: bianco lo schiarisce del tutto, più scuro lo lascia nella penombra. */
  glowTint = 0xffffff;
  /** Quota di intensità che il tremolio della fiamma toglie al massimo (0 = luce ferma). */
  flicker = 0;

  /** Di quanto la fiamma balla attorno al suo posto, in unità di mondo: con lei si spostano luce e ombre. Solo per le luci ferme. */
  sway = 0;
  /** In quanto fa un giro la lanterna traforata che proietta stelle attorno a sé (0 = non proietta niente). */
  spinMs = 0;
  /** Vola sopra i muri: è l'unica luce che ne accende le cime, più alte di ogni fiamma. */
  isAboveWalls = false;
  /** Una fiamma vera, non una luce di servizio: attorno le si vedono alone, fumo e polvere (`AirMesh`). */
  isFlame = false;

  /** Ognuna parte da un punto suo, o le luci della stessa stanza tremerebbero tutte insieme. */
  private _motionClock = Math.random() * 1000;
  private readonly _swayOffset = { x: 0, y: 0 };

  private _t = 0;
  private _direction = 1;
  /** Full ping-pong cycle duration in ms. */
  private readonly _period = 3000;
  private readonly _distanceSquared: number;
  private readonly _distanceSquaredForWall: number;
  private _originalColor2: number;

  constructor(
    options: {
      x?: number;
      y?: number;
      color1?: number;
      color2?: number;
      opacity?: number;
      radius?: number;
      castsShadows?: boolean;
      z: number;
      sourceRadius?: number;
      distanceSquared: number;
      distanceSquaredForWall?: number;
    },
  ) {
    this.position = { x: options.x ?? 0, y: options.y ?? 0 };
    this.color1 = options.color1 ?? 0xffaa44;
    this.color2 = options.color2 ?? 0xff6600;
    this._originalColor2 = this.color2;
    this.currentColor = this.color1;
    this.opacity = options.opacity ?? 1;
    this.radius = options.radius ?? 800;
    this.castsShadows = options.castsShadows ?? true;
    this.enabled = true;
    this.z = options.z;
    this.sourceRadius = options.sourceRadius ?? 20;
    this._distanceSquared = options.distanceSquared;
    this._distanceSquaredForWall =
      options.distanceSquaredForWall ?? this._distanceSquared;
  }

  update(deltaMS: number): void {
    this._t += deltaMS * this._direction;
    if (this._t >= this._period) {
      this._t = this._period;
      this._direction = -1;
    } else if (this._t <= 0) {
      this._t = 0;
      this._direction = 1;
    }
    this.currentColor = lerpColor(
      this.color1,
      this.color2,
      this._t / this._period,
    );
    this._motionClock += deltaMS / 1000;
    const c = this._motionClock;
    // Seni a frequenze non multiple fra loro: un moto che non si ripete a vista, come una fiamma nell'aria.
    if (this.sway > 0) {
      const x = (this.sway * (Math.sin(c * 3.1) + Math.sin(c * 7.3 + 2.1) * 0.6 + Math.sin(c * 1.3 + 0.7) * 0.8)) / 2.4;
      const y = (this.sway * (Math.sin(c * 4.3 + 1.1) + Math.sin(c * 9.1 + 0.4) * 0.5)) / 3;
      this.position.x += x - this._swayOffset.x;
      this.position.y += y - this._swayOffset.y;
      this._swayOffset.x = x;
      this._swayOffset.y = y;
    }
    if (this.flicker > 0) {
      const noise = (Math.sin(c * 14.6) + Math.sin(c * 26.2 + 1.7) + Math.sin(c * 5.8 + 4.1)) / 6 + 0.5;
      this.currentColor = lerpColor(this.currentColor, 0x000000, this.flicker * noise);
    }
  }

  /** Distance squared for ground normal map pass. */
  get distanceSquaredForGround(): number {
    return this._distanceSquared;
  }

  /** Distance squared for wall/pillar normal map pass. */
  get distanceSquaredForWall(): number {
    return this._distanceSquaredForWall;
  }

  /** Current light colour as linear RGB [0-1] triple for the normal map shader. */
  get colorNormalVec3(): { r: number; g: number; b: number } {
    return colorChannels(this.currentColor);
  }

  /** A che punto del giro è la lanterna traforata, in radianti. */
  get spinPhase(): number {
    return this.spinMs > 0 ? ((this._motionClock * 1000) / this.spinMs) * Math.PI * 2 % (Math.PI * 2) : 0;
  }

  /** Sets a temporary color2 (used for Skeleton rage / Taurus charge tinting). */
  setTemporaryColor(color: number): void {
    this.color2 = color;
  }

  /** Restores the original color2. */
  resetColor(): void {
    this.color2 = this._originalColor2;
  }

  /**
   * Quota del pavimento sotto la fiamma, che chi porta la luce aggiorna coi suoi piedi. I muri sono più alti di ogni
   * luce, quindi l'ombra a terra si proietta da quel punto. Null per una luce ferma: vale il suo bagliore.
   */
  floorY: number | null = null;

  /**
   * Origine delle ombre e centro del cerchio di luce sul pavimento: sotto la fiamma, alla quota `floorY` se chi la
   * porta la dà, altrimenti dove cade il suo bagliore (`deltaForGround`).
   */
  getPenumbraPosition(): { x: number; y: number } {
    if (this.floorY !== null) return { x: this.position.x, y: this.floorY };
    return { x: this.position.x + this.deltaForGround.x, y: this.position.y + this.deltaForGround.y };
  }
}

export function lerpColor(c1: number, c2: number, t: number): number {
  const r1 = (c1 >> 16) & 0xff;
  const g1 = (c1 >> 8) & 0xff;
  const b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff;
  const g2 = (c2 >> 8) & 0xff;
  const b2 = c2 & 0xff;
  return (
    (Math.round(r1 + (r2 - r1) * t) << 16) |
    (Math.round(g1 + (g2 - g1) * t) << 8) |
    Math.round(b1 + (b2 - b1) * t)
  );
}

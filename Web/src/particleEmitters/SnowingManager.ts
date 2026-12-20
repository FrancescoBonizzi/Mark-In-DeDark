import { Container, Sprite, Spritesheet } from "pixi.js";
import { getTexture } from "../assets/AssetsLoader";
import { colorChannels, LIGHT_CALIBRATION_ZOOM, LIGHTMAP_FLAT_EDGE, type MarkLight } from "../lighting/MarkLight";
import Numbers from "../services/Numbers";
import Camera from "../world/Camera";
import { GAME_PIXEL_UNITS, GAME_PIXELS_H, GAME_PIXELS_W } from "../world/pixelGrid";

/**
 * Strato di fiocchi alla stessa distanza dalla camera. Le misure sono in pixel di gioco.
 * `parallax` > 1: il fiocco sta fra la camera e il pavimento, quindi scorre più del pavimento quando la camera si
 * muove; i più vicini sono anche più grandi e cadono più veloci.
 */
interface SnowDepth {
  /** Quota dei fiocchi totali in questo strato. */
  share: number;
  /**
   * I fiocchi dello strato, a caso fra questi: sprite a grana fine, un pixel dell'immagine per pixel di gioco. Lontani
   * un pixel solo; vicini disegnati 3×3, a croce e a X (03/12/2026: il quadratino da 2 pixel non si leggeva come neve).
   */
  sprites: readonly string[];
  parallax: number;
  fallSpeed: { min: number; max: number };
  /** Quanto il vento sposta lo strato rispetto al valore globale. */
  windFactor: number;
  /** Ampiezza dell'ondeggiare del singolo fiocco. */
  sway: { min: number; max: number };
}

const DEPTHS: readonly SnowDepth[] = [
  { share: 0.55, sprites: ["Effects/snowflake"], parallax: 1.0, fallSpeed: { min: 16, max: 24 }, windFactor: 0.8, sway: { min: 1, max: 2.5 } },
  { share: 0.33, sprites: ["Effects/snowflake"], parallax: 1.15, fallSpeed: { min: 26, max: 36 }, windFactor: 1.0, sway: { min: 1.5, max: 3.5 } },
  { share: 0.12, sprites: ["Effects/snowflake_vicino_1", "Effects/snowflake_vicino_2"], parallax: 1.35, fallSpeed: { min: 40, max: 54 }, windFactor: 1.2, sway: { min: 2, max: 5 } },
];

/** Fiocchi presenti insieme nella vista di 960×540 pixel di gioco. */
const FLAKES = 1600;
/** Vento medio verso destra e ampiezza delle raffiche intorno a lui, in pixel di gioco al secondo. */
const WIND = 10;
const GUSTS = 20;

/** Ambiente del livello come lo vede il pavimento (LevelCustomization). */
export interface SnowAmbient {
  /** Ambiente delle normal map, 0-1 per canale. */
  normalMap: { r: number; g: number; b: number };
  /** Colore della lightmap fuori dai cerchi di luce (0xRRGGBB). */
  lightmap: number;
}

interface Snowflake {
  sprite: Sprite;
  depth: SnowDepth;
  /** Posizione nella vista, in pixel di gioco: -MARGIN..GAME_PIXELS_W+MARGIN, idem in verticale. */
  x: number;
  y: number;
  fallSpeed: number;
  swayAmplitude: number;
  /** Radianti al secondo. */
  swayFrequency: number;
  swayPhase: number;
  /** Quota sul pavimento, in pixel della canvas a LIGHT_CALIBRATION_ZOOM come `MarkLight.z`. */
  height: number;
}

/** Una luce accesa, coi valori che servono ai fiocchi calcolati una volta per frame. */
interface SnowLight {
  /** Punto che illumina il pavimento (NormalMapFilter), in unità di mondo. */
  x: number;
  y: number;
  /** Quota della luce, in pixel della canvas a LIGHT_CALIBRATION_ZOOM come le distanze. */
  z: number;
  /** distanceSquared × opacità: l'attenuazione è strength / distanza². */
  strength: number;
  opacity: number;
  r: number;
  g: number;
  b: number;
  /** Cerchio colorato della lightmap (Mark, candela posata): raggio 0 per le luci col bagliore. */
  discX: number;
  discY: number;
  discRadius: number;
}

function snowLight(light: MarkLight): SnowLight {
  const color = colorChannels(light.currentColor);
  // Sulla lightmap il cerchio colorato ce l'hanno solo le luci senza bagliore (ShadowSystem._usesGlow).
  const conCerchio = light.castsShadows && !(light.isGlowEnabled && light.drawInAdditionalLightMask);
  const disc = conCerchio ? light.getPenumbraPosition() : { x: 0, y: 0 };
  return {
    x: light.position.x + light.deltaForGround.x,
    y: light.position.y + light.deltaForGround.y,
    z: light.z,
    strength: light.distanceSquaredForGround * light.opacity,
    opacity: light.opacity,
    ...color,
    discX: disc.x,
    discY: disc.y,
    // Il cerchio ha diametro light.radius: pieno fino a LIGHTMAP_FLAT_EDGE del raggio, poi a zero sul bordo, sommato.
    discRadius: conCerchio ? light.radius / 2 : 0,
  };
}

/** Margine fuori dalla vista in cui un fiocco esiste ancora, così non compare né sparisce sul bordo. */
const MARGIN = 8;
const SPAN_W = GAME_PIXELS_W + MARGIN * 2;
const SPAN_H = GAME_PIXELS_H + MARGIN * 2;

/**
 * Quota massima dei fiocchi, nelle unità di `MarkLight.z`: due volte la fiamma di Mark (60), così i fiocchi passano
 * sotto, accanto e sopra la candela.
 */
const MAX_FLAKE_HEIGHT = 120;

function wrap(value: number, span: number): number {
  return ((value % span) + span) % span;
}


/**
 * Nevicata dei livelli all'aperto.
 *
 * I fiocchi vivono nella vista, non nel mondo: un numero fisso, sparsi su tutto lo schermo fin dal primo frame, che
 * rientrano dal lato opposto quando escono. Ognuno ondeggia per conto suo, il vento cambia piano e a raffiche.
 *
 * Luce: un fiocco è neve, quindi si illumina come la neve sul pavimento, con lo stesso modello di
 * NormalMapFilter e della lightmap: ambiente del livello più ogni luce a quadrato inverso, moltiplicati per la
 * lightmap (ambiente più i cerchi colorati, ciascuno per quanto la sua luce supera l'ambiente). Lontano dalle luci si vede appena, come la neve a
 * terra; vicino alla candela si accende del suo colore, e più di un punto del pavimento perché ha una quota e può
 * passare all'altezza della fiamma. Lontano dalla candela resta più chiaro del pavimento: la riceve di fronte, il
 * pavimento di sbieco (il termine di Lambert del filtro). Una luce lunare che li renda visibili ovunque è stata scartata: sarebbero più
 * chiari del terreno su cui cadono.
 *
 * Approssimazioni: il fiocco è trattato come rivolto alla luce (niente termine di Lambert), si disegna senza
 * spostarlo in alto per la quota, non riceve le ombre dei muri e non prende il bagliore di nemici, bracieri, chiave e
 * uscita sulla lightmap, che vale solo per il pavimento.
 */
export class SnowingManager {
  private readonly _camera: Camera;
  private readonly _lights: readonly MarkLight[];
  private readonly _container = new Container();
  private readonly _flakes: Snowflake[] = [];
  private readonly _ambient: { r: number; g: number; b: number };
  private readonly _lightmapAmbient: { r: number; g: number; b: number };
  private _elapsedSeconds = Math.random() * 100;
  private _lastCameraX: number;
  private _lastCameraY: number;

  constructor(
    sheets: Spritesheet[],
    camera: Camera,
    /** Container nelle coordinate del mondo, sopra luci e ombre: ShadowSystem.worldIndicatorsContainer. */
    parent: Container,
    lights: readonly MarkLight[],
    ambient: SnowAmbient,
  ) {
    this._camera = camera;
    this._lights = lights;
    this._ambient = ambient.normalMap;
    this._lightmapAmbient = colorChannels(ambient.lightmap);
    this._lastCameraX = camera.x;
    this._lastCameraY = camera.y;

    for (const depth of DEPTHS) {
      const count = Math.round(FLAKES * depth.share);
      for (let i = 0; i < count; i++) {
        const sprite = new Sprite(getTexture(sheets, depth.sprites[Math.floor(Math.random() * depth.sprites.length)]!));
        this._container.addChild(sprite);
        this._flakes.push({
          sprite,
          depth,
          x: Math.random() * SPAN_W - MARGIN,
          y: Math.random() * SPAN_H - MARGIN,
          fallSpeed: Numbers.randomBetween(depth.fallSpeed.min, depth.fallSpeed.max),
          swayAmplitude: Numbers.randomBetween(depth.sway.min, depth.sway.max),
          swayFrequency: Numbers.randomBetween(0.25, 0.7) * Math.PI * 2,
          swayPhase: Math.random() * Math.PI * 2,
          height: Math.random() * MAX_FLAKE_HEIGHT,
        });
      }
    }

    parent.addChild(this._container);
  }

  update(deltaMS: number): void {
    // Un frame lunghissimo (scheda tornata in primo piano) non deve far saltare la neve.
    const dt = Math.min(deltaMS, 100) / 1000;
    this._elapsedSeconds += dt;
    const t = this._elapsedSeconds;

    // Raffiche: somma di seni a periodi incommensurabili (circa 48 s, 20 s, 9 s), quindi senza ritmo visibile.
    // 1.95 è il massimo della somma: le raffiche restano entro ±GUSTS.
    const gust = Math.sin(t * 0.13) + 0.6 * Math.sin(t * 0.31 + 1.7) + 0.35 * Math.sin(t * 0.71 + 4.1);
    const wind = WIND + (GUSTS * gust) / 1.95;

    // Spostamento della camera in pixel di gioco: un fiocco più vicino alla camera scorre più del pavimento.
    const cameraDX = (this._camera.x - this._lastCameraX) / GAME_PIXEL_UNITS;
    const cameraDY = (this._camera.y - this._lastCameraY) / GAME_PIXEL_UNITS;
    this._lastCameraX = this._camera.x;
    this._lastCameraY = this._camera.y;

    // Angolo in alto a sinistra della vista in pixel di gioco interi, come lo disegna Camera._applyTransform
    // (camera.y è il bordo inferiore): un fiocco su un pixel intero della vista cade su un pixel dello schermo.
    const viewLeft = Math.round(this._camera.x / GAME_PIXEL_UNITS);
    const viewTop = Math.round((this._camera.y - this._camera.height) / GAME_PIXEL_UNITS);
    const lights = this._lights.filter((light) => light.enabled).map(snowLight);

    for (const flake of this._flakes) {
      // Il pavimento scorre sullo schermo di -cameraDX; il fiocco, più vicino alla camera, di -cameraDX × parallax.
      const parallax = flake.depth.parallax;
      flake.x = wrap(flake.x + MARGIN + (wind * flake.depth.windFactor * dt - cameraDX * parallax), SPAN_W) - MARGIN;
      flake.y = wrap(flake.y + MARGIN + (flake.fallSpeed * dt - cameraDY * parallax), SPAN_H) - MARGIN;

      const sway = flake.swayAmplitude * Math.sin(t * flake.swayFrequency + flake.swayPhase);
      const worldX = (viewLeft + Math.round(flake.x + sway)) * GAME_PIXEL_UNITS;
      const worldY = (viewTop + Math.round(flake.y)) * GAME_PIXEL_UNITS;
      flake.sprite.x = worldX;
      flake.sprite.y = worldY;
      // la luce si legge al centro del fiocco (3×3 nello strato vicino), non nell'angolo
      flake.sprite.tint = this._lightAt(worldX + flake.sprite.width / 2, worldY + flake.sprite.height / 2, flake.height, lights);
    }
  }

  destroy(): void {
    this._container.removeFromParent();
    this._container.destroy({ children: true });
    this._flakes.length = 0;
  }

  /** Colore della neve nel punto di mondo (x, y): stesso conto del pavimento, vedi il commento della classe. */
  private _lightAt(x: number, y: number, height: number, lights: readonly SnowLight[]): number {
    let r = this._ambient.r;
    let g = this._ambient.g;
    let b = this._ambient.b;
    let mapR = this._lightmapAmbient.r;
    let mapG = this._lightmapAmbient.g;
    let mapB = this._lightmapAmbient.b;

    for (const light of lights) {
      const dx = (x - light.x) * LIGHT_CALIBRATION_ZOOM;
      const dy = (y - light.y) * LIGHT_CALIBRATION_ZOOM;
      const dz = light.z - height;
      const attenuation = light.strength / Math.max(dx * dx + dy * dy + dz * dz, 1);
      r += light.r * attenuation;
      g += light.g * attenuation;
      b += light.b * attenuation;

      if (light.discRadius > 0) {
        const distance = Math.hypot(x - light.discX, y - light.discY) / light.discRadius;
        const disc = distance <= LIGHTMAP_FLAT_EDGE ? 1 : Math.max(0, (1 - distance) / (1 - LIGHTMAP_FLAT_EDGE));
        const weight = disc * light.opacity;
        // Come sulla lightmap il cerchio porta solo quanto la luce supera l'ambiente, ma senza il suo colore: il fiocco
        // lo prende già sopra, e il bianco tinto due volte dalla candela diventava rosso.
        const sopra = Math.max(
          light.r - this._lightmapAmbient.r,
          light.g - this._lightmapAmbient.g,
          light.b - this._lightmapAmbient.b,
          0,
        ) * weight;
        mapR += sopra;
        mapG += sopra;
        mapB += sopra;
      }
    }

    const red = Math.min(1, r) * Math.min(1, mapR);
    const green = Math.min(1, g) * Math.min(1, mapG);
    const blue = Math.min(1, b) * Math.min(1, mapB);
    return (Math.round(red * 255) << 16) | (Math.round(green * 255) << 8) | Math.round(blue * 255);
  }

}

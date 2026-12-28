import {
  Application,
  BlurFilter,
  Container,
  Graphics,
  Rectangle,
  RenderTexture,
  Sprite,
  Texture,
} from "pixi.js";
import type { IWall } from "../grid/IWall";
import type { Pillar } from "../grid/Pillar";
import type Camera from "../world/Camera";
import { FEET_BELOW_CENTER, RENDER_H, RENDER_W, restoreSnappedChildren, snapChildren, snappedSpritePosition, toGamePixel, type SnapSaved } from "../world/pixelGrid";
import { chiaveLato, Hull } from "./Hull";
import { colorChannels, LIGHT_CALIBRATION_ZOOM, LIGHTMAP_FLAT_EDGE, type MarkLight } from "./MarkLight";
import { FOOT_KIND, FOOT_OFFSET, FOOT_SCALE, NormalMapPass } from "./NormalMapMesh";
import { AirMesh, MAX_FLAMES, type AirFlame } from "./AirMesh";
import { piedeDi, riflessoDi } from "./piedi";
import { HeatMesh } from "./HeatMesh";
import { MistMesh } from "./MistMesh";
import { OwnLightMesh } from "./OwnLightMesh";
import { PolishMesh } from "./PolishMesh";
import { sagomaDi } from "./sagome";
import { shineSunOn } from "./Sunlight";
import { RIPPLE_SECONDS, WaterMesh } from "./WaterMesh";

/** Quanto la faccia di un muro finisce sotto il suo piede (metà della sua sagoma d'ombra), in unità di mondo: lì comincia il riflesso. */
export const WALL_BASE = 40;
const GAME_W = RENDER_W;
const GAME_H = RENDER_H;
/** Size (px) of the pre-rendered radial gradient texture. */
const LIGHT_TEX_SIZE = 256;
/** Limit per-light shadow work to nearby hulls (reduces black crush and frame spikes). */
const MAX_SHADOW_HULLS_PER_LIGHT = 180;
const SHADOW_HULL_CULL_RADIUS_MULTIPLIER = 1.75;
/**
 * Quanto è alta la cima dei muri sopra il pavimento, in unità di mondo: la faccia di un muro a grana fine, 60 pixel di
 * gioco da 8/3. Più in alto di ogni fiamma, così la cima resta al buio.
 */
const ALTEZZA_MURI = 160;
/**
 * La maschera delle ombre che taglia la luce su oggetti e pavimento sta a un quarto della risoluzione delle RT: letta
 * con il filtro lineare ha già il bordo morbido, e la sfocatura costa poco.
 */
const SHADOW_MASK_DIVISOR = 4;
/** Quanto fuori dallo schermo (pixel della RT) una fiamma accende ancora l'aria che si vede. */
const AIR_MARGIN = 300;
/** Lo stesso, per il calore: trema solo sopra il fuoco. */
const HEAT_MARGIN = 140;

interface RenderDebugConfig {
  enabled: boolean;
  logEveryNFrames: number;
  singleLightIndex: number | undefined;
  forceAmbient: { r: number; g: number; b: number } | undefined;
  disableMultiply: boolean;
  sampleLuma: boolean;
  /** Debug: mostra il pavimento grezzo (_groundRT) senza NM filter, per diagnostica colori tile. */
  showGroundRT: boolean;
  /** Debug: nasconde _lightmapSprite per vedere _normalMappedGroundRT direttamente senza il multiply. */
  hideLightmap: boolean;
  /** Debug: salta il composite della specular masked RT su _normalMappedGroundRT. */
  disableSpecular: boolean;
  /** Debug: mostra _specularLightmaskRT al posto di _normalMappedGroundRT. */
  showSpecLightmask: boolean;
  /** Debug: mostra _specularMaskedRT al posto di _normalMappedGroundRT. */
  showSpecMasked: boolean;
  /** Debug: mostra _lightmap RT grezzo (prima del multiply) al posto di _normalMappedGroundRT. */
  showLightmap: boolean;
  /** Debug: spegne il riflesso degli oggetti (specular di muri e oggetti). */
  disableObjectSpecular: boolean;
  /** Debug: mostra _objectsSpecularRT al posto degli oggetti illuminati. */
  showObjectSpecular: boolean;
  /** Debug: la luce sulle normal map torna ad attraversare i muri (niente maschera delle ombre né mappa dei piedi). */
  disableLightOcclusion: boolean;
  /** Debug: muri e pilastri tornano a prendere la luce sul piano dello schermo, non in altezza. */
  disableWallHeight: boolean;
}

export interface ObjectGlow { texture: Texture; tint: number }

const DEFAULT_RENDER_DEBUG: RenderDebugConfig = {
  enabled: false,
  logEveryNFrames: 120,
  singleLightIndex: undefined,
  forceAmbient: undefined,
  disableMultiply: false,
  sampleLuma: false,
  showGroundRT: false,
  hideLightmap: false,
  disableSpecular: false,
  showSpecLightmask: false,
  showSpecMasked: false,
  showLightmap: false,
  disableObjectSpecular: false,
  showObjectSpecular: false,
  disableLightOcclusion: false,
  disableWallHeight: false,
};

/**
 * Da dove si guarda la scena, per il riflesso degli oggetti: da sud e dall'alto, in coordinate di schermo (y verso il
 * basso = verso chi gioca), come le normal decodificate dal filtro.
 */
const VISTA = { x: 0, y: 0.6, z: 0.8 };

/** Svuota un contenitore che si riusa a ogni fotogramma. */
function destroyChildren(container: Container): void {
  for (const child of container.removeChildren()) child.destroy();
}

/**
 * Shadow + Normal-Map system (Task 5).
 *
 * Stage layout after construction:
 *   [0] _normalMappedGroundSprite  — ground with normal map lighting applied
 *   [1] _lightmapSprite            — shadow lightmap (multiply, ground only)
 *   [2] _normalMappedObjectsSprite — walls/pillars with normal map lighting
 *   [3] camera._world              — particelle della torcia, disegnate direttamente (fuori dalle RT, senza luce)
 *   [4] _air                       — alone, fumo e polvere attorno alle fiamme (dal primo fotogramma)
 *   [5] worldIndicatorsContainer   — neve, sopra luci e ombre; la neve si illumina da sé
 *                                    (SnowingManager)
 *
 * Per-frame pipeline:
 *   1. Ground base      → _groundRT
 *   2. Ground normals   → _groundNormalRT
 *   2a. Ground specular → _groundSpecularRT
 *   2b. Specular lightmask → _specularLightmaskRT    (glow sprites)
 *   2c. Specular masked → _specularMaskedRT           (specular × lightmask)
 *   3. Normal-map ground: per-light Lambertian (additive) + additive composite of specularMasked → _normalMappedGroundRT
 *   4. Objects base     → _objectsRT
 *   5. Objects normals  → _objectsNormalRT
 *   5b. Objects specular → _objectsSpecularRT        (il container delle normal con le texture `_spec`)
 *   6. Normal-map objs: per-light Lambertian + riflesso Blinn-Phong (additive) → _normalMappedObjectsRT
 *   6b-6c. Acqua, riflesso del pavimento lucido, calore, nebbia e aria → mesh sullo stage
 *   7. Shadow lightmap  → _lightmap (ambient fill + per-light circle - shadows + glow mask additively)
 */
export class ShadowSystem {
  lights: MarkLight[] = [];
  hulls: Hull[] = [];

  /** Wall→hull pairs for dynamic enabled-state sync (cancello d'ingresso, muri rotti). */
  private _wallHullPairs: Array<{ wall: IWall; hull: Hull }> = [];

  ambientColor = 0x000000;
  ambientAlpha = 1.0;
  normalMapAmbienceColor: { r: number; g: number; b: number } = {
    r: 0,
    g: 0,
    b: 0,
  };
  /** Scale of glow sprites for specular lightmask and shadow lightmap. Set from LevelCustomization. */
  glowScale = 2.0;

  private readonly _camera: Camera;

  private readonly _groundContainer: Container;
  private readonly _groundNormalContainer: Container;
  private readonly _groundSpecularContainer: Container;
  /** Normal di un oggetto → la sua specular (solo grana fine, vedi objectSpeculars). */
  private readonly _objectSpeculars: ReadonlyMap<Texture, Texture>;
  /** Pezzo → ciò che l'acqua mostra al suo posto (vedi `objectReflections`). */
  private readonly _objectReflections: ReadonlyMap<Texture, Texture>;
  /** Specular degli oggetti a schermo: R = intensità, G = lucentezza; nero dove un oggetto non riflette. */
  private readonly _objectsSpecularRT: RenderTexture;
  private readonly _objectsGlowRT: RenderTexture;
  private readonly _objectsGlowScene = new Container();
  private readonly _glowSaved: { child: Container; texture: Texture | null; tint: number }[] = [];
  /** Texture e tinte degli sprite di normal durante la passata della specular, ripristinate subito dopo. */
  private readonly _specSaved: { child: Container; texture: Texture | null; tint: number }[] = [];
  private readonly _objectsContainer: Container;
  private readonly _objectsNormalContainer: Container;

  /** Glow sprite texture used for specular lightmask and shadow lightmap (Effects/glow). Null if not available. */
  private readonly _glowTexture: Texture | null;

  // RenderTextures
  private readonly _groundRT: RenderTexture;
  private readonly _groundNormalRT: RenderTexture;
  private readonly _groundSpecularRT: RenderTexture;
  private readonly _specularLightmaskRT: RenderTexture;
  private readonly _specularMaskedRT: RenderTexture;
  private readonly _normalMappedGroundRT: RenderTexture;
  private readonly _objectsRT: RenderTexture;
  private readonly _objectsNormalRT: RenderTexture;
  private readonly _normalMappedObjectsRT: RenderTexture;
  private readonly _lightmap: RenderTexture;
  private readonly _lightTexture: Texture;
  /**
   * Mappa dei piedi degli oggetti: per ogni pixel di uno sprite con un piede (`piedi.ts`), la y di schermo del punto
   * del pavimento su cui poggia (vedi FOOT_SCALE); trasparente o nero dove il pixel prende la luce al suo posto.
   */
  private readonly _footRT: RenderTexture;
  /** Ombre di una luce, a un quarto di risoluzione, prima della sfocatura. */
  private readonly _maskScratchRT: RenderTexture;
  /** Maschera delle ombre di ogni luce (indice di `lights`), sfocata: R = quanto il pavimento è in ombra. */
  private readonly _shadowMaskRTs: RenderTexture[] = [];
  /** Per ogni luce del fotogramma: le sue ombre (bianche) e gli hull che le fanno, o null se non ne fa. */
  private _shadowsForLight: ({ gfx: Graphics; hulls: Hull[] } | null)[] = [];
  /** Texture, tinte, alfa e visibilità degli oggetti durante la passata dei piedi, ripristinate subito dopo. */
  private readonly _footSaved: {
    child: Container;
    texture: Texture | null;
    tint: number;
    alpha: number;
    visible: boolean;
  }[] = [];

  /**
   * Le pozzanghere: sprite in coordinate di mondo, dove l'alfa dice quanto è fonda l'acqua. Vuoto, la passata si salta.
   */
  readonly waterContainer = new Container();
  /** L'acqua alla grana del gioco: la sua forma e chi si specchia diverso da com'è. */
  private _water: { maskRT: RenderTexture; extraRT: RenderTexture; mesh: WaterMesh; hasReflections: boolean } | null = null;
  private _waterSeconds = 0;
  /** Quanto il pavimento specchia chi ci sta sopra: 0, niente riflesso. */
  floorPolish = 0;
  private _polish: PolishMesh | null = null;
  /** L'aria attorno alle fiamme: niente di giorno. */
  private _air: AirMesh | null = null;
  private _airSeconds = 0;
  /** Chi scosta la nebbia che sta a terra: null, e la nebbia non c'è. */
  mistAround: Sprite | null = null;
  private _mist: MistMesh | null = null;
  /** I fuochi che fanno tremare l'aria sopra di loro, in coordinate di mondo. */
  heatSources: readonly { x: number; y: number }[] = [];
  private _heat: HeatMesh | null = null;
  /** Splende il sole: una luce in più su pavimento e oggetti. */
  isDaylight = false;
  /** I cerchi nell'acqua, in coordinate di mondo. */
  private readonly _ripples: { x: number; y: number; age: number; strength: number }[] = [];

  // Display-list sprites
  private readonly _normalMappedGroundSprite: Sprite;
  private readonly _lightmapSprite: Sprite;
  private readonly _normalMappedObjectsSprite: Sprite;
  private _warnedNoLights = false;

  // --- Player death fade (Task 2) ---
  /** Container on top of stage (world-space coords, camera-synced) for the player death overlay sprite. */
  readonly playerDeathContainer: Container;
  /**
   * Indicatori del mondo che devono leggersi anche al buio (la neve): coordinate di mondo,
   * sincronizzato con la camera, disegnato sopra luci e ombre a piena luminosità.
   */
  readonly worldIndicatorsContainer: Container;
  /** Ciò che fa luce da sé sul pavimento (le vene del Ventre), in coordinate di mondo: sopra il buio, sotto muri e personaggi. */
  readonly floorGlowContainer: Container;
  /**
   * Luce propria di muri e oggetti: per lo sprite della loro normal, il disegno che si accende e la sua tinta. Chi sta davanti
   * la copre, perché la passata disegna tutta la scena.
   */
  readonly objectGlows = new Map<Container, ObjectGlow>();
  /** Ciò che moltiplica la luce propria, in coordinate di mondo: il battito nelle vene dei muri, pixel per pixel. */
  readonly objectGlowMask = new Container();
  private _deathFading = false;
  private _deathFadeElapsedMs = 0;
  private _deathFadeDurationMs = 1500;

  /**
   * Container for character shadow sprites.
   * Rendered onto _normalMappedGroundRT after the normal-map pass, in AlphaBlend,
   * with camera transform applied.
   */
  readonly shadowContainer = new Container();

  /** Sfocatura delle maschere delle ombre (passata 2d). */
  private readonly _blurFilter = new BlurFilter({ strength: 3, quality: 2 });
  /**
   * Sfocatura di una luce sulla lightmap (passata 7), che la somma alle altre. Il suo riquadro può uscire dallo schermo:
   * ritagliato, non avrebbe più la misura che serve a `_lightmapFrame`.
   */
  private readonly _lightmapBlurFilter = new BlurFilter({ strength: 3, quality: 2, clipToViewport: false });
  /** Le luci sul pavimento (passata 3) e sugli oggetti (passata 6). */
  private readonly _groundLights: NormalMapPass;
  private readonly _objectsLights: NormalMapPass;

  // --- Pre-allocated objects to reduce per-frame garbage (Task Bonus: memory) ---
  /** Empty container used for clearColor renders instead of allocating Graphics each frame. */
  private readonly _emptyContainer!: Container;
  /** Posizioni logiche salvate durante l'aggancio al pixel di gioco, riusate a ogni passata. */
  private readonly _snapSaved: SnapSaved = { children: [], xy: [] };
  /** Reusable camera-transform container for borrowed-child renders. */
  private readonly _camContainer!: Container;
  /** Reusable sortable camera-transform container for objects pass. */
  private readonly _camSortableContainer!: Container;
  // WARNING: ciò che si passa a `renderer.render` va creato una volta sola. PixiJS tiene per sempre un batcher, coi suoi
  // buffer, per ogni radice che ha disegnato, anche distrutta: con radici nuove a ogni fotogramma si perdevano 17 MB al
  // secondo, finché il browser restava senza memoria e la pagina diventava nera.
  private readonly _specGlowContainer = new Container();
  private readonly _lightmapGlowContainer = new Container();
  private readonly _waterCamContainer = new Container();
  /** Contenitore con `_lightmapBlurFilter`: ci passa una luce alla volta, disegnata solo nel suo riquadro. */
  private readonly _lightmapBlurContainer: Container;
  /** Riquadro della luce in corso, senza il margine che il filtro aggiunge da sé (vedi `_lightmapFrame`). */
  private readonly _lightmapFilterArea = new Rectangle();
  /** Sprite wrapping _specularMaskedRT with additive blend; reused for NM ground composite. */
  private readonly _specMaskedCompositeSprite!: Sprite;
  /** Sprite wrapping _specularLightmaskRT; reused for specular masked step. */
  private readonly _specLightmaskCopySprite!: Sprite;
  /** Sprite wrapping _groundSpecularRT with multiply blend; reused for specular masked step. */
  private readonly _specMultiplySprite!: Sprite;
  /** Wrapper container for _specMultiplySprite; required so blend mode applies against existing RT content. */
  private readonly _specMultiplyContainer!: Container;
  /** Inquadratura della camera ridotta a un quarto, per disegnare le ombre nella maschera. */
  private readonly _maskContainer: Container;
  /** Sprite di _maskScratchRT dentro _maskBlurContainer, che lo sfoca nella maschera della luce. */
  private readonly _maskBlurSprite: Sprite;
  private readonly _maskBlurContainer: Container;

  constructor(
    app: Application,
    camera: Camera,
    groundContainer: Container,
    groundNormalContainer: Container,
    groundSpecularContainer: Container,
    objectsContainer: Container,
    objectsNormalContainer: Container,
    glowTexture: Texture | null,
    objectSpeculars: ReadonlyMap<Texture, Texture> = new Map(),
    objectReflections: ReadonlyMap<Texture, Texture> = new Map(),
  ) {
    this._objectReflections = objectReflections;
    this._objectSpeculars = objectSpeculars;
    this._camera = camera;
    this._groundContainer = groundContainer;
    this._groundNormalContainer = groundNormalContainer;
    this._groundSpecularContainer = groundSpecularContainer;
    this._objectsContainer = objectsContainer;
    this._objectsNormalContainer = objectsNormalContainer;
    this._glowTexture = glowTexture;

    if (!this._glowTexture) {
      console.warn(
        "[ShadowSystem] glow texture is missing; specular/lightmap glow passes will be skipped.",
      );
    }

    const mkRT = () => RenderTexture.create({ width: GAME_W, height: GAME_H });

    this._groundRT = mkRT();
    this._groundNormalRT = mkRT();
    this._groundSpecularRT = mkRT();
    this._specularLightmaskRT = mkRT();
    this._specularMaskedRT = mkRT();
    this._normalMappedGroundRT = mkRT();
    this._objectsRT = mkRT();
    this._objectsNormalRT = mkRT();
    this._normalMappedObjectsRT = mkRT();
    this._objectsSpecularRT = mkRT();
    this._objectsGlowRT = mkRT();
    this._objectsGlowScene.addChild(new OwnLightMesh(this._objectsGlowRT));
    this._lightmap = mkRT();
    this._footRT = mkRT();
    this._maskScratchRT = this._createMaskRT();
    this._maskContainer = new Container();
    this._maskBlurSprite = new Sprite(this._maskScratchRT);
    this._maskBlurContainer = new Container();
    this._maskBlurContainer.filters = [this._blurFilter];
    this._maskBlurContainer.addChild(this._maskBlurSprite);
    this._lightTexture = this._createLightTexture(LIGHT_TEX_SIZE);

    // Pre-allocate reusable objects (avoids per-frame allocation — Task Bonus: memory)
    this._emptyContainer = new Container();
    this._camContainer = new Container();
    this._camSortableContainer = new Container();
    this._camSortableContainer.sortableChildren = true;

    this._groundLights = new NormalMapPass(this._groundRT, this._groundNormalRT);
    this._objectsLights = new NormalMapPass(this._objectsRT, this._objectsNormalRT);

    this._lightmapBlurFilter.blendMode = "add";
    this._lightmapBlurContainer = new Container();
    this._lightmapBlurContainer.filters = [this._lightmapBlurFilter];
    this._lightmapBlurContainer.filterArea = this._lightmapFilterArea;

    this._specMaskedCompositeSprite = new Sprite(this._specularMaskedRT);
    this._specMaskedCompositeSprite.blendMode = 'add';

    this._specLightmaskCopySprite = new Sprite(this._specularLightmaskRT);

    this._specMultiplySprite = new Sprite(this._groundSpecularRT);
    this._specMultiplySprite.blendMode = 'multiply';
    this._specMultiplyContainer = new Container();
    this._specMultiplyContainer.addChild(this._specMultiplySprite);

    // [0] Ground with normal map lighting
    this._normalMappedGroundSprite = new Sprite(this._normalMappedGroundRT);
    app.stage.addChildAt(this._normalMappedGroundSprite, 0);

    // [1] Shadow lightmap — multiply blend darkens the ground
    this._lightmapSprite = new Sprite(this._lightmap);
    this._lightmapSprite.blendMode = "multiply";
    app.stage.addChildAt(this._lightmapSprite, 1);

    // [2] Walls/pillars with normal map lighting (above lightmap — no shadow multiply)
    this._normalMappedObjectsSprite = new Sprite(this._normalMappedObjectsRT);
    app.stage.addChildAt(this._normalMappedObjectsSprite, 2);

    this.floorGlowContainer = new Container();
    app.stage.addChildAt(this.floorGlowContainer, 2);

    this.worldIndicatorsContainer = new Container();
    app.stage.addChild(this.worldIndicatorsContainer);

    // [4] Player death overlay — world-space container above everything (camera-synced each frame)
    this.playerDeathContainer = new Container();
    app.stage.addChild(this.playerDeathContainer);
  }

  // -------------------------------------------------------------------------
  // Hull / light management
  // -------------------------------------------------------------------------

  addLight(light: MarkLight): void {
    this.lights.push(light);
  }

  removeLight(light: MarkLight): void {
    const i = this.lights.indexOf(light);
    if (i !== -1) this.lights.splice(i, 1);
  }

  addHull(hull: Hull): void {
    this.hulls.push(hull);
  }

  /** Un cerchio che si allarga nell'acqua da un punto del mondo: una goccia, un passo. */
  addRipple(x: number, y: number, strength = 1): void {
    this._ripples.push({ x, y, age: 0, strength });
  }

  removeHull(hull: Hull): void {
    const i = this.hulls.indexOf(hull);
    if (i !== -1) this.hulls.splice(i, 1);
  }

  addHullsFromWalls(walls: IWall[]): void {
    for (const wall of walls) {
      for (const rect of wall.shadowRects ?? wall.hullRects) {
        const hull = Hull.fromRectangle(rect);
        this.hulls.push(hull);
        this._wallHullPairs.push({ wall, hull });
      }
    }
  }

  addHullsFromPillars(pillars: Pillar[]): void {
    for (const pillar of pillars) {
      for (const rect of pillar.hullRects) {
        this.hulls.push(Hull.fromRectangle(rect));
      }
    }
  }

  /**
   * Starts fading out the world rendering (ground + lightmap + objects sprites) over `durationMs`.
   * `playerDeathContainer` (above the fading layer) is NOT faded — it stays fully visible.
   * Call once when the player death sequence begins.
   */
  startDeathFade(durationMs: number = 1500): void {
    this._deathFadeDurationMs = durationMs;
    this._deathFadeElapsedMs = 0;
    this._deathFading = true;
  }

  // -------------------------------------------------------------------------
  // Per-frame update
  // -------------------------------------------------------------------------

  update(app: Application, deltaMS: number): void {
    const renderer = app.renderer;
    const cw = this._camera.worldContainer;
    // z, distanze e blur delle luci sono in pixel di RT tarati a LIGHT_CALIBRATION_ZOOM: k li porta allo zoom
    // attuale, così luce, attenuazione e penombra restano le stesse rispetto al mondo.
    const k = cw.scale.x / LIGHT_CALIBRATION_ZOOM;
    const debug = this._readRenderDebugConfig();

    this._lightmapSprite.blendMode = debug.disableMultiply
      ? "normal"
      : "multiply";
    this._lightmapSprite.visible = !debug.hideLightmap;

    if (this.lights.length === 0 && !this._warnedNoLights) {
      this._warnedNoLights = true;
      console.warn(
        "[ShadowSystem] no lights registered; normal-map passes will render black.",
      );
    }

    // Sync hull enabled state from walls (cancello che si chiude, muri rotti, uscita)
    for (const { wall, hull } of this._wallHullPairs) {
      hull.enabled = wall.hullRects.length > 0;
    }

    // NOTE: le luci le anima chi le porta (personaggi, candele): animarle anche qui ne raddoppiava il ritmo.

    // Sync playerDeathContainer with camera transform every frame (children use world coords)
    this.playerDeathContainer.position.copyFrom(cw.position);
    this.playerDeathContainer.scale.copyFrom(cw.scale);
    this.playerDeathContainer.pivot.copyFrom(cw.pivot);
    for (const c of [this.worldIndicatorsContainer, this.floorGlowContainer]) {
      c.position.copyFrom(cw.position);
      c.scale.copyFrom(cw.scale);
      c.pivot.copyFrom(cw.pivot);
    }

    // Death fade: fade out world sprites, playerDeathContainer stays at alpha=1
    if (this._deathFading) {
      this._deathFadeElapsedMs += deltaMS;
      const t = Math.min(1, this._deathFadeElapsedMs / this._deathFadeDurationMs);
      const alpha = 1 - t;
      this._normalMappedGroundSprite.alpha = alpha;
      this._lightmapSprite.alpha = alpha;
      this._normalMappedObjectsSprite.alpha = alpha;
      if (this._water) this._water.mesh.fade = alpha;
      if (this._polish) this._polish.fade = alpha;
      if (this._air) this._air.fade = alpha;
      if (this._mist) this._mist.fade = alpha;
      // Ridisegna la scena già illuminata: sopra quella che svanisce resterebbe accesa.
      if (this._heat) this._heat.visible = alpha === 1;
      this.worldIndicatorsContainer.alpha = alpha;
      this.floorGlowContainer.alpha = alpha;
    }

    // Prende in prestito un container del mondo nel container della camera, lo disegna e lo restituisce.
    // Gli sprite si disegnano su pixel interi di gioco e tornano subito alla posizione logica: unico punto
    // in cui si aggancia il mondo, e il finally ripristina anche quando una passata lancia.
    const renderBorrowed = (cam: Container, child: Container, target: RenderTexture, clear: boolean) => {
      cam.position.copyFrom(cw.position);
      cam.scale.copyFrom(cw.scale);
      cam.pivot.copyFrom(cw.pivot);
      snapChildren(child, this._snapSaved);
      cam.addChild(child);
      try {
        renderer.render({ container: cam, target, clear });
      } finally {
        cam.removeChild(child);
        restoreSnappedChildren(this._snapSaved);
      }
    };
    const renderWithCam = (child: Container, target: RenderTexture, clear: boolean) =>
      renderBorrowed(this._camContainer, child, target, clear);
    // Same but with sortableChildren=true (for objects passes).
    const renderWithCamSortable = (child: Container, target: RenderTexture, clear: boolean) =>
      renderBorrowed(this._camSortableContainer, child, target, clear);

    // ------------------------------------------------------------------
    // 1. Ground base → _groundRT (opaque black background)
    // ------------------------------------------------------------------
    renderer.render({ container: this._emptyContainer, target: this._groundRT, clear: true, clearColor: [0, 0, 0, 1] });
    renderWithCam(this._groundContainer, this._groundRT, false);

    // ------------------------------------------------------------------
    // DEBUG: showGroundRT — mostra il pavimento grezzo senza NM filter
    // ------------------------------------------------------------------
    if (debug.showGroundRT) {
      const groundCopySprite = new Sprite(this._groundRT);
      renderer.render({ container: groundCopySprite, target: this._normalMappedGroundRT, clear: true });
      groundCopySprite.destroy();
      return;
    }

    // ------------------------------------------------------------------
    // 2. Ground normals → _groundNormalRT (neutral normal 0x8080FF fill)
    // Non col nero: in diverse ambientazioni il terreno non ha la sua normal map, e lì vale la normal neutra.
    // ------------------------------------------------------------------
    renderer.render({ container: this._emptyContainer, target: this._groundNormalRT, clear: true, clearColor: [0x80 / 255, 0x80 / 255, 1, 1] });
    renderWithCam(this._groundNormalContainer, this._groundNormalRT, false);

    // ------------------------------------------------------------------
    // 2a. Ground specular → _groundSpecularRT
    // ------------------------------------------------------------------
    renderer.render({ container: this._emptyContainer, target: this._groundSpecularRT, clear: true, clearColor: [0, 0, 0, 1] });
    renderWithCam(this._groundSpecularContainer, this._groundSpecularRT, false);

    // ------------------------------------------------------------------
    // 2b. Specular lightmask → _specularLightmaskRT
    //     Glow sprites from all lights
    // ------------------------------------------------------------------
    renderer.render({ container: this._emptyContainer, target: this._specularLightmaskRT, clear: true, clearColor: [0, 0, 0, 1] });
    if (this._glowTexture && this.lights.length > 0) {
      const glowContainer = this._specGlowContainer;
      glowContainer.position.copyFrom(cw.position);
      glowContainer.scale.copyFrom(cw.scale);
      glowContainer.pivot.copyFrom(cw.pivot);

      if (debug.enabled) {
        console.log(`[spec-lightmask] glowScale=${this.glowScale} glowTexSize=${this._glowTexture.source.width}x${this._glowTexture.source.height}`);
      }

      for (const light of this.lights) {
        if (!light.enabled || !light.isGlowEnabled) continue;
        const glow = new Sprite(this._glowTexture);
        glow.anchor.set(0.5);
        glow.x = light.position.x + light.deltaForGround.x;
        glow.y = light.position.y + light.deltaForGround.y;
        glow.scale.set(this.glowScale);
        if (debug.enabled) {
          const { sx, sy } = this._worldToScreen(glow.x, glow.y, cw);
          const screenR = (this._glowTexture.source.width / 2) * this.glowScale * cw.scale.x;
          console.log(`[spec-lightmask] glow world=(${glow.x.toFixed(0)},${glow.y.toFixed(0)}) screen=(${sx.toFixed(1)},${sy.toFixed(1)}) screenRadius=${screenR.toFixed(1)}`);
        }
        glowContainer.addChild(glow);
      }

      renderer.render({ container: glowContainer, target: this._specularLightmaskRT, clear: false });
      destroyChildren(glowContainer);
    }

    // ------------------------------------------------------------------
    // 2c. Specular masked → _specularMaskedRT
    //     specular * lightmask (pixel multiply)
    // ------------------------------------------------------------------
    // Start with the lightmask as base (pre-created sprite)
    renderer.render({ container: this._specLightmaskCopySprite, target: this._specularMaskedRT, clear: true });
    // Multiply specular onto the lightmask → result = specular * lightmask
    // Use container wrapper: blend mode on a root sprite does not apply against existing RT content in PixiJS 8 (seen on its WebGL renderer).
    renderer.render({ container: this._specMultiplyContainer, target: this._specularMaskedRT, clear: false });

    // ------------------------------------------------------------------
    // DEBUG: showSpecLightmask / showSpecMasked
    // ------------------------------------------------------------------
    if (debug.showSpecLightmask) {
      const s = new Sprite(this._specularLightmaskRT);
      renderer.render({ container: s, target: this._normalMappedGroundRT, clear: true });
      s.destroy();
      return;
    }
    if (debug.showSpecMasked) {
      const s = new Sprite(this._specularMaskedRT);
      renderer.render({ container: s, target: this._normalMappedGroundRT, clear: true });
      s.destroy();
      return;
    }

    // ------------------------------------------------------------------
    // 3. Normal-map ground pass → _normalMappedGroundRT
    //    L'ambient è dentro lo shader, accumulato una volta per luce via additive blend
    //    Per-light: additive Lambertian + ambient per-pass
    //    Al termine: composizione additiva di _specularMaskedRT
    // ------------------------------------------------------------------
    // Clear RT to black — l'ambient viene ora accumulato dallo shader per ogni luce
    renderer.render({ container: this._emptyContainer, target: this._normalMappedGroundRT, clear: true, clearColor: [0, 0, 0, 1] });

    // La composizione additiva di specular e lightmask si fa PRIMA del loop delle luci.
    // Additivo è commutativo (A+B = B+A) e renderlo qui (su RT pulita da black fill) evita il
    // problema PixiJS 8 per cui i render diretti su una RT già usata come filter-target si comportano
    // come overwrite invece di accumulo.
    // Skip specular composite when no specular geometry exists (groundSpecularContainer empty).
    // multiply blend on a black RT via root-Sprite does not zero the lightmask in PixiJS 8 (seen on its WebGL renderer);
    // compositing the raw lightmask additively produces incorrect glow artifacts on the floor.
    if (!debug.disableSpecular) {
      renderer.render({ container: this._specMaskedCompositeSprite, target: this._normalMappedGroundRT, clear: false });
    }

    // 2d. Ombre di ogni luce → _shadowMaskRTs: tagliano la sua luce su pavimento e oggetti (passate 3 e 6), che
    //     altrimenti attraverserebbe i muri. La passata 7 riusa le stesse ombre per la lightmap.
    // Con disableLightOcclusion (debug) le passate 3 e 6 restano senza maschere; la 7 usa le ombre lo stesso.
    const occlusion = !debug.disableLightOcclusion;
    this._buildShadowMasks(renderer, cw, k, debug);
    const maskFor = (i: number): Texture | null =>
      occlusion && this._shadowsForLight[i] ? this._shadowMaskRTs[i]! : null;

    // Il pavimento non usa specular (ha il suo riflesso, passate 2a-2c), mappa dei piedi né altezza dei muri.
    this._groundLights.begin();

    // Ambient-only pass: applied exactly once regardless of how many lights exist.
    // Keeping ambient separate from per-light passes prevents it from accumulating
    // N times (once per light), which would brighten the whole scene globally.
    const groundAmbient = this._groundLights.next();
    groundAmbient.setAmbientColor(debug.forceAmbient ?? this.normalMapAmbienceColor);
    groundAmbient.setLight(0, 0, 1, { r: 0, g: 0, b: 0 }, 0, 0);
    groundAmbient.setLightKind(null, false);
    groundAmbient.setShadowMask(null);

    if (this.isDaylight) shineSunOn(this._groundLights.next());

    if (debug.enabled) {
      console.log(`[NM-ground] cw.pos=(${cw.position.x.toFixed(1)},${cw.position.y.toFixed(1)}) scale=(${cw.scale.x.toFixed(3)}) pivot=(${cw.pivot.x.toFixed(1)},${cw.pivot.y.toFixed(1)})`);
    }

    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i]!;
      if (!light.enabled) continue;
      if (debug.singleLightIndex !== undefined && i !== debug.singleLightIndex) continue;

      const { sx, sy } = this._worldToScreen(
        light.position.x + light.deltaForGround.x,
        light.position.y + light.deltaForGround.y,
        cw,
      );
      if (debug.enabled) {
        const c = light.colorNormalVec3;
        console.log(`[NM-ground] light[${i}] world=(${(light.position.x+light.deltaForGround.x).toFixed(0)},${(light.position.y+light.deltaForGround.y).toFixed(0)}) screen=(${sx.toFixed(1)},${sy.toFixed(1)}) z=${(light.z * k).toFixed(1)} distSq=${(light.distanceSquaredForGround * k * k).toFixed(0)} opacity=${light.opacity} rgb=(${c.r.toFixed(2)},${c.g.toFixed(2)},${c.b.toFixed(2)})`);
      }
      const mesh = this._groundLights.next();
      mesh.setAmbientColor({ r: 0, g: 0, b: 0 });
      mesh.setLight(sx, sy, light.z * k, light.colorNormalVec3, light.distanceSquaredForGround * k * k, light.opacity);
      mesh.setLightKind(light.spinMs > 0 ? light.spinPhase : null, light.isAboveWalls);
      mesh.setShadowMask(maskFor(i));
    }
    this._groundLights.end();
    renderer.render({ container: this._groundLights.container, target: this._normalMappedGroundRT, clear: false });

    // ------------------------------------------------------------------
    // 3b. Shadow sprites → _normalMappedGroundRT
    //     Character shadow textures drawn on top of lit ground, AlphaBlend, camera transform.
    // ------------------------------------------------------------------
    if (this.shadowContainer.children.length > 0) {
      renderWithCam(this.shadowContainer, this._normalMappedGroundRT, false);
    }

    // ------------------------------------------------------------------
    // 4. Objects base → _objectsRT
    // ------------------------------------------------------------------
    renderWithCamSortable(this._objectsContainer, this._objectsRT, true);

    // ------------------------------------------------------------------
    // 4b. Piedi degli oggetti → _footRT
    //     Stesso container, con a ogni sprite che ha un piede la sua sagoma tinta della y di schermo del piede; gli
    //     altri si disegnano neri con la loro sagoma, così coprono il piede di ciò che hanno dietro.
    // ------------------------------------------------------------------
    if (occlusion) {
      renderer.render({ container: this._emptyContainer, target: this._footRT, clear: true, clearColor: [0, 0, 0, 0] });
      this._swapToFoot(this._objectsContainer, cw);
      try {
        renderWithCamSortable(this._objectsContainer, this._footRT, false);
      } finally {
        this._restoreFromFoot();
      }
    }

    // ------------------------------------------------------------------
    // 5. Objects normals → _objectsNormalRT (neutral normal = 0x8080FF)
    // ------------------------------------------------------------------
    renderer.render({ container: this._emptyContainer, target: this._objectsNormalRT, clear: true, clearColor: [0x80 / 255, 0x80 / 255, 1, 1] });
    renderWithCamSortable(this._objectsNormalContainer, this._objectsNormalRT, false);

    // ------------------------------------------------------------------
    // 5b. Objects specular → _objectsSpecularRT
    //     Stesso container delle normal, con a ogni sprite la sua specular; chi non ne ha si disegna nero con la
    //     sua sagoma, così copre il riflesso di ciò che ha dietro. Texture e tinta del momento tornano nel finally.
    // ------------------------------------------------------------------
    const objectSpecular = !debug.disableObjectSpecular && this._objectSpeculars.size > 0;
    if (objectSpecular) {
      renderer.render({ container: this._emptyContainer, target: this._objectsSpecularRT, clear: true, clearColor: [0, 0, 0, 1] });
      this._swapToSpecular(this._objectsNormalContainer);
      try {
        renderWithCamSortable(this._objectsNormalContainer, this._objectsSpecularRT, false);
      } finally {
        this._restoreFromSpecular();
      }
      if (debug.showObjectSpecular) {
        const s = new Sprite(this._objectsSpecularRT);
        renderer.render({ container: s, target: this._normalMappedObjectsRT, clear: true });
        s.destroy();
        return;
      }
    }

    // ------------------------------------------------------------------
    // 6. Normal-map objects pass → _normalMappedObjectsRT
    //    Clear to transparent (NOT opaque black) so that non-object pixels
    //    remain transparent and don't cover the ground layer below.
    //    Opaque black fill would cover the floor.
    // ------------------------------------------------------------------
    // Clear to transparent — non-object pixels stay alpha=0, showing ground through.
    renderer.render({ container: this._emptyContainer, target: this._normalMappedObjectsRT, clear: true });

    // 5c. Luce propria → _objectsGlowRT, sommata alle luci: prima di loro, come il riflesso del pavimento (passata 3).
    if (this.objectGlows.size > 0) {
      this._swapToGlow(this._objectsNormalContainer);
      try {
        renderWithCamSortable(this._objectsNormalContainer, this._objectsGlowRT, true);
      } finally {
        this._restoreFromSwap(this._glowSaved);
      }
      if (this.objectGlowMask.children.length > 0) renderWithCam(this.objectGlowMask, this._objectsGlowRT, false);
      renderer.render({ container: this._objectsGlowScene, target: this._normalMappedObjectsRT, clear: false });
    }

    this._objectsLights.begin();
    const nextObjectsMesh = () => {
      const mesh = this._objectsLights.next();
      mesh.setSpecular(objectSpecular ? this._objectsSpecularRT : null, VISTA);
      mesh.setFootMap(occlusion ? this._footRT : null);
      mesh.setWallHeight(ALTEZZA_MURI * Math.abs(cw.scale.y));
      return mesh;
    };

    // Ambient-only pass (same fix as ground pass — ambient once, not per-light).
    const objectsAmbient = nextObjectsMesh();
    objectsAmbient.setAmbientColor(debug.forceAmbient ?? this.normalMapAmbienceColor);
    objectsAmbient.setLight(0, 0, 1, { r: 0, g: 0, b: 0 }, 0, 0);
    objectsAmbient.setLightKind(null, false);
    objectsAmbient.setShadowMask(null);
    objectsAmbient.setLightFloor(null);

    if (this.isDaylight) shineSunOn(nextObjectsMesh());

    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i]!;
      if (!light.enabled) continue;
      if (debug.singleLightIndex !== undefined && i !== debug.singleLightIndex) continue;

      const { sx, sy } = this._worldToScreen(
        light.position.x + light.deltaForWall.x,
        light.position.y + light.deltaForWall.y,
        cw,
      );
      const mesh = nextObjectsMesh();
      mesh.setAmbientColor({ r: 0, g: 0, b: 0 });
      mesh.setLight(sx, sy, light.z * k, light.colorNormalVec3, light.distanceSquaredForWall * k * k, light.opacity * light.wallOpacityFactor);
      mesh.setLightKind(light.spinMs > 0 ? light.spinPhase : null, light.isAboveWalls);
      mesh.setShadowMask(maskFor(i));
      mesh.setLightFloor(debug.disableWallHeight ? null : this._lightFloor(light, cw, k));
    }
    this._objectsLights.end();
    renderer.render({ container: this._objectsLights.container, target: this._normalMappedObjectsRT, clear: false });

    // 6b. Acqua → sprite fra la lightmap e gli oggetti. Specchia la scena già illuminata, quindi le ombre del pavimento
    //     non la scuriscono una seconda volta.
    if (this.waterContainer.children.length > 0 && occlusion) this._renderWater(app, renderer, cw, deltaMS);
    // 6c. Riflesso sul pavimento lucido e aria attorno alle fiamme → stage, sotto gli oggetti e sopra di loro.
    if (this.floorPolish > 0 && occlusion) {
      this._polish ??= app.stage.addChildAt(
        new PolishMesh(this._groundSpecularRT, this._normalMappedObjectsRT, this._footRT),
        app.stage.getChildIndex(this._normalMappedObjectsSprite),
      );
      this._polish.set(WALL_BASE * cw.scale.y, this.floorPolish);
    }
    if (this.heatSources.length > 0) this._moveHeat(app, cw, deltaMS);
    if (this.mistAround && occlusion) this._moveMist(app, cw, deltaMS, this.mistAround);
    if (!this.isDaylight) this._moveAir(app, cw, deltaMS);

    // ------------------------------------------------------------------
    // 7. Shadow lightmap
    // ------------------------------------------------------------------
    {
      const { r, g, b } = colorChannels(this.ambientColor);
      renderer.render({ container: this._emptyContainer, target: this._lightmap, clear: true, clearColor: [r, g, b, this.ambientAlpha] });
    }

    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i]!;
      if (!light.enabled) continue;
      // Fanno ombre tutte le luci (Francesco, 20/12/2026), salvo chi le spegne.
      if (!light.castsShadows) continue;
      if (debug.singleLightIndex !== undefined && i !== debug.singleLightIndex) continue;

      // Il bagliore, o il cerchio sul pavimento sotto la fiamma, dove partono anche le ombre (MarkLight.floorY).
      const usaBagliore = this._usesGlow(light);
      const centro = usaBagliore
        ? { x: light.position.x + light.deltaForGround.x, y: light.position.y + light.deltaForGround.y }
        : light.getPenumbraPosition();
      this._lightmapBlurFilter.strength = light.sourceRadius * 0.15 * k;
      // NOTE: `radius` è il lato della texture del cerchio, quindi il doppio del raggio che si vede.
      const raggio = usaBagliore ? this._reach(light) : light.radius / 2;
      if (!this._lightmapFrame(centro, raggio, cw)) continue;

      const perLightContainer = new Container();
      perLightContainer.position.copyFrom(cw.position);
      perLightContainer.scale.copyFrom(cw.scale);
      perLightContainer.pivot.copyFrom(cw.pivot);

      // Quanto la luce schiarisce il pavimento: il bagliore per chi ce l'ha (tutti tranne Mark e la candela posata), il
      // cerchio colorato per loro due. Qui dentro, così le ombre dei muri lo tagliano.
      const lightSprite = new Sprite(usaBagliore ? this._glowTexture! : this._lightTexture);
      lightSprite.anchor.set(0.5);
      lightSprite.position.copyFrom(centro);
      if (usaBagliore) {
        lightSprite.scale.set(light.lightMaskScale);
        lightSprite.tint = light.glowTint;
      } else {
        lightSprite.scale.set(light.radius / LIGHT_TEX_SIZE);
        // Sulla lightmap le luci si sommano al buio di fondo, quindi ognuna porta solo quanto lo supera: al centro
        // della luce si arriva al suo colore, nelle sue ombre resta il buio di fondo (non il nero).
        lightSprite.tint = this._lightOverAmbient(light.currentColor);
      }
      // Il bagliore va sempre pieno; l'opacità vale per il cerchio.
      lightSprite.alpha = usaBagliore ? 1 : light.opacity;
      perLightContainer.addChild(lightSprite);

      // Le ombre le ha calcolate la passata 2d (bianche, per la maschera): qui si disegnano nere.
      const ombre = this._shadowsForLight[i] ?? this._shadowsOf(light);
      this._shadowsForLight[i] = null;
      if (ombre) {
        const { gfx: shadowGfx, hulls: hullsForLight } = ombre;
        shadowGfx.tint = 0x000000;
        perLightContainer.addChild(shadowGfx);

        const hullFillGfx = new Graphics();
        for (const hull of hullsForLight) {
          if (!hull.enabled) continue;
          const b = hull.bounds;
          hullFillGfx.rect(b.x, b.y, b.width, b.height).fill(0x000000);
        }
        perLightContainer.addChild(hullFillGfx);
      }

      // Sfocata e sommata alla lightmap dal filtro, nel solo riquadro della luce.
      this._lightmapBlurContainer.addChild(perLightContainer);
      renderer.render({ container: this._lightmapBlurContainer, target: this._lightmap, clear: false });
      // WARNING: senza `context`, PixiJS lascia in memoria la geometria delle ombre (milioni di byte al secondo).
      perLightContainer.destroy({ children: true, context: true });
    }

    // ------------------------------------------------------------------
    // 7b. Additional glow mask on lightmap (RC1)
    //     Effects/glow at Position+(0,100), scale lightMaskScale, additive blend
    // ------------------------------------------------------------------
    if (this._glowTexture && this.lights.length > 0) {
      const glowContainer = this._lightmapGlowContainer;
      glowContainer.position.copyFrom(cw.position);
      glowContainer.scale.copyFrom(cw.scale);
      glowContainer.pivot.copyFrom(cw.pivot);

      for (let i = 0; i < this.lights.length; i++) {
        const light = this.lights[i]!;
        // Chi fa ombre ha già messo il suo bagliore, tagliato dai muri, nella passata delle ombre.
        if (!light.enabled || !this._usesGlow(light) || light.castsShadows) continue;
        if (
          debug.singleLightIndex !== undefined &&
          i !== debug.singleLightIndex
        )
          continue;
        const glow = new Sprite(this._glowTexture);
        glow.anchor.set(0.5);
        glow.x = light.position.x + light.deltaForGround.x;
        glow.y = light.position.y + light.deltaForGround.y;
        glow.scale.set(light.lightMaskScale);
        glow.tint = light.glowTint;
        glow.blendMode = "add";
        glowContainer.addChild(glow);
      }

      renderer.render({
        container: glowContainer,
        target: this._lightmap,
        clear: false,
      });
      destroyChildren(glowContainer);
    }

    // ------------------------------------------------------------------
    // DEBUG: readback diretto del _lightmap RT ai punti di test
    // ------------------------------------------------------------------
    if (debug.enabled) {
      type ExtractAPI = { extract?: { pixels?: (opts: {target: RenderTexture; frame?: {x:number;y:number;width:number;height:number}}) => Promise<{pixels:Uint8ClampedArray}> | {pixels:Uint8ClampedArray} } };
      const ext = (renderer as unknown as ExtractAPI).extract;
      if (ext?.pixels) {
        for (const [name, px, py] of [["below_960_690",960,690],["player_960_540",960,540],["left_795_540",795,540]] as [string,number,number][]) {
          Promise.resolve(ext.pixels({ target: this._lightmap, frame: {x:px,y:py,width:1,height:1} })).then(r => {
            console.log(`[lightmap-gpu] ${name} (${px},${py}): rgba=(${r.pixels[0]},${r.pixels[1]},${r.pixels[2]},${r.pixels[3]})`);
          }).catch(() => {});
        }
      }
    }

    // ------------------------------------------------------------------
    // DEBUG: showLightmap — mostra il lightmap grezzo senza multiply
    // ------------------------------------------------------------------
    if (debug.showLightmap) {
      const s = new Sprite(this._lightmap);
      renderer.render({ container: s, target: this._normalMappedGroundRT, clear: true });
      s.destroy();
      return;
    }

  }

  destroy(): void {
    this._wallHullPairs = [];

    // Destroy pre-allocated reusable objects (detach children before destroying containers
    // to avoid double-destroy of the sprites they contain)
    this._emptyContainer.destroy();
    this._camContainer.destroy();
    this._camSortableContainer.destroy();
    this._specGlowContainer.destroy();
    this._lightmapGlowContainer.destroy();
    this._waterCamContainer.destroy();

    this._groundLights.destroy();
    this._objectsLights.destroy();

    this._lightmapBlurContainer.filters = [];
    this._lightmapBlurContainer.destroy();

    this._specMaskedCompositeSprite.destroy();
    this._specLightmaskCopySprite.destroy();
    this._specMultiplySprite.destroy();

    this._groundRT.destroy();
    this._groundNormalRT.destroy();
    this._groundSpecularRT.destroy();
    this._specularLightmaskRT.destroy();
    this._specularMaskedRT.destroy();
    this._normalMappedGroundRT.destroy();
    this._objectsRT.destroy();
    this._objectsNormalRT.destroy();
    this._normalMappedObjectsRT.destroy();
    this._objectsSpecularRT.destroy();
    this._objectsGlowScene.destroy({ children: true });
    this._objectsGlowRT.destroy();
    this._lightmap.destroy();
    this._footRT.destroy();
    if (this._water) {
      const { maskRT, extraRT, mesh } = this._water;
      mesh.destroy();
      maskRT.destroy();
      extraRT.destroy();
    }
    this.waterContainer.destroy({ children: true });
    this._polish?.destroy();
    this._air?.destroy();
    this._mist?.destroy();
    this._heat?.destroy();
    this._destroyShadowsForLight();
    this._maskBlurContainer.filters = [];
    this._maskBlurContainer.removeChildren();
    this._maskBlurContainer.destroy();
    this._maskBlurSprite.destroy();
    this._maskContainer.destroy();
    this._maskScratchRT.destroy();
    for (const rt of this._shadowMaskRTs) rt.destroy();
    this._lightTexture.destroy();
    this._normalMappedGroundSprite.destroy();
    this._lightmapSprite.destroy();
    this._normalMappedObjectsSprite.destroy();
    this._blurFilter.destroy();
    this._lightmapBlurFilter.destroy();
    this.playerDeathContainer.destroy({ children: true });
    // La neve la crea e la distrugge gamebootstrap: qui si toglie solo il contenitore.
    this.worldIndicatorsContainer.destroy();
    this.objectGlows.clear();
    this.floorGlowContainer.destroy({ children: true });
    this.objectGlowMask.destroy({ children: true });
  }

  // -------------------------------------------------------------------------
  // Internal helpers
  // -------------------------------------------------------------------------

  /** Convert a world-space point to screen-space pixel coordinates. */
  private _worldToScreen(
    wx: number,
    wy: number,
    cw: Container,
  ): { sx: number; sy: number } {
    return {
      sx: (wx - cw.pivot.x) * cw.scale.x + cw.position.x,
      sy: (wy - cw.pivot.y) * cw.scale.y + cw.position.y,
    };
  }

  /**
   * Mette a ogni sprite di normal la sua specular; tutto il resto (sprite senza specular, o un figlio che non è uno
   * sprite) si disegna nero con la sua sagoma, così copre il riflesso di ciò che ha dietro invece di scrivere i colori
   * della normal come se fossero un materiale lucido. Ricorda cosa aveva ognuno.
   */
  private _swapToSpecular(container: Container): void {
    for (const child of container.children) {
      const texture = child instanceof Sprite ? child.texture : null;
      this._specSaved.push({ child, texture, tint: child.tint });
      const spec = texture ? this._objectSpeculars.get(texture) : undefined;
      if (spec) (child as Sprite).texture = spec;
      else child.tint = 0x000000;
    }
  }

  /** Come `_swapToSpecular`, con la luce propria di ognuno. */
  private _swapToGlow(container: Container): void {
    for (const child of container.children) {
      const texture = child instanceof Sprite ? child.texture : null;
      this._glowSaved.push({ child, texture, tint: child.tint });
      const glow = this.objectGlows.get(child);
      if (glow && texture) (child as Sprite).texture = glow.texture;
      child.tint = glow ? glow.tint : 0x000000;
    }
  }

  private _restoreFromSpecular(): void {
    this._restoreFromSwap(this._specSaved);
  }

  private _restoreFromSwap(saved: { child: Container; texture: Texture | null; tint: number }[]): void {
    for (const { child, texture, tint } of saved) {
      if (texture) (child as Sprite).texture = texture;
      child.tint = tint;
    }
    saved.length = 0;
  }

  /**
   * Mette a ogni sprite con un piede la sua sagoma, tinta della y di schermo del piede (R e G, vedi FOOT_SCALE) con B
   * che dice come arriva la luce (FOOT_KIND); tutto il resto si disegna nero, cioè senza piede. Ricorda cosa aveva ognuno.
   *
   * La y sta nel colore, che la RT moltiplica per l'alfa: uno sprite in dissolvenza (chi cade, la chiave raccolta) si
   * disegna pieno finché l'alfa arriva a metà, poi sparisce, come fa per lo shader che salta i pixel sotto metà.
   */
  private _swapToFoot(container: Container, cw: Container): void {
    for (const child of container.children) {
      const sprite = child instanceof Sprite ? child : null;
      this._footSaved.push({
        child,
        texture: sprite?.texture ?? null,
        tint: child.tint,
        alpha: child.alpha,
        visible: child.visible,
      });
      if (child.alpha < 0.5) child.visible = false;
      child.alpha = 1;
      const piede = piedeDi(child);
      const sagoma = sprite && piede !== undefined ? sagomaDi(sprite.texture) : null;
      if (sprite && sagoma && piede !== undefined) {
        const sy = (piede.y - cw.pivot.y) * cw.scale.y + cw.position.y;
        const v = Math.min(0xffff, Math.max(0, Math.round((sy + FOOT_OFFSET) * FOOT_SCALE)));
        sprite.texture = sagoma;
        // B dice come arriva la luce (FOOT_KIND in NormalMapMesh): pieno in altezza, a metà col piede, a un quarto la
        // cima, che le luci non illuminano.
        const kind = this._riflesso(child, this._footSaved[this._footSaved.length - 1]!.texture) && (piede.luce === "piede" || piede.luce === "altezza") ? FOOT_KIND[`${piede.luce}SenzaRiflesso`] : FOOT_KIND[piede.luce];
        sprite.tint = ((v >> 8) << 16) | ((v & 0xff) << 8) | kind;
      } else {
        child.tint = 0x000000;
      }
    }
  }

  /** Passata 6b: forma dell'acqua, chi si specchia diverso da com'è, poi lo shader che unisce tutto. */
  private _renderWater(app: Application, renderer: Application["renderer"], cw: Container, deltaMS: number): void {
    if (!this._water) {
      const mk = () => RenderTexture.create({ width: GAME_W / 2, height: GAME_H / 2, scaleMode: "nearest" });
      const maskRT = mk(), extraRT = mk();
      const mesh = new WaterMesh(maskRT, this._normalMappedObjectsRT, this._footRT, extraRT);
      app.stage.addChildAt(mesh, app.stage.getChildIndex(this._normalMappedObjectsSprite));
      this._water = { maskRT, extraRT, mesh, hasReflections: true };
    }
    const { maskRT, extraRT, mesh } = this._water;
    // Le passate costano 2 ms a frame in tutto (M6, WebGL): si fanno solo con dell'acqua a schermo.
    const { sx: left, sy: top } = this._worldToScreen(0, 0, cw);
    const isOnScreen = (x: number, y: number, w: number, h: number): boolean =>
      left + (x + w) * cw.scale.x > 0 && left + (x - w) * cw.scale.x < GAME_W && top + (y + h) * cw.scale.y > 0 && top + (y - h) * cw.scale.y < GAME_H;
    mesh.visible = this.waterContainer.children.some((p) => isOnScreen(p.x, p.y, p.width, p.height));
    this._waterSeconds += deltaMS / 1000;
    for (const r of this._ripples) r.age += deltaMS / 1000;
    for (let i = this._ripples.length - 1; i >= 0; i--) if (this._ripples[i]!.age >= RIPPLE_SECONDS) this._ripples.splice(i, 1);
    if (!mesh.visible) return;

    const cam = this._waterCamContainer;
    cam.position.set(cw.position.x / 2, cw.position.y / 2);
    cam.scale.set(cw.scale.x / 2, cw.scale.y / 2);
    cam.pivot.copyFrom(cw.pivot);
    // Al buio l'acqua è nera come il pavimento: un chiarore fisso la faceva vedere come una macchia sospesa nel vuoto.
    for (const pool of this.waterContainer.children) pool.tint = this._lightAt(pool.x, pool.y);
    snapChildren(this.waterContainer, this._snapSaved);
    cam.addChild(this.waterContainer);
    renderer.render({ container: cam, target: maskRT, clear: true, clearColor: [0, 0, 0, 0] });
    restoreSnappedChildren(this._snapSaved);
    cam.removeChild(this.waterContainer);

    for (const child of this._objectsContainer.children) {
      if (!(child instanceof Sprite) || !child.visible) continue;
      const texture = this._riflesso(child, child.texture);
      const piede = piedeDi(child);
      if (!texture || !piede) continue;
      const base = piede.y + (piede.luce === "altezza" ? WALL_BASE : 0);
      if (!isOnScreen(child.x, base, texture.width, 2 * texture.height)) continue;
      const s = new Sprite(texture);
      s.scale.set(1, -1);
      if (riflessoDi(child)) {
        s.anchor.set(0.5, 1);
        s.position.set(toGamePixel(child.x), toGamePixel(base));
      } else {
        const p = snappedSpritePosition(child);
        s.anchor.copyFrom(child.anchor);
        s.position.set(p.x, toGamePixel(2 * base - p.y));
      }
      s.tint = this._lightAt(child.x, base);
      cam.addChild(s);
    }
    const hasReflections = cam.children.length > 0;
    if (hasReflections || this._water.hasReflections) renderer.render({ container: cam, target: extraRT, clear: true, clearColor: [0, 0, 0, 0] });
    this._water.hasReflections = hasReflections;
    destroyChildren(cam);

    const k = cw.scale.x / 2;
    mesh.set(this._waterSeconds, WALL_BASE * cw.scale.y, cw.pivot.x * k - cw.position.x / 2, cw.pivot.y * k - cw.position.y / 2,
      this._ripples.map((r) => {
        const { sx, sy } = this._worldToScreen(r.x, r.y, cw);
        return { x: sx / 2, y: sy / 2, age: r.age, strength: r.strength };
      }));
  }

  private _moveAir(app: Application, cw: Container, deltaMS: number): void {
    this._air ??= app.stage.addChildAt(new AirMesh(), app.stage.getChildIndex(this.worldIndicatorsContainer));
    this._airSeconds += deltaMS / 1000;
    const flames: AirFlame[] = [];
    for (const light of this.lights) {
      if (!light.enabled || !light.isFlame) continue;
      const { sx, sy } = this._worldToScreen(light.position.x, light.position.y, cw);
      if (sx < -AIR_MARGIN || sy < -AIR_MARGIN || sx > GAME_W + AIR_MARGIN || sy > GAME_H + AIR_MARGIN) continue;
      // Una luce ferma è grande quanto il suo bagliore; la candela ne fa a meno e vale come la più forte.
      const size = this._usesGlow(light) ? Math.min(1, light.lightMaskScale / 2) : 1;
      flames.push({ x: sx / 2, y: sy / 2, reach: this._usesGlow(light) ? 20 + 70 * size : 120, strength: light.opacity * size, color: light.colorNormalVec3 });
    }
    if (flames.length > MAX_FLAMES) {
      const fromCenter = (f: AirFlame): number => (f.x - GAME_W / 4) ** 2 + (f.y - GAME_H / 4) ** 2;
      flames.sort((a, b) => fromCenter(a) - fromCenter(b));
    }
    const camera = cameraInGamePixels(cw);
    this._air.set(this._airSeconds, camera.x, camera.y, flames);
  }

  private _moveMist(app: Application, cw: Container, deltaMS: number, mark: Sprite): void {
    this._mist ??= app.stage.addChildAt(new MistMesh(this._footRT, this._lightmap), app.stage.getChildIndex(this._air ?? this.worldIndicatorsContainer));
    const { sx, sy } = this._worldToScreen(mark.x, mark.y + FEET_BELOW_CENTER, cw);
    const camera = cameraInGamePixels(cw);
    this._mist.update(deltaMS, camera.x, camera.y, { x: sx / 2, y: sy / 2 });
  }

  private _moveHeat(app: Application, cw: Container, deltaMS: number): void {
    // Subito sopra gli oggetti: le faville passano davanti.
    this._heat ??= app.stage.addChildAt(
      new HeatMesh(this._normalMappedObjectsRT, this._normalMappedGroundRT, this._lightmap),
      app.stage.getChildIndex(this._normalMappedObjectsSprite) + 1,
    );
    const fires: { x: number; y: number }[] = [];
    for (const source of this.heatSources) {
      const { sx, sy } = this._worldToScreen(source.x, source.y, cw);
      if (sx > -HEAT_MARGIN && sy > 0 && sx < GAME_W + HEAT_MARGIN && sy < GAME_H + HEAT_MARGIN) fires.push({ x: Math.round(sx / 2), y: Math.round(sy / 2) });
    }
    this._heat.update(deltaMS, cameraInGamePixels(cw).y, fires);
  }

  private _riflesso(child: Container, texture: Texture | null): Texture | undefined {
    return riflessoDi(child) ?? (texture ? this._objectReflections.get(texture) : undefined);
  }

  /**
   * Quanta luce arriva a un punto del pavimento, come tinta: chi si specchia diverso da com'è non sta nella scena illuminata
   * da cui l'acqua prende gli altri. NOTE: senza le ombre dei muri, che a questa distanza dalla luce non si notano.
   */
  private _lightAt(x: number, y: number): number {
    const sum = [0, 0, 0];
    for (const light of this.lights) {
      if (!light.enabled) continue;
      const d2 = ((light.position.x - x) ** 2 + (light.position.y + light.deltaForWall.y - y) ** 2) * LIGHT_CALIBRATION_ZOOM ** 2 + light.z ** 2;
      const k = Math.min(1, (light.distanceSquaredForWall * light.opacity * 0.22) / d2);
      const { r, g, b } = light.colorNormalVec3;
      [r, g, b].forEach((v, i) => (sum[i]! += v * k));
    }
    const [r, g, b] = sum.map((v) => Math.round(255 * Math.min(0.55, v)));
    return (r! << 16) | (g! << 8) | b!;
  }

  private _restoreFromFoot(): void {
    for (const { child, texture, tint, alpha, visible } of this._footSaved) {
      if (texture) (child as Sprite).texture = texture;
      child.tint = tint;
      child.alpha = alpha;
      child.visible = visible;
    }
    this._footSaved.length = 0;
  }

  /**
   * Dove sta la fiamma per i muri in altezza, in pixel della RT: il punto del pavimento sotto di lei (quello da cui
   * partono le sue ombre) e quanto è alta sullo schermo sopra di lui. Chi non ha il pavimento sotto la fiamma (una luce
   * ferma col bagliore più in su della fiamma, come le lanterne del portone) usa la sua z.
   */
  private _lightFloor(light: MarkLight, cw: Container, k: number): { x: number; y: number; height: number } {
    const p = light.getPenumbraPosition();
    const floor = this._worldToScreen(p.x, p.y, cw);
    const fiamma = this._worldToScreen(light.position.x, light.position.y, cw);
    const height = floor.sy - fiamma.sy;
    // Chi vola sopra i muri sta sopra la loro cima, o le cime gli darebbero le spalle.
    if (light.isAboveWalls) return { x: fiamma.sx, y: floor.sy, height: ALTEZZA_MURI * Math.abs(cw.scale.y) + light.z * k };
    return { x: fiamma.sx, y: floor.sy, height: height >= 1 ? height : light.z * k };
  }

  /** Le ombre di una luce (poligoni bianchi) e gli hull che le fanno, o null se la luce non ne fa. */
  private _shadowsOf(light: MarkLight): { gfx: Graphics; hulls: Hull[] } | null {
    if (!light.castsShadows || this.hulls.length === 0) return null;
    const p = light.getPenumbraPosition();
    const hulls = this._collectRelevantHulls(
      p.x,
      p.y,
      this._reach(light) * SHADOW_HULL_CULL_RADIUS_MULTIPLIER,
      MAX_SHADOW_HULLS_PER_LIGHT,
      light.floorY === null,
    );
    // I lati che due hull hanno in comune (una fila di muri) non fanno ombra: vedi Hull.computeShadowPolygons.
    // Due hull identici (lo stesso muro registrato due volte) contano una volta: altrimenti ogni loro lato sarebbe
    // «in comune» e il muro non farebbe più ombra.
    const sagomeViste = new Set<string>();
    const visti = new Set<string>();
    const latiInterni = new Set<string>();
    for (const hull of hulls) {
      if (!hull.enabled) continue;
      const { x, y, width, height } = hull.bounds;
      const chiaveHull = `${x},${y},${width},${height}`;
      if (sagomeViste.has(chiaveHull)) continue;
      sagomeViste.add(chiaveHull);
      const v = hull.vertices;
      for (let j = 0; j < v.length; j++) {
        const chiave = chiaveLato(v[j]!, v[(j + 1) % v.length]!);
        if (visti.has(chiave)) latiInterni.add(chiave);
        else visti.add(chiave);
      }
    }
    const gfx = new Graphics();
    for (const hull of hulls) {
      if (!hull.enabled) continue;
      for (const poly of hull.computeShadowPolygons(p.x, p.y, latiInterni)) gfx.poly(poly).fill(0xffffff);
    }
    return { gfx, hulls };
  }

  /**
   * Calcola le ombre di ogni luce e le disegna, sfocate, nella sua maschera a un quarto di risoluzione. Senza gli hull
   * pieni della lightmap: l'interno di un muro lo vede ogni luce che arriva al muro, ed è lì che stanno i piedi dei muri.
   */
  private _buildShadowMasks(
    renderer: Application["renderer"],
    cw: Container,
    k: number,
    debug: RenderDebugConfig,
  ): void {
    this._destroyShadowsForLight();
    const mc = this._maskContainer;
    mc.position.set(cw.position.x / SHADOW_MASK_DIVISOR, cw.position.y / SHADOW_MASK_DIVISOR);
    mc.scale.set(cw.scale.x / SHADOW_MASK_DIVISOR, cw.scale.y / SHADOW_MASK_DIVISOR);
    mc.pivot.copyFrom(cw.pivot);

    // Lo schermo in unità di mondo: una luce la cui portata non lo tocca non ha bisogno di maschera (la passata 7 le
    // ombre le calcola da sé, se le servono).
    const x0 = cw.pivot.x - cw.position.x / cw.scale.x;
    const y0 = cw.pivot.y - cw.position.y / cw.scale.y;
    const schermo = { x: x0, y: y0, width: GAME_W / cw.scale.x, height: GAME_H / cw.scale.y };

    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i]!;
      const p = light.getPenumbraPosition();
      const portata = this._reach(light) * SHADOW_HULL_CULL_RADIUS_MULTIPLIER;
      const conta =
        light.enabled &&
        (debug.singleLightIndex === undefined || i === debug.singleLightIndex) &&
        this._pointToRectDistanceSq(p.x, p.y, schermo) <= portata * portata;
      const ombre = conta ? this._shadowsOf(light) : null;
      this._shadowsForLight.push(ombre);
      if (!ombre || debug.disableLightOcclusion) continue;

      while (this._shadowMaskRTs.length <= i) {
        this._shadowMaskRTs.push(this._createMaskRT());
      }
      mc.addChild(ombre.gfx);
      renderer.render({ container: mc, target: this._maskScratchRT, clear: true, clearColor: [0, 0, 0, 0] });
      mc.removeChild(ombre.gfx);
      this._blurFilter.strength = Math.max(1, (light.sourceRadius * 0.15 * k) / SHADOW_MASK_DIVISOR);
      renderer.render({ container: this._maskBlurContainer, target: this._shadowMaskRTs[i]!, clear: true });
    }
  }

  /**
   * Una RT a un quarto, letta col filtro lineare: le RT nascono `nearest` (gamebootstrap lo imposta per la pixel art),
   * e la maschera ingrandita quattro volte mostrerebbe il bordo d'ombra a blocchi. Il buio non è pixel art.
   */
  private _createMaskRT(): RenderTexture {
    return RenderTexture.create({
      width: GAME_W / SHADOW_MASK_DIVISOR,
      height: GAME_H / SHADOW_MASK_DIVISOR,
      scaleMode: "linear",
    });
  }

  /** Le ombre che la passata 7 non ha disegnato (luce saltata, o un'uscita anticipata di debug): via prima di rifarle. */
  private _destroyShadowsForLight(): void {
    for (const o of this._shadowsForLight) if (o && !o.gfx.destroyed) o.gfx.destroy();
    this._shadowsForLight = [];
  }

  private _readRenderDebugConfig(): RenderDebugConfig {
    const source = (
      globalThis as unknown as {
        __MIDD_RENDER_DEBUG__: Partial<RenderDebugConfig> | undefined;
      }
    ).__MIDD_RENDER_DEBUG__;

    if (!source) return DEFAULT_RENDER_DEBUG;

    const logEveryNFrames =
      typeof source.logEveryNFrames === "number" && source.logEveryNFrames > 0
        ? Math.floor(source.logEveryNFrames)
        : DEFAULT_RENDER_DEBUG.logEveryNFrames;
    const singleLightIndex =
      typeof source.singleLightIndex === "number"
        ? Math.floor(source.singleLightIndex)
        : undefined;
    const forceAmbient =
      source.forceAmbient &&
      typeof source.forceAmbient.r === "number" &&
      typeof source.forceAmbient.g === "number" &&
      typeof source.forceAmbient.b === "number"
        ? source.forceAmbient
        : undefined;

    return {
      enabled: source.enabled ?? DEFAULT_RENDER_DEBUG.enabled,
      logEveryNFrames,
      singleLightIndex,
      forceAmbient,
      disableMultiply:
        source.disableMultiply ?? DEFAULT_RENDER_DEBUG.disableMultiply,
      sampleLuma: source.sampleLuma ?? DEFAULT_RENDER_DEBUG.sampleLuma,
      showGroundRT: source.showGroundRT ?? DEFAULT_RENDER_DEBUG.showGroundRT,
      hideLightmap: source.hideLightmap ?? DEFAULT_RENDER_DEBUG.hideLightmap,
      disableSpecular: source.disableSpecular ?? DEFAULT_RENDER_DEBUG.disableSpecular,
      showSpecLightmask: source.showSpecLightmask ?? DEFAULT_RENDER_DEBUG.showSpecLightmask,
      showSpecMasked: source.showSpecMasked ?? DEFAULT_RENDER_DEBUG.showSpecMasked,
      showLightmap: source.showLightmap ?? DEFAULT_RENDER_DEBUG.showLightmap,
      disableObjectSpecular: source.disableObjectSpecular ?? DEFAULT_RENDER_DEBUG.disableObjectSpecular,
      showObjectSpecular: source.showObjectSpecular ?? DEFAULT_RENDER_DEBUG.showObjectSpecular,
      disableLightOcclusion: source.disableLightOcclusion ?? DEFAULT_RENDER_DEBUG.disableLightOcclusion,
      disableWallHeight: source.disableWallHeight ?? DEFAULT_RENDER_DEBUG.disableWallHeight,
    };
  }

  /** Se la luce schiarisce il pavimento col bagliore (Effects/glow) invece che col cerchio colorato di Mark e della candela posata. */
  private _usesGlow(light: MarkLight): boolean {
    return this._glowTexture !== null && light.isGlowEnabled && light.drawInAdditionalLightMask;
  }

  /** Fin dove arriva la luce sul pavimento: il raggio del cerchio, o mezzo bagliore. */
  private _reach(light: MarkLight): number {
    if (!this._usesGlow(light)) return light.radius;
    return (this._glowTexture!.width / 2) * light.lightMaskScale;
  }

  /**
   * Mette in `_lightmapFilterArea` il riquadro della RT in cui la luce schiarisce il pavimento, sfocatura compresa.
   * False se non tocca lo schermo: la luce sulla lightmap non si vede.
   *
   * WARNING: col margine del filtro il lato è una potenza di 2, la misura delle texture che PixiJS riusa fra un filtro
   * e l'altro senza pulirle. Un riquadro più piccolo della sua texture sfocherebbe nel bordo i resti di un'altra luce.
   */
  private _lightmapFrame(centro: { x: number; y: number }, raggio: number, cw: Container): boolean {
    const { sx, sy } = this._worldToScreen(centro.x, centro.y, cw);
    const { strength, padding } = this._lightmapBlurFilter;
    // Le due passate di BlurFilter leggono in tutto fino a 2,7 volte la sua forza.
    const mezzo = raggio * cw.scale.x + 3 * strength + 1;
    const lato = 2 ** Math.ceil(Math.log2(2 * mezzo));
    const x = Math.round(sx) - lato / 2;
    const y = Math.round(sy) - lato / 2;
    const margine = Math.trunc(padding);
    this._lightmapFilterArea.x = x + margine;
    this._lightmapFilterArea.y = y + margine;
    this._lightmapFilterArea.width = this._lightmapFilterArea.height = lato - 2 * margine;
    return x < GAME_W && y < GAME_H && x + lato > 0 && y + lato > 0;
  }

  /** Il colore di una luce meno il buio di fondo, canale per canale, mai sotto zero. */
  private _lightOverAmbient(color: number): number {
    const l = colorChannels(color);
    const a = colorChannels(this.ambientColor);
    const c = (x: number, y: number) => Math.round(Math.max(0, x - y) * 255);
    return (c(l.r, a.r) << 16) | (c(l.g, a.g) << 8) | c(l.b, a.b);
  }

  private _collectRelevantHulls(
    x: number,
    y: number,
    radius: number,
    maxCount: number,
    saltaQuellaCheLaContiene: boolean,
  ): Hull[] {
    const radiusSq = radius * radius;
    const scored: Array<{ hull: Hull; distSq: number }> = [];

    for (const hull of this.hulls) {
      if (!hull.enabled) continue;
      const d2 = this._pointToRectDistanceSq(x, y, hull.bounds);
      // Una luce ferma che nasce dentro un muro (le lanterne dell'uscita, appese al portone) non ne prende l'ombra: da
      // dentro, ogni lato le darebbe le spalle e il muro oscurerebbe tutto attorno. Chi cammina no: i suoi piedi
      // possono entrare nella sagoma di un muro a sud, e quel muro deve continuare a fermarne la luce.
      if (saltaQuellaCheLaContiene && d2 === 0) continue;
      if (d2 <= radiusSq) scored.push({ hull, distSq: d2 });
    }

    scored.sort((a, b) => a.distSq - b.distSq);
    return scored.slice(0, maxCount).map((item) => item.hull);
  }

  private _pointToRectDistanceSq(
    x: number,
    y: number,
    rect: { x: number; y: number; width: number; height: number },
  ): number {
    const rx2 = rect.x + rect.width;
    const ry2 = rect.y + rect.height;
    const dx = x < rect.x ? rect.x - x : x > rx2 ? x - rx2 : 0;
    const dy = y < rect.y ? rect.y - y : y > ry2 ? y - ry2 : 0;
    return dx * dx + dy * dy;
  }

  /**
   * Pre-renders a white flat-top radial gradient circle into a Texture.
   * Bianco pieno fino a LIGHTMAP_FLAT_EDGE del raggio, poi cala fino a trasparente sul bordo.
   */
  private _createLightTexture(size: number): Texture {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2;
    // Inner circle radius where the gradient starts fading (flat-top region)
    const flatEdge = r * LIGHTMAP_FLAT_EDGE;
    const gradient = ctx.createRadialGradient(cx, cy, flatEdge, cx, cy, r);
    gradient.addColorStop(0, "rgba(255,255,255,1.0)");
    gradient.addColorStop(1, "rgba(255,255,255,0.0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    return Texture.from(canvas);
  }
}

/** Quanto la camera ha spostato il mondo, in pixel di gioco interi: ciò che sta nel mondo si muove di pixel interi con lui. */
function cameraInGamePixels(cw: Container): { x: number; y: number } {
  const k = cw.scale.x / 2;
  return { x: Math.round(cw.pivot.x * k - cw.position.x / 2), y: Math.round(cw.pivot.y * k - cw.position.y / 2) };
}

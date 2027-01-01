import {
  Application,
  Point,
  Rectangle,
  RendererType,
  Sprite,
  Texture,
  TextureSource,
  Ticker,
  type WebGPURenderer,
} from "pixi.js";
import { countNumbered, getAmbientazioneTextures, getTexture, loadAssets, objectReflections, objectSpeculars, tryGetTexture } from "../assets/AssetsLoader";
import { Enemy } from "../characters/Enemy";
import { Player } from "../characters/Player";
import { ChargeDirectionAI } from "../ai/ChargeDirectionAI";
import { createEnemiesFromGrid } from "../characters/enemies/EnemyFactory";
import { HandsBelow } from "../world/HandsBelow";
import { Veins } from "../world/Veins";
import { WallCandles } from "../world/WallCandles";
import { WalledChildren } from "../world/WalledChildren";
import { Puddles } from "../world/Puddles";
import { Goblin } from "../characters/enemies/Goblin";
import { GhostEnemy } from "../characters/enemies/GhostEnemy";
import { Skeleton } from "../characters/enemies/Skeleton";
import { Taurus } from "../characters/enemies/Taurus";
import { Zombie } from "../characters/enemies/Zombie";
import { CELL_SIZE, GameCell } from "../grid/GameCell";
import { GameGrid } from "../grid/GameGrid";
import { WallBreakable } from "../grid/WallBreakable";
import { SnowFootprints } from "../grid/SnowFootprints";
import { CAMPAIGN_FOLDER } from "../assets/LevelLoader";
import { loadAndParseLevel } from "../grid/GridLoader";
import { createLevelConfig } from "../grid/LevelConfig";
import { createLevelCustomization } from "../grid/LevelCustomization";
import { ObjectTypes } from "../grid/enums";
import Controller from "../interaction/Controller";
import { ShadowSystem } from "../lighting/ShadowSystem";
import { BrazierLit } from "../objects/BrazierLit";
import { CandlePack } from "../objects/CandlePack";
import { CandlesManager } from "../objects/CandlesManager";
import { Exit } from "../objects/Exit";
import { HiddenMemory } from "../objects/HiddenMemory";
import { Key } from "../objects/Key";
import { PassableObject } from "../objects/PassableObject";
import { TimedBreakableTrap } from "../objects/TimedBreakableTrap";
import { VariantSalt, variantIndex } from "../grid/variantHash";
import { UnpassableObject } from "../objects/UnpassableObject";
import { WallFurniture } from "../objects/WallFurniture";
import { SnowingManager } from "../particleEmitters/SnowingManager";
import { BrazierSparksParticleSystem } from "../particleEmitters/BrazierSparksParticleSystem";
import { TorchFireParticleSystem } from "../particleEmitters/TorchFireParticleSystem";
import { WallDustParticleSystem, WallSparksParticleSystem } from "../particleEmitters/WallDustParticleSystem";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
import Numbers from "../services/Numbers";
import { foundMemories, markFinished, markMemoryFound, markOpened, memoryKey, saveLastWin } from "../services/progress";
import type { SoundName } from "../services/sounds";
import { SoundManagerInstance } from "../services/SoundInstance";
import { LevelMusic } from "../world/LevelMusic";
import { continueInEnding, endingPieces } from "../world/endingMusic";
import { LEVELS } from "../generatedLevelManifest";
import { GardenAir } from "../world/GardenAir";
import { clearing, WildGarden } from "../world/WildGarden";
import { WorldSounds } from "../world/WorldSounds";
import { GameHud, type LevelTitle } from "../ui/GameHud";
import { ruleImageUrl } from "../ui/GamePages";
import { RULE_CARDS } from "../ui/ruleCards";
import { GameTexts } from "../ui/GameTexts";
import { renderProblemPage } from "../ui/problemPage";
import Camera from "../world/Camera";
import { GAME_PIXELS_H, GAME_PIXELS_W, RENDER_H, RENDER_W, snappedSpritePosition } from "../world/pixelGrid";

// Task 1 triage: warn early when runtime lighting prerequisites are missing.

const GAME_W = RENDER_W;
const GAME_H = RENDER_H;

let app: Application | null = null;
let gameContainer: HTMLDivElement | null = null;
let resizeObserver: ResizeObserver | null = null;
let dprQuery: MediaQueryList | null = null;
let camera: Camera | null = null;
let grid: GameGrid | null = null;
let shadowSystem: ShadowSystem | null = null;
let controller: Controller | null = null;
let player: Player | null = null;
let candlesManager: CandlesManager | null = null;
let candlePacks: CandlePack[] = [];
let key: Key | null = null;
let exit: Exit | null = null;
let traps: TimedBreakableTrap[] = [];
let environmentObjects: (PassableObject | UnpassableObject | WallFurniture)[] = [];
let braziers: BrazierLit[] = [];
let enemies: Enemy[] = [];
let hud: GameHud | null = null;
/** Il riquadro dell'interfaccia, grande come la canvas (resize). */
let gameUi: HTMLDivElement | null = null;
/** Una pagina (pausa o diario) copre il gioco: il mondo è fermo. */
let paused = false;
let memories = new Map<GameCell, HiddenMemory>();
let elapsedMs = 0;
let gameEnded = false;
let playerDyingDetected = false;
let deathOverlaySprite: Sprite | null = null;
/** Mark sta morendo, ma il mostro che l'ha colpito non ha finito il colpo: il buio parte dopo. */
let deathFadePending = false;
/** Quando Mark è stato preso (elapsedMs), per il limite ai colpi. */
let deathStartedMs = 0;
/** I colpi più lunghi sono del Ghost (2 × 1,2 s): oltre questo la morte di Mark parte comunque. */
const MAX_STRIKES_MS = 5000;
/**
 * Morto Mark, per quanto il mondo si muove ancora, in tempo di gioco; null finché è vivo. La vittoria non ne ha bisogno:
 * finisce quando Mark è svanito nel portone.
 */
let gameOverMs: number | null = null;
/** Morto Mark, il mondo continua per questo tempo; poi, dietro al nero, si ferma e tace finché non si riprova. */
const DEAD_HOLD_MS = 3000;
let lockedExitNotified = false;
/** Il cancello d'ingresso si è già richiuso alle spalle di Mark. */
let ingressoChiuso = false;
/**
 * Presa la chiave, la telecamera va all'uscita, mostra le lanterne che si accendono e torna su Mark. Intanto il
 * mondo è fermo (anche il tempo della partita): girano solo telecamera e luci. `t` sono i ms dall'inizio, `da`
 * la posizione della telecamera da cui è partita.
 */
let mostraUscita: { t: number; daX: number; daY: number } | null = null;
const MOSTRA_ANDATA_MS = 1200;
const MOSTRA_SOSTA_MS = 1800;
const MOSTRA_RITORNO_MS = 1000;
let currentLevelId = 1;
let currentFolder = "";
let visibilityHandler: (() => void) | null = null;
let blurHandler: (() => void) | null = null;
let loadingKeyHandler: ((e: KeyboardEvent) => void) | null = null;
let torchFireParticles: TorchFireParticleSystem | null = null;
/** Le faville dei bracieri a fiamma nuda: nella forgia e nel Ventre, le altre ambientazioni hanno candele o vetri. */
let brazierSparks: BrazierSparksParticleSystem | null = null;
let puddles: Puddles | null = null;
let wallCandles: WallCandles | null = null;
let veins: Veins | null = null;
let walledChildren: WalledChildren | null = null;
let handsBelow: HandsBelow | null = null;
/** Ogni quanto, in media, un braciere fa una favilla. */
const BRAZIER_SPARK_MS = 220;
/** Polvere e scintille dei muri fragili: solo nei livelli che ne hanno. */
let collapseParticles: (WallDustParticleSystem | WallSparksParticleSystem)[] = [];
let snowingManager: SnowingManager | null = null;
let snowFootprints: SnowFootprints | null = null;
let wildGarden: WildGarden | null = null;
/** La cella in cui Mark poserà la candela; null dove non la posa, o l'ha già posata. */
let candleClearing: GameCell | null = null;
let worldSounds: WorldSounds | null = null;
let levelMusic: LevelMusic | null = null;
let gardenAir: GardenAir | null = null;
/** Le ambientazioni che si chiudono col cancello di ferro: il giardino e il cortile. Il giardino ne ha uno anche all'uscita. */
const GARDEN_ID = 1;
const COURTYARD_ID = 2;
/** La forgia: ingresso e uscita sono saracinesche di ferro. */
const FORGE_ID = 5;
/** Le celle del silenzio, dove il Ghost si impara: solo lì Mark dice a parole che l'ha sentito. */
const SILENT_CELLS_ID = 6;
const WAX_STORE_ID = 7;
const BELLY_ID = 8;
let ghostHeard = false;
/** I luoghi della discesa, per ambientazione, come li dice il titolo del livello. */
const PLACES: Record<number, string> = {
  1: "Il giardino",
  2: "Il cortile",
  3: "L'atrio",
  4: "La galleria degli antenati",
  5: "La forgia",
  6: "Le celle del silenzio",
  7: "Il deposito della cera",
  8: "Il Ventre del Padre",
  9: "Il giardino",
};

function levelTitle(ambientazioneId: number, name: string): LevelTitle {
  const place = PLACES[ambientazioneId] ?? "";
  return { name, place: name.startsWith(place) ? "" : place };
}

/** Perché la pagina non compaia vuota. Se manca restano le parole: non vale fermare la partita. */
function preloadImage(url: string): Promise<void> {
  const image = new Image();
  image.src = url;
  return image.decode().catch((e: unknown) => console.warn(`Immagine non caricata: ${url}`, e));
}

/** Cosa ha ucciso Mark. Chi colpisce è sempre uno solo, e chi cade nella lastra non lo prende nessuno. */
function deathReason(): string {
  const killer = enemies.find((e) => e.hasCaughtPlayer);
  if (killer instanceof Zombie) return GameTexts.diedOf.zombie;
  if (killer instanceof Skeleton) return GameTexts.diedOf.skeleton;
  if (killer instanceof Taurus) return GameTexts.diedOf.taurus;
  if (killer instanceof Goblin) return GameTexts.diedOf.goblin;
  if (killer instanceof GhostEnemy) return GameTexts.diedOf.ghost;
  return traps.some((t) => t.openedBy === player) ? GameTexts.diedOf.trap : GameTexts.diedOf.hole;
}

function registerEnemyOnFloorTraps(enemy: Enemy): void {
  if (!enemy.canTriggerFloorTraps) return;
  for (const trap of traps) {
    trap.addAffectedCharacter(enemy);
  }
}

function stopLoadingKeys(): void {
  if (loadingKeyHandler) document.removeEventListener("keydown", loadingKeyHandler);
  loadingKeyHandler = null;
}

function isLastLevel(): boolean {
  return currentFolder === CAMPAIGN_FOLDER && LEVELS[LEVELS.length - 1]?.id === currentLevelId;
}

function navigateToGameOver(): void {
  // L'ultimo livello non sfuma: la sua musica accompagna la pagina finale.
  if (isLastLevel() && levelMusic) {
    continueInEnding(levelMusic);
    levelMusic = null;
  }
  window.location.hash = "#/gameover";
}

/**
 * Misure della canvas per un contenitore di containerW×containerH px CSS. Tutto si decide in pixel del
 * dispositivo. Il gioco riempie il contenitore (con bordi neri solo sul lato in più): fit è quanti pixel del
 * dispositivo ci stanno per pixel di gioco. Se fit è intero il backing store è 960·fit×540·fit e il browser non
 * ricampiona niente. Se non lo è, il gioco si disegna all'intero superiore n e il browser lo riduce sfumando
 * (`image-rendering: auto`): in una finestra su un 1080p (fit circa 1,85) i bordi dei pixel si ammorbidiscono
 * appena, mentre l'intero inferiore mostrerebbe il gioco a 960×540, minuscolo. Scelto da Francesco guardandolo
 * in partita; a 640×360 lo stesso riempimento era stato scartato perché sfumava oltre un terzo dei bordi.
 */
function resolveCanvasScale(containerW: number, containerH: number, dpr: number) {
  const deviceW = containerW * dpr;
  const deviceH = containerH * dpr;
  const fit = Math.min(deviceW / GAME_PIXELS_W, deviceH / GAME_PIXELS_H);
  const exact = Number.isInteger(fit);
  // Sotto un pixel del dispositivo per pixel di gioco si disegna a ×1 e si riduce al riquadro.
  const n = Math.max(1, Math.ceil(fit));
  const shownW = exact ? GAME_PIXELS_W * fit : Math.floor(GAME_PIXELS_W * fit);
  const shownH = Math.round((shownW * GAME_PIXELS_H) / GAME_PIXELS_W);
  return {
    n,
    smooth: !exact,
    // Pixel del dispositivo occupati dalla canvas e suo angolo, interi.
    shownW,
    shownH,
    left: Math.floor((deviceW - shownW) / 2),
    top: Math.floor((deviceH - shownH) / 2),
  };
}

export async function initGame(
  container: HTMLElement,
  folder: string,
  levelIdParam: string,
  /** Si riprova lo stesso livello: il titolo si è appena letto. */
  isRetry = false,
) {
  if (app) {
    destroyGame();
  }

  currentFolder = folder;
  currentLevelId = parseInt(levelIdParam, 10) || 1;
  elapsedMs = 0;
  gameEnded = false;
  paused = false;
  memories = new Map();
  gameOverMs = null;
  playerDyingDetected = false;
  deathOverlaySprite = null;
  deathFadePending = false;
  deathStartedMs = 0;
  lockedExitNotified = false;
  ingressoChiuso = false;
  ghostHeard = false;
  mostraUscita = null;
  environmentObjects = [];
  snowingManager = null;
  snowFootprints = null;
  wildGarden = null;
  candleClearing = null;
  worldSounds = null;
  levelMusic = null;
  gardenAir = null;

  if (blockIfNoKeyboard(container)) return;

  container.innerHTML = `
    <div id="game-wrapper">
        <div id="game-container"><p class="partita-caricamento">${GameTexts.loadingLevel}</p><div id="game-ui"></div></div>
    </div>
    `;

  gameContainer = container.querySelector<HTMLDivElement>("#game-container");
  if (!gameContainer) {
    console.error("Game container non trovato");
    return;
  }

  gameUi = gameContainer.querySelector<HTMLDivElement>("#game-ui");

  const questaApp = new Application();
  app = questaApp;
  let isEngineReady = false;

  // Esc lo legge `GamePages`, che nasce a livello pronto: con la rete lenta non si potrebbe tornare indietro.
  loadingKeyHandler = (e) => {
    if (e.key === "Escape") window.location.hash = "#/";
  };
  document.addEventListener("keydown", loadingKeyHandler);

  try {
    TextureSource.defaultOptions.scaleMode = "nearest";
    await questaApp.init({
      preference: "webgpu",
      background: "#0a0a0a",
      width: GAME_W,
      height: GAME_H,
      antialias: false,
      autoDensity: true,
      resolution: 1,
    });
    isEngineReady = true;

    questaApp.canvas.classList.add("game-canvas");

    // Uscendo (o rientrando) mentre PixiJS si avviava, app è già un'altra o null, e il contenitore non c'è più.
    if (app !== questaApp || !gameContainer) {
      // Ha ancora il renderer solo se destroyGame è passata prima che finisse di avviarsi.
      if (questaApp.renderer) questaApp.destroy(true, { children: true });
      return;
    }

    // Le luci sono shader scritti solo per WebGPU: senza, PixiJS ripiega da sé su un altro renderer e il livello resta nero.
    if (questaApp.renderer.type !== RendererType.WEBGPU) {
      destroyGame();
      renderProblemPage(container, { title: GameTexts.noGraphicsTitle, text: GameTexts.noGraphics });
      return;
    }

    // Il driver si riavvia, il computer si risveglia: PixiJS riparte da sé con una scheda nuova, ma il browser ha perso anche i
    // disegni che il gioco si prepara su canvas, e senza la luce di Mark, le vene e le icone non si può giocare.
    void (questaApp.renderer as WebGPURenderer).gpu.device.lost.then(() => {
      if (app !== questaApp) return;
      destroyGame();
      renderProblemPage(container, {
        title: GameTexts.graphicsLostTitle,
        text: GameTexts.graphicsLost,
        onRetry: () => window.location.reload(),
      });
    });

    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(gameContainer);
    watchDevicePixelRatio();
    resize();

    gameContainer.prepend(app.canvas);

    // Dietro la scritta di caricamento: al primo suono fermerebbe il gioco.
    SoundManagerInstance.warmUp();
    const rule = !isRetry && currentFolder === CAMPAIGN_FOLDER ? RULE_CARDS[currentLevelId] : undefined;
    const [assets, bundle] = await Promise.all([
      loadAssets(),
      loadAndParseLevel(currentFolder, currentLevelId),
      rule ? preloadImage(ruleImageUrl(rule)) : undefined,
    ]);
    // Uscendo (o rientrando) durante il download, app è già un'altra: questa partita non deve più costruirsi.
    if (app !== questaApp) return;
    stopLoadingKeys();
    gameContainer.querySelector(".partita-caricamento")?.remove();

    const levelConfig = createLevelConfig(
      bundle.ambientazioneId,
      assets.spriteSheets,
    );
    const levelCustomization = createLevelCustomization(bundle.ambientazioneId);

    camera = new Camera(app);
    grid = new GameGrid(bundle, levelConfig, levelCustomization);

    const glowTexture = (() => {
      try {
        return getTexture(assets.spriteSheets, "Effects/glow");
      } catch {
        return null;
      }
    })();
    if (!glowTexture) {
      console.warn(
        "[gamebootstrap] Effects/glow texture missing: glow-based lighting passes will be skipped.",
      );
    }

    shadowSystem = new ShadowSystem(
      app,
      camera,
      grid.groundContainer,
      grid.groundNormalContainer,
      grid.groundSpecularContainer,
      grid.objectsContainer,
      grid.objectsNormalContainer,
      glowTexture,
      objectSpeculars(assets.spriteSheets),
      objectReflections(assets.spriteSheets),
    );
    shadowSystem.ambientColor = levelCustomization.penumbraAmbientColor;
    shadowSystem.ambientAlpha = levelCustomization.penumbraAmbientAlpha;
    shadowSystem.normalMapAmbienceColor =
      levelCustomization.normalMapAmbienceColor;
    shadowSystem.glowScale = levelCustomization.glowScale;
    shadowSystem.addHullsFromWalls(grid.allWalls);
    shadowSystem.addHullsFromPillars(grid.allPillars);
    shadowSystem.isDaylight = levelCustomization.isDaylight;
    shadowSystem.floorPolish = levelCustomization.floorPolish;

    // Create player and controller
    controller = new Controller();
    player = new Player(
      grid,
      assets.spriteSheets,
      grid.objectsContainer,
      grid.objectsNormalContainer,
      // Di giorno la sua fiamma non fa ombra.
      levelCustomization.isDaylight ? null : shadowSystem.shadowContainer,
    );
    if (levelCustomization.isDaylight && player.surroundingLight) player.surroundingLight.enabled = false;

    if (player.surroundingLight) {
      shadowSystem.addLight(player.surroundingLight);
    }

    if (levelConfig.ambientazioneId === SILENT_CELLS_ID) shadowSystem.mistAround = player.mainSprite;

    // CandlesManager: start with 0 — candles come from CandlePacks placed in the level
    candlesManager = new CandlesManager(
      assets.spriteSheets,
      grid.objectsContainer,
      grid.objectsNormalContainer,
      shadowSystem,
      0,
    );
    player.setCandlesManager(candlesManager);
    player.onNoCandles = () => {
      // Quelle posate che nessuno ha ancora scelto si possono riprendere: non è finita.
      hud?.noCandles(!candlePacks.some((p) => !p.isCollected) && !candlesManager?.candles.some((c) => c.canBeTakenBack));
      SoundManagerInstance.play("candleEmpty");
    };

    // Torch fire particle effect
    torchFireParticles = new TorchFireParticleSystem(camera);

    if (levelConfig.ambientazioneId === FORGE_ID || levelConfig.ambientazioneId === BELLY_ID) {
      brazierSparks = new BrazierSparksParticleSystem(camera, shadowSystem.worldIndicatorsContainer);
    }

    const fragileWalls = grid.allWalls.filter((w) => w instanceof WallBreakable);
    if (fragileWalls.length > 0) {
      const particles = [new WallDustParticleSystem(camera), new WallSparksParticleSystem(camera)];
      collapseParticles = particles;
      for (const wall of fragileWalls) {
        shadowSystem.addLight(wall.emberLight);
        wall.onCollapse = (x, y) => {
          for (const p of particles) p.addParticles(new Point(x, y));
        };
      }
    }

    if (levelCustomization.isSnowing) {
      snowingManager = new SnowingManager(
        assets.spriteSheets,
        camera,
        shadowSystem.worldIndicatorsContainer,
        shadowSystem.lights,
        {
          normalMap: levelCustomization.normalMapAmbienceColor,
          lightmap: levelCustomization.penumbraAmbientColor,
        },
      );
      snowFootprints = new SnowFootprints(assets.spriteSheets, grid);
    }
    if (levelCustomization.isDaylight) {
      wildGarden = new WildGarden(assets.spriteSheets, grid, camera, shadowSystem.worldIndicatorsContainer);
      candleClearing = clearing(grid);
    }

    // CandlePacks from grid placements
    candlePacks = grid.candlePlacements.map(
      (p) =>
        new CandlePack(
          assets.spriteSheets,
          p.col * CELL_SIZE + CELL_SIZE / 2,
          p.row * CELL_SIZE + CELL_SIZE / 2,
          p.count,
          grid!.objectsContainer,
          grid!.objectsNormalContainer,
        ),
    );

    // Braziers
    braziers = grid.brazierPlacements.map((p) => {
      const b = new BrazierLit(
        assets.spriteSheets,
        levelConfig.ambientazioneId,
        p.col * CELL_SIZE + CELL_SIZE / 2,
        p.row * CELL_SIZE + CELL_SIZE / 2,
        grid!.objectsContainer,
        grid!.objectsNormalContainer,
        shadowSystem!.shadowContainer,
      );
      shadowSystem!.addLight(b.surroundingLight);
      return b;
    });
    if (levelConfig.ambientazioneId === FORGE_ID) shadowSystem.heatSources = braziers.map(({ surroundingLight: { position } }) => ({ x: position.x, y: position.y }));

    const found = foundMemories(currentFolder);
    const knownMemories: string[] = [];
    for (const p of grid.memoryPlacements) {
      const cell = grid.getCell(p.col, p.row);
      if (!cell) continue;
      const text = grid.cellTriggerTexts.get(cell);
      if (found.has(memoryKey(currentLevelId, p.row, p.col))) {
        // Raccolto in una partita di prima: è nel diario, non a terra, e la sua cella non dice più niente.
        if (text) knownMemories.push(text);
        grid.cellTriggerTexts.delete(cell);
        continue;
      }
      const memory = new HiddenMemory(assets.spriteSheets, cell, grid.objectsContainer, grid.objectsNormalContainer);
      shadowSystem.addLight(memory.surroundingLight);
      memories.set(cell, memory);
    }

    environmentObjects = grid.environmentObjectPlacements.flatMap(
      (placement): (PassableObject | UnpassableObject | WallFurniture)[] => {
        const cell = grid!.getCell(placement.col, placement.row);
        if (!cell) return [];
        // L'oggetto e la sua normal, tutti e due dall'ambientazione o tutti e due comuni.
        const oggettoDellAmbientazione = (nome: string): [Texture, Texture] => {
          const [t, n] = getAmbientazioneTextures(assets.spriteSheets, levelConfig.ambientazioneId, [nome, `${nome}_normal`]);
          return [t!, n!];
        };

        switch (placement.objectType) {
          case ObjectTypes.OggettoNonPassabile1:
            return [
              new UnpassableObject(
                ...oggettoDellAmbientazione("Objects/object_unpassable_1"),
                cell,
                grid!.objectsContainer,
                grid!.objectsNormalContainer,
              ),
            ];
          case ObjectTypes.OggettoNonPassabile2:
            return [
              new UnpassableObject(
                ...oggettoDellAmbientazione("Objects/object_unpassable_2"),
                cell,
                grid!.objectsContainer,
                grid!.objectsNormalContainer,
              ),
            ];
          case ObjectTypes.OggettoPassabile1: {
            const varianti = countNumbered(assets.spriteSheets, levelConfig.ambientazioneId, "Objects/object_passable");
            const scelta = variantIndex(varianti, placement.col, placement.row, VariantSalt.PassableObject) + 1;
            return [
              new PassableObject(
                ...oggettoDellAmbientazione(`Objects/object_passable_${scelta}`),
                cell,
                grid!.objectsContainer,
                grid!.objectsNormalContainer,
              ),
            ];
          }
          case ObjectTypes.ArredoAMuro1:
          case ObjectTypes.ArredoAMuro2: {
            // Gli arredi esistono solo nelle ambientazioni che li disegnano: altrove (un livello scritto a mano o
            // salvato col validatore in disaccordo) non nascono, invece di fermare il caricamento del livello.
            const nome = `Grounds/ambientazione${levelConfig.ambientazioneId}/Objects/arredo_a_muro_${placement.objectType === ObjectTypes.ArredoAMuro1 ? 1 : 2}`;
            const t = tryGetTexture(assets.spriteSheets, nome);
            const n = tryGetTexture(assets.spriteSheets, `${nome}_normal`);
            if (!t || !n) {
              console.warn(`Arredo a muro in ${placement.col},${placement.row}: l'ambientazione ${levelConfig.ambientazioneId} non lo disegna.`);
              return [];
            }
            return [new WallFurniture(t, n, cell, grid!.objectsContainer, grid!.objectsNormalContainer)];
          }
          default:
            return [];
        }
      },
    );

    // Chiave: un livello di prova dall'editor può non averla, e allora non nasce (prima nasceva nella cella 0,0).
    if (grid.hasKey) {
      key = new Key(
        assets.spriteSheets,
        grid.keyCol * CELL_SIZE + CELL_SIZE / 2,
        grid.keyRow * CELL_SIZE + CELL_SIZE / 2,
        grid.objectsContainer,
        grid.objectsNormalContainer,
      );
      shadowSystem.addLight(key.surroundingLight);
    }

    // Exit
    exit = new Exit(
      grid.exitCol * CELL_SIZE + CELL_SIZE / 2,
      grid.exitRow * CELL_SIZE + CELL_SIZE / 2,
      grid.exitDoor,
      grid,
      levelConfig.uscitaLanterne,
      grid.objectsContainer,
      grid.objectsNormalContainer,
      levelConfig.ambientazioneId,
    );
    // Col sole le lanterne si vedono accese, ma non illuminano: sommate alla luce del giorno bruciavano i colori del cancello.
    if (!levelCustomization.isDaylight) {
      shadowSystem.addLight(exit.surroundingLight);
      for (const l of exit.flameLights) shadowSystem.addLight(l);
    }

    // Il cancello d'ingresso è aperto finché Mark non ne esce: poi si richiude alle spalle (vedi il game loop).
    grid.entranceDoor?.setOpen();

    // Traps
    traps = grid.trapPlacements.map((t) => {
      const cx = t.col * CELL_SIZE;
      const cy = t.row * CELL_SIZE;
      return new TimedBreakableTrap(
        assets.spriteSheets,
        cx,
        cy,
        CELL_SIZE,
        grid!.groundContainer,
        grid!.groundNormalContainer,
        grid!.groundSpecularContainer,
        player ? [player] : [],
      );
    });
    for (const t of traps) shadowSystem.addLight(t.surroundingLight);

    // Blood decal texture
    grid.setBloodDecalTextures(
      [1, 2, 3].map((n) => getTexture(assets.spriteSheets, `Effects/blood_decal_${n}`)),
    );

    // Create enemies from grid placements
    const onShake = (intensity: number) => camera?.startShake(intensity);
    enemies = createEnemiesFromGrid(
      grid,
      assets.spriteSheets,
      grid.objectsContainer,
      grid.objectsNormalContainer,
      player,
      candlesManager,
      shadowSystem,
      onShake,
    );
    for (const enemy of enemies) {
      enemy.onDeath = (x, y) => grid!.applyBloodDecal(x, y);
      registerEnemyOnFloorTraps(enemy);
    }
    puddles = new Puddles(grid, assets.spriteSheets, levelConfig.ambientazioneId, shadowSystem, objectReflections(assets.spriteSheets));
    if (levelConfig.ambientazioneId === WAX_STORE_ID) wallCandles = new WallCandles(grid, assets.spriteSheets, shadowSystem);
    if (levelConfig.ambientazioneId === BELLY_ID) {
      veins = new Veins(grid, assets.spriteSheets, shadowSystem);
      walledChildren = new WalledChildren(grid, assets.spriteSheets, shadowSystem);
      handsBelow = new HandsBelow(grid, assets.spriteSheets, shadowSystem);
    }
    worldSounds = new WorldSounds(
      player,
      enemies,
      levelCustomization.isDaylight ? "grass" : levelCustomization.isSnowing ? "snow" : bundle.ambientazioneId === BELLY_ID ? "flesh" : "castle",
      () => puddles !== null && player !== null && puddles.isWading(player),
    );
    const { isOutdoors, isDaylight } = levelCustomization;
    const isGhostHome = bundle.ambientazioneId === SILENT_CELLS_ID;
    if (isOutdoors) {
      // Il cortile viene dopo il giardino: riprende la musica da metà, invece di ricominciarla.
      levelMusic = new LevelMusic(isLastLevel() ? "ending" : bundle.ambientazioneId === COURTYARD_ID ? "halfway" : "beginning");
    }
    if (isDaylight) gardenAir = new GardenAir();
    // Di ferro, non battenti di legno: i cancelli all'aperto e le saracinesche della forgia.
    const isForge = bundle.ambientazioneId === FORGE_ID;
    const isBelly = bundle.ambientazioneId === BELLY_ID;
    const [creakSound, slamSound]: [SoundName, SoundName] = isOutdoors || isForge ? ["gateCreak", "gateSlam"]
      : isBelly ? ["ribsCreak", "ribsSlam"] : ["doorCreak", "doorSlam"];
    if (isBelly && grid.exitDoor) grid.exitDoor.openSound = "leadOpen";
    if ((bundle.ambientazioneId === GARDEN_ID || isDaylight || isForge) && grid.exitDoor) grid.exitDoor.openSound = "gateOpen";
    if (shadowSystem.lights.length === 0) {
      console.warn(
        "[gamebootstrap] no lights registered after initialization; frame will appear black.",
      );
    }

    // HUD
    if (gameUi) {
      hud = new GameHud(gameUi, {
        candleIcon: getTexture(assets.spriteSheets, "Objects/Candle/candle_1"),
        keyIcon: getTexture(assets.spriteSheets, "Objects/key"),
        hasCandles: grid.candlePlacements.length > 0,
        hasKey: grid.hasKey,
        isDaylight,
        levelName: bundle.levelName,
        memoryCount: grid.memoryPlacements.length,
        onPauseChange: (value) => {
          paused = value;
          if (value) SoundManagerInstance.pauseAll();
          else SoundManagerInstance.resumeAll();
          // Lo Spazio che ha premuto «Riprendi» non posa una candela.
          controller?.discardOneShots();
        },
        onRestart: () => void initGame(container, folder, levelIdParam, true),
        onExit: () => { window.location.hash = "#/"; },
      });
      for (const text of knownMemories) hud.addKnownMemory(text);
      if (!isRetry && bundle.levelName) hud.showTitle(levelTitle(bundle.ambientazioneId, bundle.levelName));
      if (rule) hud.showRule(rule);
    }

    markOpened(currentFolder, currentLevelId);

    // Center camera on player start
    const zoom = camera.getZoom();
    const startX = grid.playerStartCol * CELL_SIZE + CELL_SIZE / 2;
    const startY = grid.playerStartRow * CELL_SIZE + CELL_SIZE / 2;
    camera.x = startX - GAME_W / 2 / zoom;
    camera.y = startY + GAME_H / 2 / zoom;

    app.ticker.add((ticker) => {
      if (!camera || !grid || !player || !controller) return;
      // Il mondo è fermo, ma la scena si ridisegna: ridimensionando la finestra la canvas si svuota.
      if (paused) {
        controller.discardOneShots();
        return;
      }
      const dt = ticker.deltaMS;

      // After game ends: keep rendering animations and popups until navigation
      if (gameEnded) {
        if (gameOverMs !== null) {
          if (gameOverMs <= 0) return;
          gameOverMs -= dt;
          if (gameOverMs <= 0) {
            SoundManagerInstance.stopAll();
            return;
          }
        }
        if (player.hasExited) {
          // Il cambio di pagina smonta la partita (Navigo, su hashchange): nel frattempo non si aggiorna più niente.
          navigateToGameOver();
          return;
        }
        player.update(dt);
        if (player.isExiting && exit) seguiConLaTelecamera(camera, exit.centerX, exit.centerY, dt);
        for (const enemy of enemies) enemy.update(dt);
        // Le catene del portone cadono mentre Mark esce, e i mattoni di un muro appena sfondato finiscono a terra.
        grid.update(dt);
        exit?.update(dt);
        for (const b of braziers) b.update(dt);
        candlesManager?.update(dt);
        updateSignature(dt, false);
        worldSounds?.update(dt);
        gardenAir?.update(dt, player.worldCenter);
        aggiornaScintille(player, ticker);
        snowFootprints?.update(dt, player);
        snowingManager?.update(dt);
        wildGarden?.update(dt, player.worldCenter);
        if (shadowSystem) shadowSystem.update(app!, dt);
        // Sync death overlay sprite texture with the ongoing death animation
        if (deathOverlaySprite) syncDeathOverlay(deathOverlaySprite, player.mainSprite);
        return;
      }

      if (mostraUscita && exit) {
        controller.discardOneShots();
        aggiornaMostraUscita(mostraUscita, exit, camera, player, dt);
        exit.update(dt);
        grid.update(dt);
        // Mark è fermo, ma la sua candela continua a tremare.
        player.surroundingLight?.update(dt);
        camera.updateShake(dt);
        for (const b of braziers) b.update(dt);
        candlesManager?.updateFlames(dt);
        updateSignature(dt);
        aggiornaScintille(player, ticker);
        // Neve e vento non sono gioco: continuano mentre la telecamera mostra l'uscita.
        snowingManager?.update(dt);
        wildGarden?.update(dt, player.worldCenter);
        if (shadowSystem) shadowSystem.update(app!, dt);
        return;
      }

      elapsedMs += dt;
      hud?.update(candlesManager?.leftCandles ?? 0, key?.isCollected ?? false);
      hud?.tick(dt);

      // Alla luce del giorno la candela non serve più: nel primo punto aperto del giardino Mark la posa accesa e prosegue senza.
      if (candleClearing && player.nextCell === candleClearing) {
        candleClearing = null;
        player.layDownCandle((x, y) => {
          wildGarden?.layCandle(x, y);
          SoundManagerInstance.play("candlePlace");
        });
      }

      // Input + player update
      player.handleInput(controller.currentAction);
      player.update(dt);
      snowFootprints?.update(dt, player);

      // Uscito Mark dalla cella d'ingresso, il cancello si richiude alle sue spalle: non si torna indietro.
      if (!ingressoChiuso && player.currentCell && grid.entranceDoor &&
          (player.currentCell.col !== grid.playerStartCol || player.currentCell.row !== grid.playerStartRow)) {
        ingressoChiuso = true;
        // Dove l'ambientazione non ha i fotogrammi della chiusura il tonfo arriva prima che il cigolio finisca.
        const stopCreaking = SoundManagerInstance.play(creakSound);
        grid.entranceDoor.setClosed(() => {
          camera?.startShake(1);
          stopCreaking();
          SoundManagerInstance.play(slamSound);
        });
      }

      // Enemies
      for (const enemy of enemies) {
        enemy.update(dt);
      }
      if (!ghostHeard && isGhostHome && enemies.some((e) => e instanceof GhostEnemy && e.isFollowing)) {
        ghostHeard = true;
        hud?.think(GameTexts.ghostHears);
      }

      // CandlesManager
      candlesManager?.update(dt);

      // Collectables
      if (key && !key.isCollected) {
        key.update(dt);
        const playerRect = player.collisionRectangle;
        // Non mentre muore: la telecamera andrebbe all'uscita sopra un Mark già preso.
        if (!player.isDying && !player.isDead && intersects(playerRect, key.collisionRectangle)) {
          key.collect();
          SoundManagerInstance.play("keyPickup");
          hud?.update(candlesManager?.leftCandles ?? 0, true);
          // Il mondo si ferma da qui: niente altro in questo frame (uscita, trappole, morte).
          if (exit) {
            mostraUscita = { t: 0, daX: camera.x, daY: camera.y };
            SoundManagerInstance.holdPlaced();
            if (shadowSystem) shadowSystem.update(app!, dt);
            return;
          }
        }
      } else {
        key?.update(dt);
      }

      for (let i = candlePacks.length - 1; i >= 0; i--) {
        const pack = candlePacks[i]!;
        pack.update(dt);
        if (
          !pack.isCollected &&
          !player.isDying &&
          !player.isDead &&
          intersects(player.collisionRectangle, pack.collisionRectangle)
        ) {
          pack.collect();
          SoundManagerInstance.play("candlePickup");
          candlesManager?.addCandles(pack.count);
          hud?.foundCandles(pack.count);
        }
        if (pack.isGone) {
          pack.destroy();
          candlePacks.splice(i, 1);
        }
      }

      // Exit collision — locked feedback or win
      // Anche morente no: preso nello stesso frame in cui tocca la porta, vincerebbe e morirebbe insieme.
      if (exit && !player.isDead && !player.isDying) {
        if (intersects(player.collisionRectangle, exit.collisionRectangle)) {
          // B1: porta si apre solo quando il player arriva con la chiave
          if (!exit.isOpen && key?.isCollected) {
            exit.setOpen();
          }
          if (exit.isOpen) {
            gameEnded = true;
            hud?.disablePages();
            // Mark aspetta sulla soglia che le catene cadano, poi entra.
            player.win(exit.unlockMs);
            if (!isLastLevel()) levelMusic?.fadeOut();
            gardenAir?.fadeOut();
            markFinished(currentFolder, currentLevelId);
            saveLastWin({ folder: currentFolder, levelId: currentLevelId });
          } else if (!lockedExitNotified) {
            lockedExitNotified = true;
            hud?.noKey();
            SoundManagerInstance.play("lockedDoor");
          }
        } else {
          lockedExitNotified = false;
        }
      }

      // Traps
      for (const trap of traps) {
        trap.update(dt);
      }

      // Player death: when dying starts, show player "in clear" above fading world (Task 2)
      if (player.isDying && !playerDyingDetected && shadowSystem) {
        playerDyingDetected = true;

        // Il mondo va al nero in 1,5 s, ma solo dopo i colpi del mostro che l'ha preso: partendo subito, il buio
        // copriva l'attacco.
        deathFadePending = true;
        deathStartedMs = elapsedMs;
        hud?.disablePages();
      }

      // I colpi hanno un limite: un attacco che non arrivasse mai in fondo lascerebbe Mark in piedi per sempre.
      const strikesOver = (!player.isBeingThrown && !enemies.some((e) => e.isFinishingKill)) || elapsedMs - deathStartedMs > MAX_STRIKES_MS;
      if (deathFadePending && shadowSystem && strikesOver) {
        deathFadePending = false;
        // Fade world sprites to black over 1.5s; playerDeathContainer stays fully visible
        shadowSystem.startDeathFade(1500);
        hud?.showGameOver(GameTexts.gameOver, deathReason());
        // Preso da un mostro si spappola; la morte, come la caduta in trappola, la disegna una copia di Mark sopra
        // il buio (playerDeathContainer segue la camera), che resta sull'ultimo frame
        if (!player.isFallingInTrap) player.playDeath();
        const ds = new Sprite(player.mainSprite.texture);
        ds.anchor.set(0.5);
        syncDeathOverlay(ds, player.mainSprite);
        shadowSystem.playerDeathContainer.addChild(ds);
        deathOverlaySprite = ds;
        player.mainSprite.visible = false;
      }

      // Sync death overlay sprite with the ongoing death animation each frame
      if (deathOverlaySprite && player.isDying) syncDeathOverlay(deathOverlaySprite, player.mainSprite);

      // A morte finita Mark resta sul nero, con la scritta, finché chi gioca non riprova.
      if (player.isDead && !gameEnded) {
        gameEnded = true;
        gameOverMs = DEAD_HOLD_MS;
        SoundManagerInstance.play("gameOver");
      }

      // Cell text triggers (tutorial / ambient hints)
      // Chi sta morendo non legge: il nastrino su cui lo scaglia un colpo resta a terra per la prossima volta.
      const playerCell = player.isDying || player.isDead ? null : player.currentCell;
      const text = playerCell && grid.cellTriggerTexts.get(playerCell);
      if (hud && playerCell && text) {
        const memory = memories.get(playerCell);
        if (memory && !memory.isCollected) {
          memory.collect();
          markMemoryFound(currentFolder, currentLevelId, playerCell.row, playerCell.col);
        }
        hud.onCellText(playerCell, text, memory !== undefined);
      }
      for (const m of memories.values()) m.update(dt);

      // Exit pulsation
      exit?.update(dt);

      // Braziers
      for (const b of braziers) b.update(dt);

      worldSounds?.update(dt);
      levelMusic?.update();
      gardenAir?.update(dt, player.worldCenter);

      // Grid (portone, cancello, muri rotti)
      grid.update(dt);

      // Camera follow
      const focus = cameraFocus(camera, player, enemies);
      seguiConLaTelecamera(camera, focus.x, focus.y, dt);
      camera.updateShake(dt);
      hud?.showTakeBack(takeBackHintPosition(camera, grid, player));

      aggiornaScintille(player, ticker);

      snowingManager?.update(dt);
      wildGarden?.update(dt, player.worldCenter);
      puddles?.update(dt, [player, ...enemies]);
      updateSignature(dt, !player.isDying);

      if (shadowSystem) shadowSystem.update(app!, dt);
    });

    // Chi passa a un'altra scheda ritrova la pausa: ripartendo da solo, il gioco lo farebbe prendere prima che rimetta le mani sui tasti.
    visibilityHandler = () => {
      if (!app) return;
      if (document.hidden) {
        hud?.pause();
        app.ticker.stop();
        SoundManagerInstance.pauseAll();
      } else {
        app.ticker.start();
        if (!paused) SoundManagerInstance.resumeAll();
      }
    };
    document.addEventListener("visibilitychange", visibilityHandler);
    // Un'altra finestra davanti: i tasti non arrivano più, ma la pagina è ancora visibile e i mostri camminano.
    blurHandler = () => hud?.pause();
    window.addEventListener("blur", blurHandler);
    // Chi ha cambiato scheda o finestra durante il caricamento non manda più nessuno dei due eventi.
    if (document.hidden) visibilityHandler();
    else if (!document.hasFocus()) hud?.pause();
  } catch (err) {
    console.error("[gamebootstrap] Failed to load level:", err);
    if (app !== questaApp) return;
    destroyGame();
    renderProblemPage(container, {
      title: GameTexts.levelLoadFailedTitle,
      text: GameTexts.levelLoadFailed,
      // Un pezzo di PixiJS che manca (dopo un rilascio ha un altro nome) si trova solo ricaricando la pagina.
      onRetry: isEngineReady ? () => void initGame(container, folder, levelIdParam) : () => window.location.reload(),
    });
  }
}

/**
 * Le faville dei bracieri e le scintille della candela di Mark. Queste nascono finché lui è intero, anche in piedi sotto i colpi, e finché non svanisce
 * nel portone.
 */
function aggiornaScintille(player: Player, ticker: Ticker): void {
  for (const p of collapseParticles) p.update(ticker);
  if (brazierSparks) {
    for (const b of braziers) {
      if (Math.random() < ticker.deltaMS / BRAZIER_SPARK_MS) brazierSparks.addParticles(b.sparkOrigin);
    }
    brazierSparks.update(ticker);
  }
  if (!torchFireParticles) return;
  const intero = !player.isDead && !player.isPlayingDeath && !player.isFallingInTrap && player.mainSprite.alpha === 1;
  if (intero && player.surroundingLight?.enabled) {
    const p = player.surroundingLight.position;
    torchFireParticles.addParticles(new Point(p.x, p.y));
  }
  torchFireParticles.update(ticker);
}

/** Un passo dell'inseguimento: la telecamera si avvicina al punto senza raggiungerlo di colpo. */
function seguiConLaTelecamera(camera: Camera, x: number, y: number, dt: number): void {
  const target = cameraTarget(camera, x, y);
  const k = Numbers.lerpFactor(0.1, dt);
  camera.x = Numbers.lerp(camera.x, target.x, k);
  camera.y = Numbers.lerp(camera.y, target.y, k);
}

/**
 * Il punto da inquadrare: Mark, ma quando un Taurus lo carica la telecamera si sposta verso di lui quanto basta a
 * vederlo arrivare. Lo schermo è alto 7,5 celle e una corsia lunga: la carica partiva da fuori.
 */
function cameraFocus(camera: Camera, player: Player, enemies: readonly Enemy[]): { x: number; y: number } {
  const { x, y } = player.worldCenter;
  if (player.isDying) return { x, y };
  // L'IA di un Taurus caduto in un buco resta ferma a metà carica.
  const charging = enemies.find((e) => !e.isDying && !e.isDead &&
    e.currentAI instanceof ChargeDirectionAI && e.currentAI.isAimedAtPlayer && e.currentAI.isThreatening);
  if (!charging) return { x, y };
  // Mark e il Taurus restano almeno a una cella dal bordo; se non ci stanno tutti e due, vince Mark.
  const lean = (distance: number, half: number) =>
    Math.sign(distance) * Numbers.clamp(Math.abs(distance) - (half - CELL_SIZE), 0, half - CELL_SIZE);
  return {
    x: x + lean(charging.worldCenter.x - x, camera.width / 2),
    y: y + lean(charging.worldCenter.y - y, camera.height / 2),
  };
}

/** Dove sta la telecamera quando inquadra questo punto. */
function cameraTarget(camera: Camera, x: number, y: number): { x: number; y: number } {
  const z = camera.getZoom();
  return { x: x - GAME_W / 2 / z, y: y + GAME_H / 2 / z };
}

/** Accelera e rallenta: la telecamera parte e arriva ferma. */
function smoothstep(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/**
 * Un passo della sequenza «mostra l'uscita»: andata all'uscita, sosta (all'arrivo le lanterne si accendono),
 * ritorno su Mark. Le durate sono fisse, non dipendono dalla distanza né dal frame rate; sui livelli lunghi la
 * telecamera corre di più.
 */
function aggiornaMostraUscita(
  m: { t: number; daX: number; daY: number },
  exit: Exit,
  camera: Camera,
  player: Player,
  dt: number,
): void {
  m.t += dt;
  const uscita = cameraTarget(camera, exit.centerX, exit.centerY - CELL_SIZE / 2);
  const mark = cameraTarget(camera, player.worldCenter.x, player.worldCenter.y);
  if (m.t < MOSTRA_ANDATA_MS) {
    const k = smoothstep(m.t / MOSTRA_ANDATA_MS);
    camera.x = m.daX + (uscita.x - m.daX) * k;
    camera.y = m.daY + (uscita.y - m.daY) * k;
  } else if (m.t < MOSTRA_ANDATA_MS + MOSTRA_SOSTA_MS) {
    camera.x = uscita.x;
    camera.y = uscita.y;
    exit.turnOn();
  } else if (m.t < MOSTRA_ANDATA_MS + MOSTRA_SOSTA_MS + MOSTRA_RITORNO_MS) {
    const k = smoothstep((m.t - MOSTRA_ANDATA_MS - MOSTRA_SOSTA_MS) / MOSTRA_RITORNO_MS);
    camera.x = uscita.x + (mark.x - uscita.x) * k;
    camera.y = uscita.y + (mark.y - uscita.y) * k;
  } else {
    camera.x = mark.x;
    camera.y = mark.y;
    exit.turnOn();
    mostraUscita = null;
    SoundManagerInstance.releasePlaced();
  }
}

/**
 * Mark morente si disegna sopra il buio, fuori dalle RT: copia dallo sprite nascosto fotogramma, specchiatura,
 * trasparenza e posizione, agganciata al pixel di gioco come il resto del mondo.
 */
function syncDeathOverlay(overlay: Sprite, source: Sprite): void {
  overlay.texture = source.texture;
  overlay.scale.x = source.scale.x;
  overlay.alpha = source.alpha;
  const p = snappedSpritePosition(source);
  overlay.x = p.x;
  overlay.y = p.y;
}

/** Sotto i piedi di Mark, in pixel di gioco sullo schermo, se è fermo su una candela che può riprendere. */
function takeBackHintPosition(camera: Camera, grid: GameGrid, player: Player): { x: number; y: number } | null {
  const cell = player.currentCell;
  if (!cell || player.isWalking || player.isDying || player.isDead || !candlesManager?.getCandleToTakeBack(cell, grid)) return null;
  const p = camera.worldContainer.toGlobal({ x: cell.centerX, y: cell.centerY + CELL_SIZE / 2 });
  return { x: (p.x * GAME_PIXELS_W) / GAME_W, y: (p.y * GAME_PIXELS_H) / GAME_H };
}

/** Rectangle intersection helper. */
function intersects(a: Rectangle, b: Rectangle): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function resize() {
  if (!app || !gameContainer) return;

  const containerW = gameContainer.clientWidth;
  const containerH = gameContainer.clientHeight;

  if (containerW === 0 || containerH === 0) return;

  const dpr = window.devicePixelRatio || 1;
  const { n, smooth, shownW, shownH, left, top } = resolveCanvasScale(containerW, containerH, dpr);

  // Logica e RT restano 1920×1080; il backing store è 960n×540n: un pixel di gioco = 2 pixel di RT = n pixel.
  app.renderer.resize(GAME_W, GAME_H, n / 2);
  app.canvas.style.position = "absolute";
  app.canvas.style.left = left / dpr + "px";
  app.canvas.style.top = top / dpr + "px";
  app.canvas.style.width = shownW / dpr + "px";
  app.canvas.style.height = shownH / dpr + "px";
  // Ridotta di un fattore non intero, una scala a scatti salterebbe righe e colonne: meglio sfumare.
  app.canvas.style.imageRendering = smooth ? "auto" : "pixelated";
  if (gameUi) {
    gameUi.style.left = app.canvas.style.left;
    gameUi.style.top = app.canvas.style.top;
    gameUi.style.width = app.canvas.style.width;
    gameUi.style.height = app.canvas.style.height;
    gameUi.style.setProperty("--px", `${shownW / dpr / GAME_PIXELS_W}px`);
  }
  app.canvas.dataset.pixelSize = String(n);
  app.canvas.dataset.renderWidth = String(GAME_W);
  app.canvas.dataset.renderHeight = String(GAME_H);
  app.stage.scale.set(1);
  // Le RT si copiano sul backing store a fattore n/2: con n dispari il centro di alcuni pixel cadrebbe
  // esattamente sul bordo fra due texel, e il campionamento nearest sceglierebbe a caso. Spostare lo stage
  // di 1/(4n) pixel di RT toglie ogni pareggio senza cambiare la misura dei pixel di gioco.
  app.stage.position.set(-1 / (4 * n), -1 / (4 * n));
}

/** Spostando la finestra su uno schermo con densità diversa, il contenitore non cambia ma n sì. */
function watchDevicePixelRatio() {
  dprQuery?.removeEventListener("change", onDevicePixelRatioChange);
  dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  dprQuery.addEventListener("change", onDevicePixelRatioChange);
}

function onDevicePixelRatioChange() {
  resize();
  watchDevicePixelRatio();
}

/** Ciò che nell'ambientazione risponde al passaggio di Mark: le candele del deposito, le vene e i bambini del Ventre. */
function updateSignature(dt: number, isPlaying = true): void {
  if (!player) return;
  const goblins = enemies.filter((e) => e instanceof Goblin && !e.isDying && !e.isDead);
  wallCandles?.update(dt, player.worldCenter, goblins.map((g) => g.worldCenter));
  veins?.update(dt, player.worldCenter, isPlaying);
  walledChildren?.update(dt, player.worldCenter);
  handsBelow?.update(dt, player.worldCenter);
}

export function destroyGame() {
  if (!app) return;

  if (visibilityHandler) {
    document.removeEventListener("visibilitychange", visibilityHandler);
    visibilityHandler = null;
  }
  if (blurHandler) {
    window.removeEventListener("blur", blurHandler);
    blurHandler = null;
  }
  stopLoadingKeys();
  levelMusic?.fadeOut();
  SoundManagerInstance.stopAll(endingPieces());
  hud?.destroy();
  hud = null;
  deathOverlaySprite = null;
  deathFadePending = false;
  for (const p of collapseParticles) p.dispose();
  collapseParticles = [];
  brazierSparks?.dispose();
  brazierSparks = null;
  puddles = null;
  wallCandles?.destroy();
  wallCandles = null;
  veins?.destroy();
  veins = null;
  walledChildren = null;
  handsBelow = null;
  torchFireParticles?.dispose();
  torchFireParticles = null;
  snowingManager?.destroy();
  snowingManager = null;
  snowFootprints?.destroy();
  snowFootprints = null;
  wildGarden?.destroy();
  wildGarden = null;
  candleClearing = null;
  worldSounds = null;
  levelMusic = null;
  gardenAir = null;
  player?.destroy();
  player = null;
  controller?.dispose();
  controller = null;
  for (const enemy of enemies) {
    if (enemy.surroundingLight)
      shadowSystem?.removeLight(enemy.surroundingLight);
    enemy.destroy();
  }
  enemies = [];
  candlesManager?.destroy();
  candlesManager = null;
  for (const memory of memories.values()) memory.destroy();
  memories = new Map();
  for (const pack of candlePacks) pack.destroy();
  candlePacks = [];
  key?.destroy();
  key = null;
  exit = null;
  ingressoChiuso = false;
  mostraUscita = null;
  for (const trap of traps) {
    trap.destroy();
  }
  traps = [];
  for (const levelObject of environmentObjects) {
    levelObject.destroy();
  }
  environmentObjects = [];
  for (const b of braziers) {
    shadowSystem?.removeLight(b.surroundingLight);
    if (grid) b.destroy(grid.objectsContainer);
  }
  braziers = [];

  resizeObserver?.disconnect();
  resizeObserver = null;
  dprQuery?.removeEventListener("change", onDevicePixelRatioChange);
  dprQuery = null;
  camera = null;
  grid = null;
  shadowSystem?.destroy();
  shadowSystem = null;

  // Senza renderer PixiJS si sta ancora avviando: la distrugge initGame appena finisce.
  if (app.renderer) app.destroy(true, { children: true });
  app = null;
  gameContainer = null;
  gameUi = null;
}

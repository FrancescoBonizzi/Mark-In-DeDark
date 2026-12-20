import { Container, Texture, type Rectangle } from "pixi.js";
import { segnaPiede, type ComeLaLuce } from "../lighting/piedi";
import { CharacterActions } from "../interaction/CharacterActions";
import { CellRelativePosition } from "./CellRelativePosition";
import { GroundTypes, LinkDirection, ObjectTypes, WallTypes } from "./enums";
import { CELL_SIZE, GameCell } from "./GameCell";
import {
  removeDuplicatePillars,
  removeDuplicateWalls,
} from "./GameGridCleaner";
import type { CellData, GridBundle } from "./GridTypes";
import type { IWall } from "./IWall";
import type { GroundVariant, LevelConfig } from "./LevelConfig";
import type { LevelCustomization } from "./LevelCustomization";
import type { Pillar } from "./Pillar";
import { createPillarsForCell } from "./PillarFactory";
import { WallBreakable } from "./WallBreakable";
import { WallEsteticDoor } from "./WallEsteticDoor";
import { WallInteractiveDoor } from "./WallInteractiveDoor";
import { Z_GROUND, zForMass } from "./ZIndexCalculator";
import { VariantSalt, variantIndex } from "./variantHash";

export const GRID_COLS = 45;


export interface EnemyPlacement {
  objectType: ObjectTypes;
  col: number;
  row: number;
  stringCode: string;
  additionalData: string;
}

export interface CandlePlacement {
  col: number;
  row: number;
  count: number;
}

export interface TrapPlacement {
  groundType: GroundTypes;
  col: number;
  row: number;
}

export interface BrazierPlacement {
  col: number;
  row: number;
}

export interface EnvironmentObjectPlacement {
  objectType: ObjectTypes;
  col: number;
  row: number;
}

export interface PatrolWaypoint {
  col: number;
  row: number;
  waypointIndex: number;
}

export interface PatrolPath {
  letter: string;
  patrolNum: number;
  waypoints: { col: number; row: number }[];
}

export class GameGrid {
  /** Il terreno: lo disegna ShadowSystem nella passata del pavimento illuminato. */
  readonly groundContainer: Container;
  /** Normal map sprites for ground tiles — used by ShadowSystem normal map pass. */
  readonly groundNormalContainer: Container;
  /** Specular map sprites for ground tiles — used by ShadowSystem specular pass (C# specularmap.fx). */
  readonly groundSpecularContainer: Container;
  /** Muri, pilastri e massa dei muri, ordinati per Y: li disegna ShadowSystem fuori schermo. */
  readonly objectsContainer: Container;
  /** Le normal di muri, pilastri e massa, per la passata delle normal di ShadowSystem. */
  readonly objectsNormalContainer: Container;

  /** cells[col][row] */
  private readonly _cells: (GameCell | null)[][];
  /** Le celle con un ostacolo (oggetto non passabile): escono dal grafo dopo che i pilastri sono decisi. */
  private readonly _obstacleCells: GameCell[] = [];
  private readonly _bundle: GridBundle;
  private readonly _config: LevelConfig;
  private readonly _customization: LevelCustomization;

  allWalls: IWall[] = [];
  allPillars: Pillar[] = [];

  entranceDoor: WallEsteticDoor | null = null;
  exitDoor: WallEsteticDoor | null = null;

  playerStartCol = 0;
  playerStartRow = 0;
  exitCol = 0;
  exitRow = 0;
  /** Il livello ha la chiave: un livello di prova dall'editor può non averla, e allora keyCol/keyRow non valgono. */
  hasKey = false;
  keyCol = 0;
  keyRow = 0;

  enemyPlacements: EnemyPlacement[] = [];
  candlePlacements: CandlePlacement[] = [];
  trapPlacements: TrapPlacement[] = [];
  brazierPlacements: BrazierPlacement[] = [];
  environmentObjectPlacements: EnvironmentObjectPlacement[] = [];
  patrolPaths: PatrolPath[] = [];

  /** Maps cells that carry a text trigger (stringCode) to the raw code string. */
  readonly cellTriggerTexts = new Map<GameCell, string>();

  private _bloodTextures: readonly Texture[] = [];
  private readonly _pathCache = new Map<string, GameCell[]>();

  constructor(
    bundle: GridBundle,
    config: LevelConfig,
    customization: LevelCustomization,
  ) {
    this._bundle = bundle;
    this._config = config;
    this._customization = customization;

    this.groundContainer = new Container();
    this.groundNormalContainer = new Container();
    this.groundSpecularContainer = new Container();
    this.objectsContainer = new Container();
    this.objectsContainer.sortableChildren = true;
    this.objectsNormalContainer = new Container();
    this.objectsNormalContainer.sortableChildren = true;

    // Initialize empty cell array [col][row]
    this._cells = Array.from({ length: bundle.columns }, () =>
      new Array<GameCell | null>(bundle.rows).fill(null),
    );

    this._load();
  }

  private _load(): void {
    this._createCells();
    this._fillMass();
    // I pilastri stanno dove i muri si incontrano o finiscono, e un ostacolo non è un muro: si decidono sul grafo
    // senza ostacoli. Prima una cella ostacolo chiudeva i suoi quattro lati e ci comparivano pilastri tutt'intorno.
    this._buildGraph();
    this._initializePillars();
    for (const cell of this._obstacleCells) cell.isUnwalkable = true;
    this._buildGraph();
    this._cleanDuplicates();
    this._collectWallsAndPillars();
    this._addToContainer();
  }

  private _createCells(): void {
    const { grid, rows, columns } = this._bundle;

    for (let col = 0; col < columns; col++) {
      for (let row = 0; row < rows; row++) {
        const data = grid[col]?.[row];
        if (!data || data.groundType === GroundTypes.Vuoto) continue;

        const cell = new GameCell(col, row);
        this._cells[col]![row] = cell;

        // Assign ground sprite based on GroundType
        this._assignGroundSprite(cell, data.groundType);

        // I muri della cella, chiudendo la stanza verso il vuoto dove il livello lascia il lato aperto
        cell.initializeWalls(this._withBorderWalls(col, row, data), this._config, this._customization);

        // Assign entrance/exit door references: Mark parte dalla cella del portone d'ingresso, l'uscita è la cella
        // del portone d'uscita.
        for (const wall of cell.walls.values()) {
          if (wall instanceof WallEsteticDoor) {
            if (cell.isEntrance) this.entranceDoor = wall;
            if (cell.isExit) this.exitDoor = wall;
          }
        }
        if (cell.isEntrance) {
          this.playerStartCol = col;
          this.playerStartRow = row;
        }
        if (cell.isExit) {
          this.exitCol = col;
          this.exitRow = row;
        }

        // Store object placements
        if (data.objectType !== null) {
          if (
            data.objectType === ObjectTypes.OggettoNonPassabile1 ||
            data.objectType === ObjectTypes.OggettoNonPassabile2
          ) {
            this._obstacleCells.push(cell); // fuori dal grafo solo dopo i pilastri (_load)
          }
          this._storeObjectPlacement(
            col,
            row,
            data.objectType,
            data.objectAdditionalData,
            data.stringCode,
          );
        }

        // Store cell text trigger (tutorial/ambient hint)
        if (data.stringCode) {
          this.cellTriggerTexts.set(cell, data.stringCode);
        }

        // Store trap placements
        this._storeTrapPlacement(col, row, data.groundType);
      }
    }
  }

  /**
   * Disegna la massa dell'ambientazione nel vuoto che tocca una stanza, anche di spigolo: una cella di spessore, la cima
   * del muro che le sta davanti (siepe dietro la siepe, mura dietro la facciata), che sfuma nel nero sui lati e sugli
   * angoli che danno sul vuoto. Le celle di massa non fanno parte del grafo.
   */
  private _fillMass(): void {
    const mass = this._config.mass;
    if (mass.length === 0) return;
    const { rows, columns } = this._bundle;
    const isMass = (col: number, row: number): boolean => {
      if (this._isRoomGround(col, row)) return false;
      for (let dc = -1; dc <= 1; dc++)
        for (let dr = -1; dr <= 1; dr++)
          if ((dc || dr) && this._isRoomGround(col + dc, row + dr)) return true;
      return false;
    };
    // Il materiale di una cella di massa: quello del muro fra lei e una stanza accanto; null il materiale normale.
    const material = (col: number, row: number): string | null => {
      const g = this._bundle.grid;
      const muri: (WallTypes | undefined)[] = [];
      if (this._isRoomGround(col, row + 1)) muri.push(g[col]?.[row + 1]?.top, g[col]?.[row]?.bottom);
      if (this._isRoomGround(col, row - 1)) muri.push(g[col]?.[row - 1]?.bottom, g[col]?.[row]?.top);
      if (this._isRoomGround(col + 1, row)) muri.push(g[col + 1]?.[row]?.left, g[col]?.[row]?.right);
      if (this._isRoomGround(col - 1, row)) muri.push(g[col - 1]?.[row]?.right, g[col]?.[row]?.left);
      for (const m of muri) {
        const mat = m !== undefined ? this._config.wallMaterial.get(m) : undefined;
        if (mat && this._config.massByMaterial.get(mat)?.length) return mat;
      }
      return null;
    };
    // Per la sfumatura: la massa del materiale normale continua in ogni massa; quella di un altro materiale finisce
    // dove cambia, come il muro di cui è la cima.
    const covered = (col: number, row: number, mat: string | null): boolean =>
      this._isRoomGround(col, row) || (isMass(col, row) && (mat === null || material(col, row) === mat));
    const lati: [string, number, number][] = [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['O', -1, 0]];
    const angoli: [string, number, number][] = [['NE', 1, -1], ['SE', 1, 1], ['SO', -1, 1], ['NO', -1, -1]];
    for (let col = 0; col < columns; col++) {
      for (let row = 0; row < rows; row++) {
        if (!isMass(col, row)) continue;
        let cell = this._cells[col]![row] ?? null;
        if (!cell) {
          cell = new GameCell(col, row);
          this._cells[col]![row] = cell;
        }
        cell.isUnLinked = true;
        const mat = material(col, row);
        const scelta = mat ? this._config.massByMaterial.get(mat)! : mass;
        // Spostata in su di 48 come il riempimento di prima (C# Origin.Y += 48), z dalla posizione verticale.
        const z = zForMass(cell.y);
        const v = scelta[variantIndex(scelta.length, col, row, VariantSalt.Mass)]!;
        cell.setGroundSprite(v.texture, z, -48);
        // La massa è la cima della roccia attorno alle stanze, alta quanto i muri: nessuna fiamma la illumina.
        if (cell.groundSprite) segnaPiede(cell.groundSprite, cell.centerY, "cima");
        if (v.normal) cell.setGroundNormalSprite(v.normal, z, -48);
        // Un velo per lato sul vuoto; un angolo solo se i due lati accanto sono coperti (altrimenti lo fanno loro).
        const c = (dc: number, dr: number): boolean => covered(col + dc, row + dr, mat);
        const veli = [
          ...lati.filter(([, dc, dr]) => !c(dc, dr)),
          ...angoli.filter(([, dc, dr]) => c(dc, 0) && c(0, dr) && !c(dc, dr)),
        ];
        for (const [k] of veli) {
          const t = this._config.massFade.get(k);
          // Il velo sta sulla massa: è cima come lei, altrimenti nella mappa dei piedi la coprirebbe di «senza piede».
          if (t) segnaPiede(cell.addMassFade(t, z + 0.00001, -48), cell.centerY, "cima");
        }
      }
    }
  }

  /** Una cella del livello su cui si cammina: pavimento, sentiero o trappola. */
  private _isRoomGround(col: number, row: number): boolean {
    const g = this._bundle.grid[col]?.[row]?.groundType ?? GroundTypes.Vuoto;
    return g === GroundTypes.Pavimento || g === GroundTypes.Sentiero || g === GroundTypes.Trappola;
  }

  private _isPath(col: number, row: number): boolean {
    return this._bundle.grid[col]?.[row]?.groundType === GroundTypes.Sentiero;
  }

  /**
   * Chiude la stanza verso il vuoto: su ogni lato di una cella percorribile che dà sul vuoto (o fuori dalla
   * griglia) e non ha un muro, mette il muro che la cella vuota di là ha su quel lato, o un muro normale. Le celle
   * vuote non costruiscono muri, quindi un muro scritto dalla loro parte passa alla stanza. Chi fa il livello
   * disegna solo le pareti interne; un muro scritto (speciale, porta, ingresso…) resta quello che è.
   */
  private _withBorderWalls(col: number, row: number, data: CellData): CellData {
    if (!this._isRoomGround(col, row)) return data;
    const sides: [keyof CellData & ("top" | "right" | "bottom" | "left"), number, number, "top" | "right" | "bottom" | "left"][] = [
      ["top", 0, -1, "bottom"],
      ["right", 1, 0, "left"],
      ["bottom", 0, 1, "top"],
      ["left", -1, 0, "right"],
    ];
    let out = data;
    for (const [side, dc, dr, opposite] of sides) {
      if (data[side] !== WallTypes.Niente) continue;
      const nc = col + dc;
      const nr = row + dr;
      if (this._isRoomGround(nc, nr)) continue;
      const neighbour = this._bundle.grid[nc]?.[nr];
      if (out === data) out = { ...data };
      out[side] = neighbour && neighbour[opposite] !== WallTypes.Niente ? neighbour[opposite] : WallTypes.Occludente;
    }
    return out;
  }

  private _assignGroundSprite(cell: GameCell, groundType: GroundTypes): void {
    switch (groundType) {
      case GroundTypes.Pavimento:
        this._setGround(cell, this._floorVariant(cell));
        break;

      case GroundTypes.Sentiero: {
        // Il pezzo dipende dalle vicine di sentiero (N E S O); se l'ambientazione non ha quel pezzo, il pavimento.
        const { col, row } = cell;
        const mask =
          (this._isPath(col, row - 1) ? "N" : "") +
          (this._isPath(col + 1, row) ? "E" : "") +
          (this._isPath(col, row + 1) ? "S" : "") +
          (this._isPath(col - 1, row) ? "O" : "");
        const pezzi = this._config.path.get(mask || "0");
        this._setGround(cell, pezzi ? pezzi[variantIndex(pezzi.length, col, row, VariantSalt.Path)]! : this._floorVariant(cell));
        break;
      }

      case GroundTypes.Trappola:
        // Sotto la copertura c'è il pavimento dell'ambientazione; la trappola si disegna sopra.
        cell.setGroundSprite(this._floorVariant(cell).texture, Z_GROUND);
        cell.noDecals = true;
        break;

      default:
        break;
    }
  }

  private _floorVariant(cell: GameCell): GroundVariant {
    const floor = this._config.floor;
    return floor[variantIndex(floor.length, cell.col, cell.row, VariantSalt.Ground)]!;
  }

  private _setGround(cell: GameCell, v: GroundVariant): void {
    cell.setGroundSprite(v.texture, Z_GROUND);
    if (v.normal) cell.setGroundNormalSprite(v.normal, Z_GROUND);
    if (v.spec) cell.setGroundSpecularSprite(v.spec, Z_GROUND);
  }

  private _storeObjectPlacement(
    col: number,
    row: number,
    objectType: number,
    additionalData: string,
    stringCode: string,
  ): void {
    switch (objectType as ObjectTypes) {
      case ObjectTypes.Chiave:
        this.hasKey = true;
        this.keyCol = col;
        this.keyRow = row;
        break;

      case ObjectTypes.Candele: {
        const count = additionalData !== "" ? Number(additionalData) : 1;
        this.candlePlacements.push({ col, row, count });
        break;
      }

      case ObjectTypes.Lucina:
        this.brazierPlacements.push({ col, row });
        break;

      case ObjectTypes.Zombie:
      case ObjectTypes.Scheletro:
      case ObjectTypes.Goblin:
      case ObjectTypes.Taurus:
      case ObjectTypes.Ghost:
        this.enemyPlacements.push({
          objectType: objectType as ObjectTypes,
          col,
          row,
          stringCode,
          additionalData,
        });
        this._parsePatrolPath(col, row, additionalData);
        break;

      case ObjectTypes.OggettoNonPassabile1:
      case ObjectTypes.OggettoNonPassabile2:
      case ObjectTypes.OggettoPassabile1:
      case ObjectTypes.ArredoAMuro1:
      case ObjectTypes.ArredoAMuro2:
        this.environmentObjectPlacements.push({
          objectType: objectType as ObjectTypes,
          col,
          row,
        });
        break;

      default:
        break;
    }
  }

  private _storeTrapPlacement(
    col: number,
    row: number,
    groundType: GroundTypes,
  ): void {
    if (groundType === GroundTypes.Trappola) {
      this.trapPlacements.push({ groundType, col, row });
    }
  }

  /**
   * Parse patrol waypoint from stringCode format: "letter-patrolNum-waypointNum"
   * e.g. "A-1-0" means letter A, patrol group 1, waypoint 0
   */
  private _parsePatrolPath(col: number, row: number, stringCode: string): void {
    if (!stringCode) return;
    const parts = stringCode.split("-");
    if (parts.length < 3) return;

    const letter = parts[0]!;
    const patrolNum = Number(parts[1]);
    const waypointIndex = Number(parts[2]);

    const key = `${letter}-${patrolNum}`;
    let path = this.patrolPaths.find(
      (p) => `${p.letter}-${p.patrolNum}` === key,
    );
    if (!path) {
      path = { letter, patrolNum, waypoints: [] };
      this.patrolPaths.push(path);
    }

    // Insert in sorted order by waypointIndex
    const entry = { col, row };
    path.waypoints[waypointIndex] = entry;
  }

  private _buildGraph(): void {
    const { rows, columns } = this._bundle;

    for (let col = 0; col < columns; col++) {
      for (let row = 0; row < rows; row++) {
        const cell = this._cells[col]?.[row];
        if (!cell || cell.isUnLinked) continue;

        if (cell.isUnwalkable) {
          cell.links.set(LinkDirection.NorthLink, null);
          cell.links.set(LinkDirection.SouthLink, null);
          cell.links.set(LinkDirection.EastLink, null);
          cell.links.set(LinkDirection.WestLink, null);
          cell.northPassable = false;
          cell.southPassable = false;
          cell.eastPassable = false;
          cell.westPassable = false;
          continue;
        }

        const north = this._cells[col]?.[row - 1] ?? null;
        const south = this._cells[col]?.[row + 1] ?? null;
        const east = this._cells[col + 1]?.[row] ?? null;
        const west = this._cells[col - 1]?.[row] ?? null;

        // Bidirectional: link only if both sides allow passage and neither is unlinked
        const northLinked =
          cell.northPassable &&
          north !== null &&
          !north.isUnLinked &&
          !north.isUnwalkable &&
          north.southPassable;
        const southLinked =
          cell.southPassable &&
          south !== null &&
          !south.isUnLinked &&
          !south.isUnwalkable &&
          south.northPassable;
        const eastLinked =
          cell.eastPassable &&
          east !== null &&
          !east.isUnLinked &&
          !east.isUnwalkable &&
          east.westPassable;
        const westLinked =
          cell.westPassable &&
          west !== null &&
          !west.isUnLinked &&
          !west.isUnwalkable &&
          west.eastPassable;

        cell.links.set(LinkDirection.NorthLink, northLinked ? north : null);
        cell.links.set(LinkDirection.SouthLink, southLinked ? south : null);
        cell.links.set(LinkDirection.EastLink, eastLinked ? east : null);
        cell.links.set(LinkDirection.WestLink, westLinked ? west : null);

        // Correct passability flags (match C# GridAsGraph behavior):
        // If cell thinks it's passable but no valid link was established,
        // mark it as impassable so PillarFactory rules fire correctly.
        if (cell.northPassable && !northLinked) cell.northPassable = false;
        if (cell.southPassable && !southLinked) cell.southPassable = false;
        if (cell.eastPassable && !eastLinked) cell.eastPassable = false;
        if (cell.westPassable && !westLinked) cell.westPassable = false;

        // Propagate destroyable flags to neighbours
        if (cell.northDestroyable && north) north.southDestroyable = true;
        if (cell.southDestroyable && south) south.northDestroyable = true;
        if (cell.eastDestroyable && east) east.westDestroyable = true;
        if (cell.westDestroyable && west) west.eastDestroyable = true;
      }
    }
  }

  private _initializePillars(): void {
    const { rows, columns } = this._bundle;

    for (let col = 0; col < columns; col++) {
      for (let row = 0; row < rows; row++) {
        const cell = this._cells[col]?.[row];
        if (!cell || cell.isUnLinked) continue;

        const pillars = createPillarsForCell(
          col,
          row,
          cell,
          this._cells,
          this._config,
          this._customization.pillarOffset,
        );

        for (const pillar of pillars) {
          cell.pillars.set(pillar.position, pillar);
        }
      }
    }
  }

  private _cleanDuplicates(): void {
    // Collect all walls and pillars
    const allWalls: IWall[] = [];
    const allPillars: Pillar[] = [];

    for (const col of this._cells) {
      for (const cell of col) {
        if (!cell) continue;
        for (const wall of cell.walls.values()) allWalls.push(wall);
        for (const pillar of cell.pillars.values()) allPillars.push(pillar);
      }
    }

    this.allWalls = removeDuplicateWalls(allWalls);
    this.allPillars = removeDuplicatePillars(allPillars);
  }

  private _collectWallsAndPillars(): void {
    // allWalls / allPillars already set in _cleanDuplicates
  }

  private _addToContainer(): void {
    for (const col of this._cells) {
      for (const cell of col) {
        if (!cell) continue;
        cell.addToContainer(
          this.groundContainer,
          this.objectsContainer,
          this.groundNormalContainer,
          this.objectsNormalContainer,
          this.groundSpecularContainer,
        );
      }
    }

    // Muri e pilastri vanno in objectsContainer, ordinati per Y insieme alla massa. Ognuno poggia a metà della sua
    // sagoma d'ombra (`lighting/piedi.ts`): ciò che aggiunge al container prende quel piede. Una porta senza ombra
    // (aperta) poggia sul suo rettangolo di collisione.
    // Un muro est/ovest si vede solo dall'alto: è tutto cima, che nessuna fiamma raggiunge.
    // WARNING: «altezza» e «cima» valgono per le normal strutturali e l'ALTEZZA_MURI della grana fine (ambientazioni
    // 1-3). Le ambientazioni a grana pixel (4-8, solo nei livelli demo, da rifare) li prendono lo stesso e si
    // illuminano male finché non vengono rifatte.
    const conPiede = (aggiungi: () => void, r: Rectangle | undefined, luce: ComeLaLuce = "altezza"): void => {
      const prima = this.objectsContainer.children.length;
      aggiungi();
      if (!r) return;
      for (const c of this.objectsContainer.children.slice(prima)) segnaPiede(c, r.y + r.height / 2, luce);
    };
    for (const wall of this.allWalls) {
      const laterale = wall.direction === LinkDirection.EastLink || wall.direction === LinkDirection.WestLink;
      conPiede(() => wall.addToContainer(this.objectsContainer), wall.shadowRects?.[0] ?? wall.hullRects[0] ?? wall.collisionRectangle, laterale ? "cima" : "altezza");
      wall.addNormalToContainer(this.objectsNormalContainer);
    }
    for (const pillar of this.allPillars) {
      conPiede(() => pillar.addToContainer(this.objectsContainer), pillar.hullRects[0]);
      pillar.addNormalToContainer(this.objectsNormalContainer);
    }
  }

  /** Macchie di sangue in più misure native: la pixel art non si scala, la varietà viene dai disegni. */
  setBloodDecalTextures(textures: readonly Texture[]): void {
    this._bloodTextures = textures;
  }

  /** Port of C# GameGrid.ApplyBloodDecal — sparge sangue sulla cella e le 8 adiacenti. */
  applyBloodDecal(worldX: number, worldY: number): void {
    if (this._bloodTextures.length === 0) return;
    const cell = this.getCellAtPixel(worldX, worldY);
    if (!cell) return;
    const tex = this._bloodTextures;

    cell.applyBloodDecal(CellRelativePosition.Center, tex);

    const north = cell.links.get(LinkDirection.NorthLink) ?? null;
    if (north) {
      north.applyBloodDecal(CellRelativePosition.Up, tex);
      const northEast = north.links.get(LinkDirection.EastLink) ?? null;
      if (northEast)
        northEast.applyBloodDecal(CellRelativePosition.UpRight, tex);
    }

    const east = cell.links.get(LinkDirection.EastLink) ?? null;
    if (east) {
      east.applyBloodDecal(CellRelativePosition.Right, tex);
      const eastSouth = east.links.get(LinkDirection.SouthLink) ?? null;
      if (eastSouth)
        eastSouth.applyBloodDecal(CellRelativePosition.DownRight, tex);
    }

    const south = cell.links.get(LinkDirection.SouthLink) ?? null;
    if (south) {
      south.applyBloodDecal(CellRelativePosition.Down, tex);
      const southWest = south.links.get(LinkDirection.WestLink) ?? null;
      if (southWest)
        southWest.applyBloodDecal(CellRelativePosition.DownLeft, tex);
    }

    const west = cell.links.get(LinkDirection.WestLink) ?? null;
    if (west) {
      west.applyBloodDecal(CellRelativePosition.Left, tex);
      const westNorth = west.links.get(LinkDirection.NorthLink) ?? null;
      if (westNorth)
        westNorth.applyBloodDecal(CellRelativePosition.UpLeft, tex);
    }
  }

  getCell(col: number, row: number): GameCell | null {
    return this._cells[col]?.[row] ?? null;
  }

  getCellAtPixel(x: number, y: number): GameCell | null {
    const col = Math.floor(x / CELL_SIZE);
    const row = Math.floor(y / CELL_SIZE);
    return this.getCell(col, row);
  }

  get playerStartCell(): GameCell | null {
    return this.getCell(this.playerStartCol, this.playerStartRow);
  }

  /** BFS pathfinding respecting walls */
  findPath(from: GameCell, to: GameCell): GameCell[] {
    return this._bfs(from, to, false);
  }

  /** BFS pathfinding ignoring walls */
  findPathIgnoringWalls(from: GameCell, to: GameCell): GameCell[] {
    return this._bfs(from, to, true);
  }

  private _bfs(from: GameCell, to: GameCell, ignoreWalls: boolean): GameCell[] {
    if (from === to) return [from];

    const visited = new Set<GameCell>();
    const parent = new Map<GameCell, GameCell | null>();
    const queue: GameCell[] = [from];
    visited.add(from);
    parent.set(from, null);

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === to) break;

      if (ignoreWalls) {
        // Ghost pathfinding: traverse raw grid neighbors ignoring wall links
        for (const [dc, dr] of [
          [0, -1],
          [0, 1],
          [1, 0],
          [-1, 0],
        ] as [number, number][]) {
          const neighbour =
            this._cells[current.col + dc]?.[current.row + dr] ?? null;
          if (!neighbour || neighbour.isUnLinked || neighbour.isUnwalkable)
            continue;
          if (visited.has(neighbour)) continue;
          visited.add(neighbour);
          parent.set(neighbour, current);
          queue.push(neighbour);
        }
      } else {
        for (const [dir, neighbour] of current.links) {
          if (!neighbour) continue;
          if (visited.has(neighbour)) continue;
          if (!this._isPassable(current, dir)) continue;
          visited.add(neighbour);
          parent.set(neighbour, current);
          queue.push(neighbour);
        }
      }
    }

    if (!parent.has(to)) return [];

    // Reconstruct path
    const path: GameCell[] = [];
    let cur: GameCell | null = to;
    while (cur !== null) {
      path.unshift(cur);
      cur = parent.get(cur) ?? null;
    }
    return path;
  }

  private _isPassable(cell: GameCell, dir: LinkDirection): boolean {
    switch (dir) {
      case LinkDirection.NorthLink:
        return cell.northPassable;
      case LinkDirection.EastLink:
        return cell.eastPassable;
      case LinkDirection.SouthLink:
        return cell.southPassable;
      case LinkDirection.WestLink:
        return cell.westPassable;
    }
  }

  invalidatePathCache(): void {
    this._pathCache.clear();
  }

  /** Converts a BFS cell path to a sequence of directional CharacterActions. */
  pathToActions(path: GameCell[]): CharacterActions[] {
    const actions: CharacterActions[] = [];
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i]!;
      const b = path[i + 1]!;
      const dc = b.col - a.col;
      const dr = b.row - a.row;
      if (dc === 1) actions.push(CharacterActions.Right);
      else if (dc === -1) actions.push(CharacterActions.Left);
      else if (dr === 1) actions.push(CharacterActions.Down);
      else if (dr === -1) actions.push(CharacterActions.Up);
    }
    return actions;
  }

  /**
   * I passi da `from` a `to` rispettando i muri: vuoto se sono la stessa cella, null se non c'è strada. Restituiva
   * vuoto in entrambi i casi, e una candela dietro un muro passava per «sulla cella del nemico».
   */
  findActionsToPath(from: GameCell, to: GameCell): CharacterActions[] | null {
    const path = this.findPath(from, to);
    return path.length === 0 ? null : this.pathToActions(path);
  }

  /** BFS path ignoring walls (Ghost), converted to CharacterActions[]. */
  findActionsToPathIgnoringWalls(
    from: GameCell,
    to: GameCell,
  ): CharacterActions[] {
    return this.pathToActions(this.findPathIgnoringWalls(from, to));
  }

  /** Returns true if the cell is passable in the given direction. */
  isPassableWithAction(cell: GameCell, action: CharacterActions): boolean {
    switch (action) {
      case CharacterActions.Up:
        return cell.northPassable;
      case CharacterActions.Down:
        return cell.southPassable;
      case CharacterActions.Right:
        return cell.eastPassable;
      case CharacterActions.Left:
        return cell.westPassable;
      default:
        return false;
    }
  }

  /**
   * La carica del Taurus contro il muro nella direzione data: rompe solo un muro fragile, che resta disegnato rotto,
   * e apre il passaggio. Prima apriva qualunque muro e lasciava disegnato intero anche quello fragile.
   */
  breakWall(cell: GameCell, direction: CharacterActions): void {
    const dir = this._actionToLinkDir(direction);
    if (dir === null) return;

    const neighbor = this._cellInDirection(cell, dir);
    if (!neighbor) return;
    const opposite = this._opposite(dir);

    // Il muro fra due celle sta su una delle due, dal suo lato.
    const wall = cell.walls.get(dir) ?? neighbor.walls.get(opposite);
    if (!(wall instanceof WallBreakable)) return;
    wall.break();

    this._setOpen(cell, dir, neighbor, true);
    this._pathCache.clear();
  }

  private _actionToLinkDir(action: CharacterActions): LinkDirection | null {
    switch (action) {
      case CharacterActions.Up:
        return LinkDirection.NorthLink;
      case CharacterActions.Down:
        return LinkDirection.SouthLink;
      case CharacterActions.Right:
        return LinkDirection.EastLink;
      case CharacterActions.Left:
        return LinkDirection.WestLink;
      default:
        return null;
    }
  }

  /**
   * Opens the exit passage by restoring graph links and passability for the
   * WallEsteticDoor in the exit cell (port of C# behavior after key pickup).
   */
  openExitPassage(): void {
    const exitCell = this.getCell(this.exitCol, this.exitRow);
    if (!exitCell) return;

    for (const [dir, wall] of exitCell.walls) {
      if (!(wall instanceof WallEsteticDoor)) continue;

      const neighbor = this._cellInDirection(exitCell, dir);
      if (!neighbor) continue;

      this._setOpen(exitCell, dir, neighbor, true);
      this._pathCache.clear();
      return;
    }
  }

  update(deltaMS: number): void {
    for (const col of this._cells) {
      for (const cell of col) {
        if (!cell) continue;
        cell.updateWalls(deltaMS);
      }
    }
  }

  /**
   * Closes all interactive doors after grid initialization (port of C# CloseAllDoors).
   * Called once after the grid is built.
   */
  closeAllDoors(): void {
    for (const wall of this.allWalls) {
      if (wall instanceof WallInteractiveDoor) {
        if (wall.isOpen) {
          wall.close();
          // Remove graph links for this door
          this._setDoorPassability(wall, false);
        }
      }
    }
    this._pathCache.clear();
  }

  /**
   * Toggles the interactive door(s) adjacent to the given cell
   * (port of C# GameGrid.SwitchDoorIfAny).
   */
  switchDoorIfAny(cell: GameCell | null): void {
    if (!cell) return;

    const doorsToggled = new Set<WallInteractiveDoor>();

    // A door in the level file is stored only in ONE cell's walls map.
    // Check both this cell's walls AND the mirror wall on each adjacent cell,
    // so the door is reachable from either side.
    const pairs: [LinkDirection, LinkDirection][] = [
      [LinkDirection.NorthLink, LinkDirection.SouthLink],
      [LinkDirection.SouthLink, LinkDirection.NorthLink],
      [LinkDirection.EastLink, LinkDirection.WestLink],
      [LinkDirection.WestLink, LinkDirection.EastLink],
    ];

    for (const [dir, opposite] of pairs) {
      // Check this cell's own wall
      const wall = cell.walls.get(dir);
      if (wall instanceof WallInteractiveDoor && !doorsToggled.has(wall)) {
        doorsToggled.add(wall);
        if (wall.isOpen) {
          wall.close();
          this._setDoorPassability(wall, false);
        } else {
          wall.open();
          this._setDoorPassability(wall, true);
        }
      }
      // Check the neighbor's mirror wall (same physical door, stored on the other side)
      const neighbor = this._cellInDirection(cell, dir);
      if (neighbor) {
        const mirrorWall = neighbor.walls.get(opposite);
        if (
          mirrorWall instanceof WallInteractiveDoor &&
          !doorsToggled.has(mirrorWall)
        ) {
          doorsToggled.add(mirrorWall);
          if (mirrorWall.isOpen) {
            mirrorWall.close();
            this._setDoorPassability(mirrorWall, false);
          } else {
            mirrorWall.open();
            this._setDoorPassability(mirrorWall, true);
          }
        }
      }
    }

    if (doorsToggled.size > 0) this._pathCache.clear();
  }

  /** Returns true if the cell has at least one interactive door reachable from it (own walls or adjacent mirror walls). */
  hasDoorOnCell(cell: GameCell): boolean {
    const pairs: [LinkDirection, LinkDirection][] = [
      [LinkDirection.NorthLink, LinkDirection.SouthLink],
      [LinkDirection.SouthLink, LinkDirection.NorthLink],
      [LinkDirection.EastLink, LinkDirection.WestLink],
      [LinkDirection.WestLink, LinkDirection.EastLink],
    ];
    for (const [dir, opposite] of pairs) {
      if (cell.walls.get(dir) instanceof WallInteractiveDoor) return true;
      const neighbor = this._cellInDirection(cell, dir);
      if (neighbor?.walls.get(opposite) instanceof WallInteractiveDoor)
        return true;
    }
    return false;
  }

  private _setDoorPassability(
    door: WallInteractiveDoor,
    passable: boolean,
  ): void {
    // Find which two cells this door separates
    const dir = door.direction;

    for (const col of this._cells) {
      for (const cell of col) {
        if (!cell) continue;
        if (cell.walls.get(dir) !== door) continue;

        const neighbor = this._cellInDirection(cell, dir);
        if (!neighbor) continue;

        this._setOpen(cell, dir, neighbor, passable);
        return;
      }
    }
  }

  /**
   * Apre o chiude il passaggio fra due celle vicine, link e flag dei due lati: l'unico punto da cui passano porte,
   * muri rotti e uscita. Verso un ostacolo non si apre mai: prima una porta aperta accanto a un ostacolo lo
   * rimetteva nel grafo, e i percorsi ci passavano attraverso.
   */
  private _setOpen(cell: GameCell, dir: LinkDirection, neighbor: GameCell, open: boolean): void {
    const passable = open && !cell.isUnwalkable && !neighbor.isUnwalkable;
    const opposite = this._opposite(dir);
    cell.links.set(dir, passable ? neighbor : null);
    neighbor.links.set(opposite, passable ? cell : null);
    this._setPassability(cell, dir, passable);
    this._setPassability(neighbor, opposite, passable);
  }

  private _cellInDirection(
    cell: GameCell,
    dir: LinkDirection,
  ): GameCell | null {
    const [dc, dr] = this._dirDelta(dir);
    return this._cells[cell.col + dc]?.[cell.row + dr] ?? null;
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

  private _opposite(dir: LinkDirection): LinkDirection {
    switch (dir) {
      case LinkDirection.NorthLink:
        return LinkDirection.SouthLink;
      case LinkDirection.SouthLink:
        return LinkDirection.NorthLink;
      case LinkDirection.EastLink:
        return LinkDirection.WestLink;
      case LinkDirection.WestLink:
        return LinkDirection.EastLink;
    }
  }

  private _setPassability(
    cell: GameCell,
    dir: LinkDirection,
    passable: boolean,
  ): void {
    switch (dir) {
      case LinkDirection.NorthLink:
        cell.northPassable = passable;
        break;
      case LinkDirection.SouthLink:
        cell.southPassable = passable;
        break;
      case LinkDirection.EastLink:
        cell.eastPassable = passable;
        break;
      case LinkDirection.WestLink:
        cell.westPassable = passable;
        break;
    }
  }

  updateViewportCulling(
    cameraX: number,
    cameraY: number,
    cameraW: number,
    cameraH: number,
  ): void {
    const colMin = Math.max(0, Math.floor(cameraX / CELL_SIZE) - 1);
    const colMax = Math.min(
      this._bundle.columns - 1,
      Math.ceil((cameraX + cameraW) / CELL_SIZE) + 1,
    );
    const rowMin = Math.max(0, Math.floor(cameraY / CELL_SIZE) - 1);
    const rowMax = Math.min(
      this._bundle.rows - 1,
      Math.ceil((cameraY + cameraH) / CELL_SIZE) + 1,
    );

    for (let col = 0; col < this._bundle.columns; col++) {
      for (let row = 0; row < this._bundle.rows; row++) {
        const cell = this._cells[col]?.[row];
        if (!cell) continue;
        const visible =
          col >= colMin && col <= colMax && row >= rowMin && row <= rowMax;
        cell.setVisible(visible);
      }
    }
  }
}

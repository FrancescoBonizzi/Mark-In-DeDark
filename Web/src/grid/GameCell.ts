import { Container, Rectangle, Sprite, Texture } from "pixi.js";
import { CellRelativePosition } from "./CellRelativePosition";
import { LinkDirection, PillarPositions, WallTypes, isFragileWall } from "./enums";
import { segnaMuro, segnaPiede } from "../lighting/piedi";
import type { CellData } from "./GridTypes";
import type { IWall } from "./IWall";
import type { LevelConfig } from "./LevelConfig";
import type { LevelCustomization } from "./LevelCustomization";
import type { Pillar } from "./Pillar";
import { createWall } from "./WallFactory";
import { Z_GROUND_BLOOD } from "./ZIndexCalculator";

export const CELL_SIZE = 192;

export class GameCell {
  readonly col: number;
  readonly row: number;
  readonly x: number;
  readonly y: number;
  readonly centerX: number;
  readonly centerY: number;

  groundSprite: Sprite | null = null;
  groundNormalSprite: Sprite | null = null;
  /** I veli neri della massa sui lati che danno sul vuoto (sopra groundSprite, con lo stesso spostamento). */
  private readonly _massFadeSprites: Sprite[] = [];
  private readonly _massNormalSlices: Sprite[] = [];
  groundSpecularSprite: Sprite | null = null;
  private _groundContainer: Container | undefined;

  /** Neighbour cells by direction */
  links: Map<LinkDirection, GameCell | null> = new Map([
    [LinkDirection.NorthLink, null],
    [LinkDirection.EastLink, null],
    [LinkDirection.SouthLink, null],
    [LinkDirection.WestLink, null],
  ]);

  walls: Map<LinkDirection, IWall> = new Map();
  pillars: Map<PillarPositions, Pillar> = new Map();

  /** Whether each side is passable (no blocking wall) */
  northPassable = true;
  eastPassable = true;
  southPassable = true;
  westPassable = true;

  /** Whether each side's wall is destroyable */
  northDestroyable = false;
  eastDestroyable = false;
  southDestroyable = false;
  westDestroyable = false;

  noDecals = false;
  isUnwalkable = false;
  isEntrance = false;
  isExit = false;
  /** Fuori dal grafo dei percorsi (massa dei muri attorno alle stanze). */
  isUnLinked = false;

  constructor(col: number, row: number) {
    this.col = col;
    this.row = row;
    this.x = col * CELL_SIZE;
    this.y = row * CELL_SIZE;
    this.centerX = this.x + CELL_SIZE / 2;
    this.centerY = this.y + CELL_SIZE / 2;
  }

  /** Sparge una macchia di sangue sulla cella. */
  applyBloodDecal(position: CellRelativePosition, bloodTextures: readonly Texture[]): void {
    if (this.isUnLinked || this.noDecals) return;

    const randomDelta = 2 + Math.random(); // fra 2 e 3
    let decalX = this.centerX;
    let decalY = this.centerY;

    switch (position) {
      case CellRelativePosition.Up:
        decalY += CELL_SIZE / randomDelta;
        break;
      case CellRelativePosition.Down:
        decalY -= CELL_SIZE / randomDelta;
        break;
      case CellRelativePosition.Left:
        decalX += CELL_SIZE / randomDelta;
        break;
      case CellRelativePosition.Right:
        decalX -= CELL_SIZE / randomDelta;
        break;
      case CellRelativePosition.UpLeft:
        decalX += CELL_SIZE / randomDelta;
        decalY += CELL_SIZE / randomDelta;
        break;
      case CellRelativePosition.UpRight:
        decalX -= CELL_SIZE / randomDelta;
        decalY += CELL_SIZE / randomDelta;
        break;
      case CellRelativePosition.DownLeft:
        decalX += CELL_SIZE / randomDelta;
        decalY -= CELL_SIZE / randomDelta;
        break;
      case CellRelativePosition.DownRight:
        decalX -= CELL_SIZE / randomDelta;
        decalY -= CELL_SIZE / randomDelta;
        break;
      case CellRelativePosition.Center:
        break;
    }

    // Niente rotazione né scala a caso: in pixel art la varietà viene da una delle macchie disegnate, ruotata
    // di un multiplo di 90° e forse specchiata (8 orientamenti per misura).
    const sprite = new Sprite(bloodTextures[Math.floor(Math.random() * bloodTextures.length)]!);
    sprite.anchor.set(0.5, 0.5);
    sprite.x = decalX;
    sprite.y = decalY;
    sprite.rotation = Math.floor(Math.random() * 4) * (Math.PI / 2);
    sprite.scale.x = Math.random() < 0.5 ? -1 : 1;
    sprite.zIndex = Z_GROUND_BLOOD;
    this._groundContainer?.addChild(sprite);
  }

  setGroundSprite(texture: Texture, zIndex: number, yOffset = 0): void {
    this.groundSprite = new Sprite(texture);
    this.groundSprite.x = this.x;
    this.groundSprite.y = this.y + yOffset;
    this.groundSprite.zIndex = zIndex;
  }

  /** Aggiunge un velo che fa sfumare la massa nel nero verso un lato o un angolo sul vuoto. */
  addMassFade(texture: Texture, zIndex: number, yOffset = 0): Sprite {
    const s = new Sprite(texture);
    s.x = this.x;
    s.y = this.y + yOffset;
    s.zIndex = zIndex;
    this._massFadeSprites.push(s);
    return s;
  }

  setGroundNormalSprite(texture: Texture, zIndex: number, yOffset = 0): void {
    this.groundNormalSprite = new Sprite(texture);
    this.groundNormalSprite.x = this.x;
    this.groundNormalSprite.y = this.y + yOffset;
    this.groundNormalSprite.zIndex = zIndex;
  }

  /**
   * Apre un vano in fondo alla massa, alto `height`: per la cella sopra una porta, da cui si vede il pavimento e non la
   * cima del muro. Ai lati restano due strisce larghe `side`, dietro gli stipiti e gli angoli di un arco.
   */
  cutMassDoorway(height: number, side: number): void {
    const slice = (s: Sprite, x: number, y: number, w: number, h: number): Sprite => {
      const f = s.texture.frame;
      const out = new Sprite(new Texture({ source: s.texture.source, frame: new Rectangle(f.x + x, f.y + y, w, h) }));
      out.position.set(s.x + x, s.y + y);
      out.zIndex = s.zIndex;
      return out;
    };
    const cut = (s: Sprite | null, extra: Sprite[]): void => {
      if (!s) return;
      const { width, height: full } = s.texture.frame;
      const y = full - height;
      extra.push(slice(s, 0, y, side, height), slice(s, width - side, y, side, height));
      s.texture = slice(s, 0, 0, width, y).texture;
    };
    const mass: Sprite[] = [];
    cut(this.groundSprite, mass);
    for (const s of [...this._massFadeSprites]) cut(s, mass);
    for (const s of mass) segnaPiede(s, this.centerY, "cima");
    this._massFadeSprites.push(...mass);
    cut(this.groundNormalSprite, this._massNormalSlices);
  }

  setGroundSpecularSprite(texture: Texture, zIndex: number, yOffset = 0): void {
    this.groundSpecularSprite = new Sprite(texture);
    this.groundSpecularSprite.x = this.x;
    this.groundSpecularSprite.y = this.y + yOffset;
    this.groundSpecularSprite.zIndex = zIndex;
  }

  initializeWalls(
    data: CellData,
    config: LevelConfig,
    customization: LevelCustomization,
  ): void {
    const directions: [LinkDirection, WallTypes][] = [
      [LinkDirection.NorthLink, data.top],
      [LinkDirection.EastLink, data.right],
      [LinkDirection.SouthLink, data.bottom],
      [LinkDirection.WestLink, data.left],
    ];

    for (const [dir, wallType] of directions) {
      if (wallType === WallTypes.Niente) continue;

      // Cosa fa il muro (blocca, è l'ingresso, è l'uscita) non dipende dal disegno: un'ambientazione che non ha
      // ancora l'immagine di un pezzo lo lascia invisibile, non aperto né senza partenza. WARNING: l'uscita si apre
      // con la chiave solo se è disegnata (GameGrid.openExitPassage cerca il portone), quindi ogni ambientazione
      // usata da un livello deve avere `wall_uscita_closed`.
      this._applyWallPassability(dir, wallType);
      const wall = createWall(
        wallType,
        dir,
        this.x,
        this.y,
        config,
        customization,
      );
      if (wall) this.walls.set(dir, wall);
    }
  }

  private _applyWallPassability(dir: LinkDirection, wallType: WallTypes): void {
    const blocking = wallType !== WallTypes.Niente;
    const destroyable = isFragileWall(wallType);
    const isEntrance = wallType === WallTypes.Ingresso;
    const isExit = wallType === WallTypes.Uscita;

    if (isEntrance) this.isEntrance = true;
    if (isExit) this.isExit = true;

    switch (dir) {
      case LinkDirection.NorthLink:
        this.northPassable = !blocking;
        this.northDestroyable = destroyable;
        break;
      case LinkDirection.EastLink:
        this.eastPassable = !blocking;
        this.eastDestroyable = destroyable;
        break;
      case LinkDirection.SouthLink:
        this.southPassable = !blocking;
        this.southDestroyable = destroyable;
        break;
      case LinkDirection.WestLink:
        this.westPassable = !blocking;
        this.westDestroyable = destroyable;
        break;
    }
  }

  /**
   * Mette il terreno della cella nel suo strato. Gli sprite con zIndex >= 1 (la massa dei muri, coi suoi veli)
   * vanno in objectsContainer, così si ordinano con muri e pilastri; il terreno vero va in groundContainer, che si
   * disegna a parte per la passata della luce.
   */
  addToContainer(
    groundContainer: Container,
    objectsContainer: Container,
    groundNormalContainer: Container,
    objectsNormalContainer: Container,
    groundSpecularContainer: Container,
  ): void {
    this._groundContainer = groundContainer;
    if (this.groundSprite) {
      if (this.groundSprite.zIndex >= 1) {
        objectsContainer.addChild(this.groundSprite, ...this._massFadeSprites);
        const normals = this.groundNormalSprite ? [this.groundNormalSprite, ...this._massNormalSlices] : this._massNormalSlices;
        if (normals.length > 0) objectsNormalContainer.addChild(...normals);
        segnaMuro({ x: this.centerX, y: this.centerY - CELL_SIZE }, this.groundSprite, ...this._massFadeSprites, ...normals);
      } else {
        groundContainer.addChild(this.groundSprite);
        if (this.groundNormalSprite)
          groundNormalContainer.addChild(this.groundNormalSprite);
        if (this.groundSpecularSprite)
          groundSpecularContainer.addChild(this.groundSpecularSprite);
      }
    }
  }

  updateWalls(deltaMS: number): void {
    for (const wall of this.walls.values()) wall.update(deltaMS);
  }
}

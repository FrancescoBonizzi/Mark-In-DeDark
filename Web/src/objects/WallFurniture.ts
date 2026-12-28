import { Container, Sprite, Texture } from "pixi.js";
import { CELL_SIZE, GameCell } from "../grid/GameCell";
import { zForCharacter } from "../grid/ZIndexCalculator";
import { segnaMuro, segnaPiede } from "../lighting/piedi";
import { createNormalTwin } from "./normalTwin";

/** Unità di mondo per pixel di gioco a grana fine. */
const UNITA_PER_PIXEL = 8 / 3;
/**
 * La base dell'arredo, in pixel di gioco sotto il bordo alto della cella. Il muro sopra arriva a 36 (il suo piede è
 * al centro della cella) e Mark ha i piedi a 60: a 48 l'arredo sta davanti al muro e ai muri laterali della cella
 * (che arrivano a 18 nell'ordine di disegno) e dietro a chi ci passa davanti.
 */
const BASE = 48;
/** I piedi di personaggi e oggetti stanno 24 pixel sotto il punto da cui prendono la z (`Character.ts`). */
const PIEDI = 24;

/**
 * Un arredo a muro (scarpiera, panca): appoggiato al muro sopra la cella, alto fino alla cima del muro, ci si passa
 * davanti. Dove può stare lo dice `grid/wallFurniture.ts`. Lo sprite ha la base sull'ultima riga.
 */
export class WallFurniture {
  private readonly _container: Container;
  private readonly _sprite: Sprite;
  private readonly _normalSprite: Sprite;

  constructor(texture: Texture, normalTexture: Texture, gameCell: GameCell, container: Container, normalContainer: Container) {
    this._container = container;
    this._sprite = new Sprite(texture);
    this._sprite.anchor.set(0.5, 1);
    this._sprite.x = gameCell.centerX;
    this._sprite.y = gameCell.y + BASE * UNITA_PER_PIXEL;
    this._sprite.zIndex = zForCharacter(this._sprite.y - PIEDI * UNITA_PER_PIXEL);
    // Ancorato alla base: poggia dove finisce lo sprite.
    segnaPiede(this._sprite, this._sprite.y);
    container.addChild(this._sprite);
    this._normalSprite = createNormalTwin(this._sprite, normalTexture, normalContainer);
    segnaMuro({ x: gameCell.centerX, y: gameCell.centerY - CELL_SIZE }, this._sprite, this._normalSprite);
  }

  destroy(): void {
    this._container.removeChild(this._sprite);
    this._sprite.destroy();
    this._normalSprite.destroy();
  }
}

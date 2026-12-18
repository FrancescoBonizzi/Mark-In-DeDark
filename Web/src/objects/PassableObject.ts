import { Container, Sprite, Texture } from "pixi.js";
import { GameCell } from "../grid/GameCell";
import { zForCharacter } from "../grid/ZIndexCalculator";
import { createNormalTwin } from "./normalTwin";

export class PassableObject {
  protected readonly _container: Container;
  protected readonly _sprite: Sprite;
  private readonly _normalSprite: Sprite;

  constructor(texture: Texture, normalTexture: Texture, gameCell: GameCell, container: Container, normalContainer: Container) {
    this._container = container;
    this._sprite = new Sprite(texture);
    this._sprite.anchor.set(0.5);
    this._sprite.x = gameCell.centerX;
    this._sprite.y = gameCell.centerY;
    // Un soffio sotto chi sta nella stessa cella: con la stessa z, un mucchio di scarpe copriva Mark fermo sopra.
    this._sprite.zIndex = zForCharacter(gameCell.centerY) - 0.0001;
    container.addChild(this._sprite);
    this._normalSprite = createNormalTwin(this._sprite, normalTexture, normalContainer);
  }

  destroy(): void {
    this._container.removeChild(this._sprite);
    this._sprite.destroy();
    this._normalSprite.destroy();
  }
}

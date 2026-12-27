import { Container, Sprite, Texture } from "pixi.js";
import { LinkDirection } from "../grid/enums";
import { CELL_SIZE, GameCell } from "../grid/GameCell";
import { zForCharacter, zForPillar } from "../grid/ZIndexCalculator";
import { segnaPiede } from "../lighting/piedi";
import { FEET_BELOW_CENTER } from "../world/pixelGrid";
import { createNormalTwin } from "./normalTwin";

/**
 * Ci si cammina sopra: sta sotto chiunque passi dalla cella, anche a chi scende da nord, o gli coprirebbe le gambe.
 * Con un muro a nord nessuno scende da lì, e basta stare davanti alla sua faccia e ai suoi pilastri.
 */
function flatOnFloorZ(gameCell: GameCell): number {
  const nord = gameCell.centerY - CELL_SIZE;
  return gameCell.links.get(LinkDirection.NorthLink) ? zForCharacter(nord) - 0.0001 : zForPillar(nord) + 0.0001;
}

export class PassableObject {
  protected readonly _container: Container;
  protected readonly _sprite: Sprite;
  private readonly _normalSprite: Sprite;

  constructor(texture: Texture, normalTexture: Texture, gameCell: GameCell, container: Container, normalContainer: Container,
    zIndex = flatOnFloorZ(gameCell)) {
    this._container = container;
    this._sprite = new Sprite(texture);
    this._sprite.anchor.set(0.5);
    this._sprite.x = gameCell.centerX;
    this._sprite.y = gameCell.centerY;
    this._sprite.zIndex = zIndex;
    segnaPiede(this._sprite, gameCell.centerY + FEET_BELOW_CENTER);
    container.addChild(this._sprite);
    this._normalSprite = createNormalTwin(this._sprite, normalTexture, normalContainer);
  }

  destroy(): void {
    this._container.removeChild(this._sprite);
    this._sprite.destroy();
    this._normalSprite.destroy();
  }
}

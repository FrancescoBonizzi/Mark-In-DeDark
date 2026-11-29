import { Container, Texture } from "pixi.js";
import { GameCell } from "../grid/GameCell";
import { PassableObject } from "./PassableObject";

export class UnpassableObject extends PassableObject {
  constructor(texture: Texture, normalTexture: Texture, gameCell: GameCell, container: Container, normalContainer: Container) {
    gameCell.isUnwalkable = true;
    super(texture, normalTexture, gameCell, container, normalContainer);
  }
}

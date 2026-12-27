import { Container, Texture } from "pixi.js";
import { GameCell } from "../grid/GameCell";
import { zForCharacter } from "../grid/ZIndexCalculator";
import { PassableObject } from "./PassableObject";

export class UnpassableObject extends PassableObject {
  constructor(texture: Texture, normalTexture: Texture, gameCell: GameCell, container: Container, normalContainer: Container) {
    gameCell.isUnwalkable = true;
    // In piedi, più alto di Mark: copre chi gli passa dietro.
    super(texture, normalTexture, gameCell, container, normalContainer, zForCharacter(gameCell.centerY));
  }
}

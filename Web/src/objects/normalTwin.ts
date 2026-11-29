import type { Container, Sprite, Texture } from "pixi.js";
import { Sprite as PixiSprite } from "pixi.js";

/**
 * Sprite della normal map gemello di `sprite`: stessa posizione, anchor e zIndex, nel container delle normal
 * degli oggetti. Senza, nel punto dell'oggetto la luce userebbe la normal del muro dietro e ne disegnerebbe i
 * mattoni sopra l'oggetto. Chi muove o sfuma lo sprite aggiorna anche il gemello.
 */
export function createNormalTwin(sprite: Sprite, normalTexture: Texture, normalContainer: Container): Sprite {
  const twin = new PixiSprite(normalTexture);
  twin.anchor.copyFrom(sprite.anchor);
  twin.position.copyFrom(sprite.position);
  twin.zIndex = sprite.zIndex;
  normalContainer.addChild(twin);
  return twin;
}

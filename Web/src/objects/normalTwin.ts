import { Sprite, type Container, type Texture } from "pixi.js";

/**
 * Sprite della normal map gemello di `sprite`: stessa posizione, anchor e zIndex, nel container delle normal
 * degli oggetti. Senza, nel punto dell'oggetto la luce userebbe la normal del muro dietro e ne disegnerebbe i
 * mattoni sopra l'oggetto. Un oggetto che si muove o sfuma chiama syncNormalTwin dopo ogni cambio.
 */
export function createNormalTwin(sprite: Sprite, normalTexture: Texture, normalContainer: Container): Sprite {
  const twin = new Sprite(normalTexture);
  twin.anchor.copyFrom(sprite.anchor);
  twin.position.copyFrom(sprite.position);
  twin.zIndex = sprite.zIndex;
  normalContainer.addChild(twin);
  return twin;
}

/** Riporta sul gemello posizione e trasparenza dello sprite. */
export function syncNormalTwin(sprite: Sprite, twin: Sprite): void {
  twin.position.copyFrom(sprite.position);
  twin.alpha = sprite.alpha;
}

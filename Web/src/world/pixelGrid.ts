import type { Container, Sprite } from "pixi.js";

/**
 * Area visibile in pixel di gioco. La porzione di mondo resta quella di sempre, 2560×1440 unità: un pixel di
 * gioco vale quindi 2560/960 = 8/3 di unità. Gli asset rifatti per questa grana stanno nell'atlas `fine` (scala
 * 0.375 = 3/8); quelli ancora alla grana di 640×360 nell'atlas `pixel` (scala 0.25), con pixel da 4 unità.
 */
export const GAME_PIXELS_W = 960;
export const GAME_PIXELS_H = 540;
/** Un pixel di gioco in unità di mondo. */
export const GAME_PIXEL_UNITS = 8 / 3;
/** I piedi stanno 24 pixel di gioco sotto il centro della tela di ogni personaggio (CLAUDE.md, Sprite e atlas). */
export const FEET_BELOW_CENTER = 24 * GAME_PIXEL_UNITS;
/**
 * Canvas logica e RenderTexture della luce: due pixel per pixel di gioco, così lo zoom della camera resta un
 * rapporto semplice (3/4) e la luce resta liscia anche dove il backing store è piccolo.
 */
export const RENDER_W = GAME_PIXELS_W * 2;
export const RENDER_H = GAME_PIXELS_H * 2;

/** Il multiplo di un pixel di gioco più vicino. */
export function toGamePixel(v: number): number {
  return Math.round(v / GAME_PIXEL_UNITS) * GAME_PIXEL_UNITS;
}

/**
 * Galleggiamento degli oggetti da raccogliere: sale fino a `pixels` pixel di gioco e torna giù seguendo un
 * seno di `phase` (radianti), un pixel intero alla volta. Cambiare misura deformerebbe la pixel art;
 * spostarsi di pixel interi no.
 */
export function floatOffset(phase: number, pixels = 1): number {
  return -Math.round(((Math.sin(phase) + 1) / 2) * pixels) * GAME_PIXEL_UNITS;
}

function isSprite(c: Container): c is Sprite {
  return "texture" in c && "anchor" in c;
}

/**
 * Posizione da disegnare perché l'angolo in alto a sinistra dello sprite cada su un pixel di gioco.
 * Arrotondare il centro non basta: con anchor 0,5 e una misura dispari il bordo resterebbe a mezzo pixel.
 * Vale per scale intere e rotazioni a multipli di 90°, le sole che la pixel art regge.
 */
export function snappedSpritePosition(sprite: Sprite): { x: number; y: number } {
  let w = sprite.texture.orig.width * Math.abs(sprite.scale.x);
  let h = sprite.texture.orig.height * Math.abs(sprite.scale.y);
  if (Math.round(sprite.rotation / (Math.PI / 2)) % 2 !== 0) [w, h] = [h, w];
  const offX = sprite.anchor.x * w;
  const offY = sprite.anchor.y * h;
  return { x: toGamePixel(sprite.x - offX) + offX, y: toGamePixel(sprite.y - offY) + offY };
}

/** Posizioni logiche salvate durante l'aggancio, insieme allo sprite a cui appartengono. */
export interface SnapSaved {
  children: Container[];
  xy: number[];
}

/**
 * Porta su pixel interi di gioco gli sprite figli di `container` e salva in `saved` le posizioni logiche, da
 * ridare con restoreSnappedChildren appena disegnato: la logica (collisioni, IA, animazioni) non vede mai
 * l'arrotondamento. Si salva lo sprite e non l'indice: un container con sortableChildren si riordina per
 * zIndex proprio durante il disegno.
 *
 * WARNING: vede solo i figli diretti che sono Sprite. Un Container annidato (o un effetto sullo stage che
 * non chiama toGamePixel) torna a mezzo pixel senza nessun avviso.
 */
export function snapChildren(container: Container, saved: SnapSaved): void {
  saved.children.length = 0;
  saved.xy.length = 0;
  for (const child of container.children) {
    if (!isSprite(child)) continue;
    saved.children.push(child);
    saved.xy.push(child.x, child.y);
    const p = snappedSpritePosition(child);
    child.x = p.x;
    child.y = p.y;
  }
}

export function restoreSnappedChildren(saved: SnapSaved): void {
  for (let i = 0; i < saved.children.length; i++) {
    saved.children[i]!.x = saved.xy[i * 2]!;
    saved.children[i]!.y = saved.xy[i * 2 + 1]!;
  }
}

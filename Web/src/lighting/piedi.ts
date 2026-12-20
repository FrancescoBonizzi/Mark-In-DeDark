import type { Container } from "pixi.js";

/**
 * Dove poggia sul pavimento ogni sprite del mondo, in unità di mondo (y). La luce di una sorgente arriva a uno sprite
 * solo se arriva a quel punto del pavimento: in tre quarti un pixel della faccia di un muro, o della testa di un
 * personaggio, sta sullo schermo più in alto del suo piede, sopra il pavimento che c'è dietro.
 *
 * Per un muro o un pilastro il piede sta dentro la sua sagoma d'ombra: lo vede ogni luce che arriva al muro, da
 * qualunque lato, e quale faccia si accende lo decidono le normal. Uno sprite senza piede (la massa dei muri, gli
 * oggetti bassi) prende la luce del pavimento su cui è disegnato.
 */
const piedi = new WeakMap<Container, number>();

export function segnaPiede(sprite: Container, yMondo: number): void {
  piedi.set(sprite, yMondo);
}

export function piedeDi(sprite: Container): number | undefined {
  return piedi.get(sprite);
}

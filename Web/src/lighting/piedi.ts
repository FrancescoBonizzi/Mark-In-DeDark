import type { Container, PointData, Texture } from "pixi.js";

/**
 * Dove poggia sul pavimento ogni sprite del mondo, in unità di mondo (y). La luce di una sorgente arriva a uno sprite
 * solo se arriva a quel punto del pavimento: in tre quarti un pixel della faccia di un muro, o della testa di un
 * personaggio, sta sullo schermo più in alto del suo piede, sopra il pavimento che c'è dietro.
 *
 * Per un muro o un pilastro il piede sta dentro la sua sagoma d'ombra: lo vede ogni luce che arriva al muro, da
 * qualunque lato, e quale faccia si accende lo decidono le normal. Uno sprite senza piede (la massa dei muri, gli
 * oggetti bassi) prende la luce del pavimento su cui è disegnato.
 */
const piedi = new WeakMap<Container, Piede>();

/**
 * Come la luce arriva allo sprite:
 * - `piede`: sul piano dello schermo, come sempre, tagliata dalle ombre al piede (personaggi, oggetti);
 * - `altezza`: in tre dimensioni, ogni pixel alla sua altezza sopra il piede e la fiamma alla sua sopra il pavimento.
 *   Solo per chi ha le normal strutturali (x est, y sud, z cielo: `pulisci-immagini.py luce`), cioè muri e pilastri:
 *   una cima più alta della fiamma resta buia, e una faccia con la luce dietro anche;
 * - `cima`: tutto lo sprite sta all'altezza della cima dei muri (la massa attorno alle stanze, i muri est e ovest, che
 *   si vedono solo dall'alto), più in alto di ogni fiamma: le luci non lo illuminano, resta la luce di fondo;
 * - `terra`: come chi non ha piede, ma la nebbia sa quanto è alto e ne copre solo la base (candela posata, pacchi, chiave).
 */
export type ComeLaLuce = "piede" | "altezza" | "cima" | "terra";

export interface Piede {
  /** y di mondo del punto del pavimento su cui poggia. */
  y: number;
  luce: ComeLaLuce;
}

export function segnaPiede(sprite: Container, yMondo: number, luce: ComeLaLuce = "piede"): void {
  piedi.set(sprite, { y: yMondo, luce });
}

/** Chi nell'acqua non si specchia com'è: al suo posto si vede questa immagine, coi piedi sulla stessa riga. */
const riflessi = new WeakMap<Container, Texture>();

export function segnaRiflesso(sprite: Container, texture: Texture): void {
  riflessi.set(sprite, texture);
}

export function riflessoDi(sprite: Container): Texture | undefined {
  return riflessi.get(sprite);
}

/** Muri, massa e ciò che ci sta appeso, ognuno con la sua normal: si aprono attorno a Mark quando gli passano davanti (`ShadowSystem`). */
const muri = new WeakMap<Container, PointData>();

/** `coperto`: il centro, in unità di mondo, del pavimento a nord che il pezzo nasconde. Il muro si apre solo se lì si cammina. */
export function segnaMuro(coperto: PointData, ...sprites: Container[]): void {
  for (const s of sprites) muri.set(s, coperto);
}

export function copertoDaMuro(sprite: Container): PointData | undefined {
  return muri.get(sprite);
}

export function piedeDi(sprite: Container): Piede | undefined {
  return piedi.get(sprite);
}

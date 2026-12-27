import type { NormalMapMesh } from "./NormalMapMesh";

/**
 * Verso il sole, in coordinate di schermo (x est, y sud, z cielo): sole del mattino, a sinistra e un poco davanti. Da dietro lascerebbe al buio le
 * facce di siepi e cancelli, che sono quasi tutto ciò che si vede.
 */
const TO_SUN = { x: -0.61, y: 0.24, z: 0.75 } as const;
/** Con l'azzurro del cielo (`normalMapAmbienceColor`) fa la luce piena. */
const COLOR = { r: 1, g: 0.82, b: 0.38 } as const;
const STRENGTH = 1.4;
/** NormalMapMesh ha solo luci puntiformi: a questa distanza (pixel) i raggi sono paralleli e l'attenuazione è 1 ovunque. */
const DISTANCE = 1e5;

/**
 * Fa di `light` la luce del sole, uguale ovunque. Non fa ombre: sull'erba mossa dal vento sfarfallavano, e di giorno la scena si legge senza (scelta di
 * Francesco).
 */
export function shineSunOn(light: NormalMapMesh): void {
  light.setAmbientColor({ r: 0, g: 0, b: 0 });
  light.setLight(TO_SUN.x * DISTANCE, TO_SUN.y * DISTANCE, TO_SUN.z * DISTANCE, COLOR, DISTANCE * DISTANCE, STRENGTH);
  light.setLightKind(null, true);
  light.setShadowMask(null);
  light.setLightFloor(null);
}

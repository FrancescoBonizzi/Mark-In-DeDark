export interface CollisionOffset {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LevelCustomization {
  wallFixedVerticalOffset: CollisionOffset;
  wallFixedHorizontalOffset: CollisionOffset;
  pillarOffset: CollisionOffset;
  /** Lightmap ambient colour (hex): 0x686868 all'aperto (ambientazioni 1 e 2), 0x000000 negli interni. */
  penumbraAmbientColor: number;
  /** Lightmap ambient opacity (0–1). */
  penumbraAmbientAlpha: number;
  /** Ambient colour for the normal map pass (0–1 per channel). */
  normalMapAmbienceColor: { r: number; g: number; b: number };
  /** Scale of the glow sprite used for specular lightmask and lightmap additional glow. */
  glowScale: number;
  /** Whether the level should render the snowfall overlay. */
  isSnowing: boolean;
  /** Il giardino e il cortile: musica, cancelli di ferro all'ingresso. */
  isOutdoors: boolean;
  /** Splende il sole (`lighting/Sunlight.ts`): la candela di Mark non illumina e non fa ombra. */
  isDaylight: boolean;
  /** Quanto il pavimento specchia chi ci sta sopra (0–1), dove la sua specular dice che è lucido. */
  floorPolish: number;
}

/** Marmo dell'atrio, piastrelle della forgia, pietra incerata del deposito. Il parquet della galleria è lucido ma non specchia. */
const POLISHED_FLOORS: ReadonlySet<number> = new Set([3, 5, 7]);

/**
 * La personalizzazione segue l'ambientazione del livello, non il suo numero: all'aperto, il giardino (ambientazione 1)
 * e il cortile del castello (2), ci sono neve, luce grigia della luna, alone doppio e pilastri piccoli; nel giardino cresciuto
 * (9) è giorno, e il fondo è l'azzurro del cielo che resta nelle ombre; gli interni sono al buio totale. Decisa dal
 * numero del livello, la neve cadrebbe anche nell'anteprima dell'editor di qualunque ambientazione.
 */
export function createLevelCustomization(ambientazioneId: number): LevelCustomization {
  const defaultPillar: CollisionOffset = { x: 16, y: 144, w: 48, h: 32 };
  const smallPillar: CollisionOffset = { x: 22, y: 144, w: 40, h: 24 };
  const isDaylight = ambientazioneId === 9;
  const isSnowing = ambientazioneId === 1 || ambientazioneId === 2;
  const isOutdoors = isSnowing || isDaylight;

  return {
    wallFixedVerticalOffset: { x: 12, y: 96, w: 40, h: 192 },
    wallFixedHorizontalOffset: { x: 0, y: 136, w: 192, h: 32 },
    pillarOffset: isOutdoors ? smallPillar : defaultPillar,
    penumbraAmbientColor: isDaylight ? 0xffffff : isSnowing ? 0x686868 : 0x000000,
    penumbraAmbientAlpha: 1.0,
    normalMapAmbienceColor: isDaylight ? { r: 0.42, g: 0.52, b: 0.72 } : isSnowing ? { r: 0.11, g: 0.1, b: 0.22 } : { r: 0, g: 0, b: 0 },
    glowScale: isOutdoors ? 2.0 : 1.0,
    isSnowing,
    isOutdoors,
    isDaylight,
    floorPolish: POLISHED_FLOORS.has(ambientazioneId) ? 0.55 : 0,
  };
}

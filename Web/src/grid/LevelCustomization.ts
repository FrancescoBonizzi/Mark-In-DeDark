export interface CollisionOffset {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Task 1 parity: keep per-level ambient and glow parameters equivalent to C# LevelCustomizations.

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
  /** Scale of the glow sprite used for specular lightmask and lightmap additional glow (C# GlowScale). */
  glowScale: number;
  /** Whether the level should render the snowfall overlay (C# IsSnowing). */
  isSnowing: boolean;
}

/**
 * La personalizzazione segue l'ambientazione del livello, non il suo numero: all'aperto, il giardino (ambientazione 1)
 * e il cortile del castello (2), ci sono neve, luce grigia della luna, alone doppio e pilastri piccoli; gli interni sono
 * al buio totale. Prima la decideva
 * `levelId <= 2` (C# LevelCustomizations), che dava la neve anche all'anteprima dell'editor di qualunque ambientazione.
 */
export function createLevelCustomization(ambientazioneId: number): LevelCustomization {
  const defaultPillar: CollisionOffset = { x: 16, y: 144, w: 48, h: 32 };
  const smallPillar: CollisionOffset = { x: 22, y: 144, w: 40, h: 24 };
  const garden = ambientazioneId === 1 || ambientazioneId === 2;

  return {
    wallFixedVerticalOffset: { x: 12, y: 96, w: 40, h: 192 },
    wallFixedHorizontalOffset: { x: 0, y: 136, w: 192, h: 32 },
    pillarOffset: garden ? smallPillar : defaultPillar,
    penumbraAmbientColor: garden ? 0x686868 : 0x000000,
    penumbraAmbientAlpha: 1.0,
    normalMapAmbienceColor: garden ? { r: 0.11, g: 0.1, b: 0.22 } : { r: 0, g: 0, b: 0 },
    glowScale: garden ? 2.0 : 1.0,
    isSnowing: garden,
  };
}

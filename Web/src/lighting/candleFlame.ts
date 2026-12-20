/**
 * La fiamma di una candela: quella che Mark tiene in mano e quella che posa a terra sono la stessa candela, con la
 * stessa fiamma disegnata (`pulisci-immagini.py candela`), quindi fanno la stessa luce. Cambia solo da dove la fanno
 * (l'altezza e il punto da cui illuminano sprite e muri), che sta in chi la regge.
 */
export const CANDLE_FLAME = {
  // Fiamma di candela resa leggibile: circa 3500 K e 3200 K invece dei 1900 K veri, che colorerebbero tutto.
  color1: 0xffc489,
  color2: 0xffbb78,
  radius: 1200,
  distanceSquared: 9_156, // C# 20_600 × (2/3)²
  flicker: 0.08,
  // Su sprite e muri a metà intensità: a piena, una fiamma così vicina brucia di bianco ciò che le sta attaccato (il
  // viso di Mark, la cera della candela posata) e lascia il resto al buio.
  wallOpacityFactor: 0.5,
} as const;

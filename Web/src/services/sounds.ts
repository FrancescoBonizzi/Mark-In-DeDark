import { SOUND_FILES } from "../generatedSounds";

export type SoundName = keyof typeof SOUND_FILES;

export interface SoundSettings {
  /** Da 0 a 1. I file escono dal generatore con la stessa sonorità: il missaggio è tutto qui. */
  volume: number;
  /** Suono di menu e pagine: la pausa non lo ferma, e uscire dalla partita non lo tronca. */
  isUi?: boolean;
}

/** Tutti i suoni del gioco. Li genera `strumenti/genera-suoni.py`; qui si decide quanto si sente ognuno. */
export const SOUNDS: Record<SoundName, SoundSettings> = {
  // Mark. I suoi passi si sentono sempre, quindi stanno sotto a tutto il resto.
  stepSnow: { volume: 0.22 },
  stepStone: { volume: 0.2 },
  candlePickup: { volume: 0.5 },
  candlePlace: { volume: 0.55 },
  candleEmpty: { volume: 0.4 },
  candleDying: { volume: 0.4 },
  candleOut: { volume: 0.6 },
  keyPickup: { volume: 0.65 },
  memoryFound: { volume: 0.6 },
  lockedDoor: { volume: 0.5 },
  markCaught: { volume: 0.7 },
  markDeath: { volume: 0.7 },
  gameOver: { volume: 0.55 },
  fall: { volume: 0.7 },

  // Porte, trappole, muri
  gateCreak: { volume: 0.4 },
  gateSlam: { volume: 0.55 },
  gateOpen: { volume: 0.55 },
  doorCreak: { volume: 0.4 },
  doorSlam: { volume: 0.65 },
  doorOpen: { volume: 0.6 },
  lanternsLit: { volume: 0.55 },
  chainsFall: { volume: 0.55 },
  trapCrack: { volume: 0.6 },
  trapCollapse: { volume: 0.8 },
  wallBreak: { volume: 0.95 },

  // Mostri: al volume di quando sono addosso a Mark, poi calano con la distanza.
  zombieStep: { volume: 0.35 },
  zombieMoan: { volume: 0.45 },
  skeletonStep: { volume: 0.32 },
  skeletonSeesYou: { volume: 0.85 },
  skeletonLost: { volume: 0.45 },
  taurusStep: { volume: 0.55 },
  taurusCharge: { volume: 0.85 },
  taurusImpact: { volume: 0.85 },
  goblinStep: { volume: 0.35 },
  goblinVoice: { volume: 0.4 },
  ghostLoop: { volume: 0.45 },
  ghostFollows: { volume: 0.7 },
  strike: { volume: 0.6 },

  // Luoghi
  brazierLoop: { volume: 0.22 },
  windLoop: { volume: 0.2 },
  castleLoop: { volume: 0.16 },
  wombLoop: { volume: 0.24 },
  castleFar: { volume: 0.22 },

  // Menu e pagine
  menuMove: { volume: 0.25, isUi: true },
  menuSelect: { volume: 0.4, isUi: true },
  menuBack: { volume: 0.4, isUi: true },
  diaryOpen: { volume: 0.4, isUi: true },
  diaryClose: { volume: 0.4, isUi: true },
  textAppears: { volume: 0.12 },
};

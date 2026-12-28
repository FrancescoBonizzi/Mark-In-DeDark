import { SOUND_FILES } from "../generatedSounds";

export type SoundName = keyof typeof SOUND_FILES;

export interface SoundSettings {
  /** Uno dei livelli qui sotto. */
  volume: number;
  /** Suono di menu e pagine: la pausa non lo ferma, e uscire dalla partita non lo tronca. */
  isUi?: boolean;
  /** Il luogo, non chi lo abita: continua mentre la telecamera mostra l'uscita. */
  isAmbient?: boolean;
}

/**
 * I livelli del missaggio, circa 4 dB uno dall'altro; la musica sta appena sotto l'ultimo. I file escono dal generatore con la stessa sonorità, quindi due suoni
 * dello stesso livello si sentono uguali: un suono fuori posto cambia livello, non prende un numero suo.
 */
const WARNING = 0.6; // pericolo, o qualcosa di grosso
const EVENT = 0.38; // è successo qualcosa
const DETAIL = 0.24; // gesti piccoli e passi dei mostri
const BACKGROUND = 0.15; // ciò che si sente di continuo
const MUSIC = 0.13;
const AMBIENCE = 0.06; // sotto la musica: si nota quando smette

/** Tutti i suoni del gioco. Li genera `strumenti/genera-suoni.py`; qui si decide quanto si sente ognuno. */
export const SOUNDS: Record<SoundName, SoundSettings> = {
  // Mark
  stepSnow: { volume: BACKGROUND },
  stepStone: { volume: BACKGROUND },
  stepGrass: { volume: BACKGROUND },
  // Un poco sopra la pietra: entrando in una pozza deve spiccare.
  stepPuddle: { volume: 1.15 * BACKGROUND },
  stepFlesh: { volume: BACKGROUND },
  candlePickup: { volume: DETAIL },
  candlePlace: { volume: DETAIL },
  candleEmpty: { volume: DETAIL },
  candleDying: { volume: DETAIL },
  candleOut: { volume: EVENT },
  keyPickup: { volume: EVENT },
  memoryFound: { volume: EVENT },
  lockedDoor: { volume: EVENT },
  markCaught: { volume: WARNING },
  markDeath: { volume: WARNING },
  gameOver: { volume: EVENT },
  fall: { volume: WARNING },

  // Porte, trappole, muri
  gateCreak: { volume: DETAIL },
  gateSlam: { volume: EVENT },
  gateOpen: { volume: EVENT },
  doorCreak: { volume: DETAIL },
  doorSlam: { volume: EVENT },
  doorOpen: { volume: EVENT },
  ribsCreak: { volume: DETAIL },
  ribsSlam: { volume: EVENT },
  leadOpen: { volume: EVENT },
  lanternsLit: { volume: EVENT },
  chainsFall: { volume: EVENT },
  trapCrack: { volume: WARNING },
  trapCollapse: { volume: WARNING },
  wallBreak: { volume: WARNING },
  gardenWindLoop: { volume: AMBIENCE, isAmbient: true },
  birdCall: { volume: BACKGROUND, isAmbient: true },
  wallCandleCatch: { volume: AMBIENCE },
  waterDrop: { volume: BACKGROUND, isAmbient: true },
  heartbeat: { volume: EVENT, isAmbient: true },

  // Mostri: è il volume di quando sono addosso a Mark, poi cala con la distanza.
  zombieStep: { volume: DETAIL },
  zombieMoan: { volume: WARNING },
  skeletonStep: { volume: DETAIL },
  skeletonSeesYou: { volume: WARNING },
  skeletonLost: { volume: EVENT },
  taurusStep: { volume: EVENT },
  taurusCharge: { volume: WARNING },
  taurusImpact: { volume: WARNING },
  goblinStep: { volume: DETAIL },
  goblinVoice: { volume: WARNING },
  ghostLoop: { volume: EVENT },
  ghostFollows: { volume: WARNING },
  strike: { volume: EVENT },

  // Musica, nei livelli all'aperto (`LevelMusic`)
  musicTheme: { volume: MUSIC },
  musicEnding: { volume: MUSIC },

  // Menu e pagine
  menuMove: { volume: BACKGROUND, isUi: true },
  menuSelect: { volume: DETAIL, isUi: true },
  menuBack: { volume: DETAIL, isUi: true },
  diaryOpen: { volume: DETAIL, isUi: true },
  diaryClose: { volume: DETAIL, isUi: true },
  textAppears: { volume: BACKGROUND },
};

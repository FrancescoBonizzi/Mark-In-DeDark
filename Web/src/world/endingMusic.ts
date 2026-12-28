import { SoundManagerInstance } from "../services/SoundInstance";
import type { SoundName } from "../services/sounds";
import type { LevelMusic } from "./LevelMusic";

/**
 * La musica dell'ultimo livello continua nella pagina di fine gioco, dove la partita che la faceva suonare non c'è più. Passa
 * di qui solo aprendo quella pagina: chi lascia il livello in un altro modo la sente sfumare come sempre.
 */
let music: LevelMusic | null = null;
let timer = 0;

export function continueInEnding(levelMusic: LevelMusic): void {
  music = levelMusic;
  // Nella pagina non c'è un ciclo di gioco: a pezzo finito il seguente parte da qui.
  timer = window.setInterval(() => {
    if (!document.hidden) music?.update();
  }, 250);
  document.addEventListener("visibilitychange", onVisibilityChange);
}

/** I pezzi da lasciare suonare mentre la partita si smonta. */
export function endingPieces(): readonly SoundName[] {
  return music?.pieces ?? [];
}

/** Lasciata la pagina finale, sfuma. */
export function leaveEnding(): void {
  if (!music) return;
  clearInterval(timer);
  document.removeEventListener("visibilitychange", onVisibilityChange);
  music.fadeOut();
  music = null;
}

function onVisibilityChange(): void {
  if (document.hidden) SoundManagerInstance.pauseAll();
  else SoundManagerInstance.resumeAll();
}

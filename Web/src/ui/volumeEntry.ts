import { unlockHowler } from "../services/AudioUnlocker";
import { SoundManagerInstance } from "../services/SoundInstance";
import { MAX_VOLUME } from "../services/SoundManager";

/**
 * La voce del volume, uguale in pausa e nel menu: ← e → tolgono e aggiungono una tacca, un clic su una tacca la sceglie.
 * Invio ne aggiunge una e dal massimo torna a zero, così la voce risponde anche a chi preme il tasto delle altre.
 */
export function volumeEntry(className: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = `${className} volume`;
  const notches = Array.from({ length: MAX_VOLUME }, () => document.createElement("i"));
  button.append("Volume", ...notches);

  const set = (volume: number) => {
    SoundManagerInstance.setVolume(volume);
    notches.forEach((n, i) => n.classList.toggle("volume__piena", i < SoundManagerInstance.volume));
    button.setAttribute("aria-label", `Volume: ${SoundManagerInstance.volume} di ${MAX_VOLUME}`);
  };
  set(SoundManagerInstance.volume);

  button.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    set(SoundManagerInstance.volume + (e.key === "ArrowRight" ? 1 : -1));
    SoundManagerInstance.play("menuMove");
  });
  button.addEventListener("click", (e) => {
    // Prima di tutto: Safari accende l'audio solo dentro il gesto.
    void unlockHowler();
    const { volume } = SoundManagerInstance;
    const notch = notches.indexOf(e.target as HTMLElement) + 1;
    // Sulla prima tacca, se è l'unica accesa, si spegne tutto: col mouse non c'è un altro modo di arrivare a zero.
    if (notch > 0) set(notch === 1 && volume === 1 ? 0 : notch);
    else set((volume + 1) % (MAX_VOLUME + 1));
  });
  return button;
}

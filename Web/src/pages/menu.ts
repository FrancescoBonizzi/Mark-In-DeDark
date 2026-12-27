import { AssetsRoot } from "../assets/constants";
import { unlockHowler } from "../services/AudioUnlocker";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
import { SoundManagerInstance } from "../services/SoundInstance";
import { menuLink, renderMenuScene } from "../ui/menuScene";
import router from "./router";

export function renderMenuPage(container: HTMLElement) {
  if (blockIfNoKeyboard(container)) return;

  renderMenuScene(container, {
    image: "castello",
    path: "/",
    content: `
<img class="scena__logo" src="${AssetsRoot}assets/images/menu/logo.webp" alt="Mark In DeDark" />
<nav class="scena__voci">
    ${menuLink("/levels", "Gioca")}
    <button class="voce" id="audio-button"></button>
    ${menuLink("/level-editor", "Editor dei livelli")}
</nav>`,
  });
  router.updatePageLinks();

  // Il browser accende l'audio al primo gesto, qualunque sia: il pulsante dice solo se i suoni sono voluti, come in pausa.
  const audioButton = container.querySelector<HTMLButtonElement>("#audio-button")!;
  const showState = () => {
    audioButton.textContent = SoundManagerInstance.isMuted ? "Accendi i suoni" : "Spegni i suoni";
  };
  showState();
  audioButton.addEventListener("click", () => {
    // Prima di tutto: Safari accende l'audio solo dentro il gesto.
    void unlockHowler();
    SoundManagerInstance.setMuted(!SoundManagerInstance.isMuted);
    showState();
  });
}

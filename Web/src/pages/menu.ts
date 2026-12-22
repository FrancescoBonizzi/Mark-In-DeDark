import { AssetsRoot } from "../assets/constants";
import { isAudioUnlocked, unlockHowler } from "../services/AudioUnlocker";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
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

  // Il browser accende l'audio solo dopo un gesto: qualunque tasto o clic basta, il pulsante lo dice a chi lo cerca.
  const audioButton = container.querySelector<HTMLButtonElement>("#audio-button")!;
  const showState = () => {
    audioButton.textContent = isAudioUnlocked() ? "Audio attivo" : "Attiva audio";
  };
  showState();
  audioButton.addEventListener("click", async () => {
    await unlockHowler();
    showState();
  });
}

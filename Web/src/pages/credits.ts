import { blockIfNoKeyboard } from "../services/DeviceGuard";
import { renderMenuScene } from "../ui/menuScene";
import router from "./router";

export function renderCreditsPage(container: HTMLElement) {
  if (blockIfNoKeyboard(container)) return;

  renderMenuScene(container, {
    image: "discesa",
    path: "/crediti",
    back: { path: "/", label: "menu" },
    isReading: true,
    content: `
<h1 class="scena__titolo">Crediti</h1>
<div class="scena__lettura" data-lettura tabindex="0">
    <h2>Gioco e codice</h2>
    <p>Francesco Bonizzi</p>
    <h2>Direzione artistica e grafica originale</h2>
    <p>Marco Oppici</p>
    <h2>Musica</h2>
    <p>Preludio in do diesis minore op. 3 n. 2<br>di Sergej Rachmaninov</p>
    <p>Pianoforte: Gonzalo e Roberto, FreePats</p>
    <h2>Registrazioni dei suoni</h2>
    <p>AntumDeluge, congusbongus, Darsycho, HaelDB, isaiah658, Kenney, NocturnalVanguard, qubodup, rubberduck, Zane Little Music</p>
    <h2>Carattere</h2>
    <p>VT323, di Peter Hull</p>
</div>`,
  });
  router.updatePageLinks();
}

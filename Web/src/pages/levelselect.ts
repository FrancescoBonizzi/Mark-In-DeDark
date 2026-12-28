import { LEVELS } from "../generatedLevelManifest";
import { CAMPAIGN_FOLDER } from "../assets/LevelLoader";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
import { levelToResume } from "../services/progress";
import { menuLink, renderMenuScene } from "../ui/menuScene";
import router from "./router";

export function renderLevelSelectPage(container: HTMLElement) {
  if (blockIfNoKeyboard(container)) return;

  renderMenuScene(container, {
    image: "discesa",
    path: "/levels",
    back: { path: "/", label: "menu" },
    startAt: `/game/${CAMPAIGN_FOLDER}/${levelToResume()}`,
    content: `
<h1 class="scena__titolo">Il Ventre del Padre</h1>
<nav class="scena__voci scena__voci--livelli">
    ${LEVELS.map((l) => menuLink(`/game/${CAMPAIGN_FOLDER}/${l.id}`, `<b>${l.id}</b>${l.name || `Livello ${l.id}`}`)).join("")}
</nav>`,
  });
  router.updatePageLinks();
}

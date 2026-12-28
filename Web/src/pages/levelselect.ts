import { LEVELS } from "../generatedLevelManifest";
import { CAMPAIGN_FOLDER } from "../assets/LevelLoader";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
import { levelToResume, reachedLevels } from "../services/progress";
import { menuLink, renderMenuScene } from "../ui/menuScene";
import router from "./router";

export function renderLevelSelectPage(container: HTMLElement) {
  if (blockIfNoKeyboard(container)) return;

  const reached = reachedLevels();
  renderMenuScene(container, {
    image: "discesa",
    path: "/levels",
    back: { path: "/", label: "menu" },
    startAt: `/game/${CAMPAIGN_FOLDER}/${levelToResume()}`,
    content: `
<h1 class="scena__titolo">La discesa</h1>
<nav class="scena__voci scena__voci--livelli">
    ${LEVELS.map((l) => menuLink(
    `/game/${CAMPAIGN_FOLDER}/${l.id}`,
    // I nomi anticipano i mostri e il finale: si leggono arrivandoci. Il livello si apre lo stesso.
    `<b>${l.id}</b>${reached.has(l.id) ? l.name : '<span class="voce__ignota">· · ·</span>'}`,
  )).join("")}
</nav>`,
  });
  router.updatePageLinks();
}

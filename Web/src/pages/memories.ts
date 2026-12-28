import { CAMPAIGN_FOLDER } from "../assets/LevelLoader";
import { LEVELS } from "../generatedLevelManifest";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
import { foundMemories, memoryKey, reachedLevels } from "../services/progress";
import { memoryElement } from "../ui/memoryText";
import { renderMenuScene } from "../ui/menuScene";
import router from "./router";

/** I nastrini raccolti, livello per livello. Quelli da trovare si vedono solo nei livelli già raggiunti. */
export function renderMemoriesPage(container: HTMLElement) {
  if (blockIfNoKeyboard(container)) return;

  const found = foundMemories(CAMPAIGN_FOLDER);
  const reached = reachedLevels();
  const levels = LEVELS.filter((l) => l.memories.length > 0 && reached.has(l.id));
  renderMenuScene(container, {
    image: "ombra",
    path: "/ricordi",
    back: { path: "/", label: "menu" },
    isReading: true,
    content: `
<h1 class="scena__titolo">Ricordi</h1>
<div class="scena__lettura" data-lettura tabindex="0">
    ${levels.map((l) => `
    <h2><b>${l.id}</b>${l.name}</h2>
    ${l.memories.map((m) => found.has(memoryKey(l.id, m.row, m.col))
      ? memoryElement("p", "scena__ricordo", m.text).outerHTML
      : '<p class="scena__ricordo scena__ricordo--manca">· · · · ·</p>').join("")}`).join("")}
</div>`,
  });
  router.updatePageLinks();
}

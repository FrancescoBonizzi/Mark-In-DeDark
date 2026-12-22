import { LEVEL_FOLDERS } from "../generatedLevelManifest";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
import { menuLink, renderMenuScene } from "../ui/menuScene";
import { folderTitle } from "./folderlevels";
import router from "./router";

export function renderLevelSelectPage(container: HTMLElement) {
  if (blockIfNoKeyboard(container)) return;

  // La storia per prima, poi le espansioni.
  const folders = [...LEVEL_FOLDERS].sort((a, b) => Number(b.folder === "default") - Number(a.folder === "default"));
  renderMenuScene(container, {
    image: "discesa",
    path: "/levels",
    back: { path: "/", label: "menu" },
    content: `
<h1 class="scena__titolo">Livelli</h1>
<nav class="scena__voci">
    ${folders.map((f) => menuLink(`/levels/${f.folder}`, folderTitle(f), `${f.levels.length} livelli`)).join("")}
</nav>`,
  });
  router.updatePageLinks();
}

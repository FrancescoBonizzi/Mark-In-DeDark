import { LEVEL_FOLDERS, type FolderManifest } from "../generatedLevelManifest";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
import { menuLink, renderMenuScene } from "../ui/menuScene";
import router from "./router";

/** La cartella `default` è la storia, che ha un titolo suo. */
export function folderTitle(manifest: FolderManifest): string {
  return manifest.folder === "default" ? "Il ventre del padre" : manifest.displayName;
}

export function renderFolderLevelsPage(container: HTMLElement, folder: string) {
  if (blockIfNoKeyboard(container)) return;

  const manifest = LEVEL_FOLDERS.find((f) => f.folder === folder);
  if (!manifest) {
    window.location.hash = "#/levels";
    return;
  }

  renderMenuScene(container, {
    image: "discesa",
    path: `/levels/${folder}`,
    back: { path: "/levels", label: "indietro" },
    content: `
<h1 class="scena__titolo">${folderTitle(manifest)}</h1>
<nav class="scena__voci scena__voci--livelli">
    ${manifest.levels.map((l) => menuLink(`/game/${folder}/${l.id}`, `<b>${l.id}</b>${l.name || `Livello ${l.id}`}`)).join("")}
</nav>`,
  });
  router.updatePageLinks();
}

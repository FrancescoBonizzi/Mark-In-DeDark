import { LEVEL_FOLDERS } from "../generatedLevelManifest";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
import { startMenu } from "../ui/menuKeys";
import router from "./router";

export function renderFolderLevelsPage(container: HTMLElement, folder: string) {
  if (blockIfNoKeyboard(container)) return;

  const manifest = LEVEL_FOLDERS.find((f) => f.folder === folder);

  if (!manifest) {
    window.location.hash = "#/levels";
    return;
  }

  const isDefault = folder === "default";
  const pageTitle = isDefault ? "Il ventre del padre" : manifest.displayName;
  const pageSubtitle = isDefault ? "STORIA UFFICIALE" : "ESPANSIONE";

  const levelButtons = manifest.levels
    .map(
      (entry) => `
<a href="/game/${folder}/${entry.id}" class="level-entry" data-navigo>
    <span class="level-entry__num">${String(entry.id).padStart(2, "0")}</span>
    <span class="level-entry__divider">—</span>
    <span class="level-entry__name">${entry.name || `Livello ${entry.id}`}</span>
    <span class="level-entry__arrow">▶</span>
</a>`,
    )
    .join("");

  container.innerHTML = `
<div class="folder-levels-page">
    <div class="folder-levels-page__bg-glow"></div>
    <div class="page-embers" aria-hidden="true">
        <span class="ember"></span><span class="ember"></span><span class="ember"></span>
        <span class="ember"></span><span class="ember"></span><span class="ember"></span>
        <span class="ember"></span><span class="ember"></span>
    </div>

    <header class="folder-levels-page__header">
        <a href="/levels" class="back-link" data-navigo data-indietro>← INDIETRO</a>
        <div class="folder-levels-page__title-block">
            <div class="folder-levels-page__eyebrow">${pageSubtitle}</div>
            <h1 class="folder-levels-page__title">${pageTitle}</h1>
        </div>
    </header>

    <main class="folder-levels-page__main">
        <div class="level-list">
            ${levelButtons}
        </div>
    </main>
</div>
`;

  router.updatePageLinks();
  startMenu(container, `/levels/${folder}`);
}

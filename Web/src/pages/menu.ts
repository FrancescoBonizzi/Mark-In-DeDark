import { AssetsRoot } from "../assets/constants";
import { CAMPAIGN_FOLDER } from "../assets/LevelLoader";
import { LEVELS } from "../generatedLevelManifest";
import { blockIfNoKeyboard } from "../services/DeviceGuard";
import { foundMemories, levelToResume } from "../services/progress";
import { mainMenuLink, menuLink, renderMenuScene } from "../ui/menuScene";
import { volumeEntry } from "../ui/volumeEntry";
import router from "./router";

export function renderMenuPage(container: HTMLElement) {
  if (blockIfNoKeyboard(container)) return;

  const resume = LEVELS.find((l) => l.id === levelToResume())!;
  const isFirst = resume.id === LEVELS[0]!.id;
  // La pagina si annuncia solo a chi ha trovato almeno un nastrino.
  const hasMemories = foundMemories(CAMPAIGN_FOLDER).size > 0;
  // La voce del volume la aggiunge `volumeEntry`, che è un pulsante coi suoi tasti.
  renderMenuScene(container, {
    image: "castello",
    path: "/",
    extraKeys: [["← →", "volume"]],
    fill: (root) => root.querySelector("#volume")!.replaceWith(volumeEntry("voce", root.firstElementChild as HTMLElement)),
    content: `
<img class="scena__logo" src="${AssetsRoot}assets/images/menu/logo.webp" alt="Mark In DeDark" />
<nav class="scena__voci">
    ${mainMenuLink(`/game/${CAMPAIGN_FOLDER}/${resume.id}`, isFirst ? "Gioca" : "Continua", isFirst ? "" : resume.name)}
    ${menuLink("/levels", "Livelli")}
    ${hasMemories ? menuLink("/ricordi", "Ricordi") : ""}
    <span id="volume"></span>
    ${menuLink("/level-editor", "Editor dei livelli")}
    ${menuLink("/crediti", "Crediti")}
</nav>`,
  });
  router.updatePageLinks();
}

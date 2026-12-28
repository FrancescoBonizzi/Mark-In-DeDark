import Navigo from "navigo";
import { CAMPAIGN_FOLDER, PREVIEW_FOLDER } from "../assets/LevelLoader";
import { destroyGame, initGame } from "./gamebootstrap";
import { renderGameOverPage } from "./gameover";
import { renderLevelDesignGuidelinesPage } from "./levelDesignGuidelines";
import { destroyLevelEditor, renderLevelEditorPage } from "./leveleditor";
import { renderLevelSelectPage } from "./levelselect";
import { renderMenuPage } from "./menu";
import { wireMenuKeys } from "../ui/menuKeys";

const router = new Navigo("/", {
  hash: true,
});

export function initializeRouter() {
  const appElement = document.getElementById("app");

  if (!appElement) {
    console.error("Elemento #app non trovato!");
    return router;
  }

  wireMenuKeys(appElement);

  router
    .on(() => renderMenuPage(appElement))
    .on("/", () => renderMenuPage(appElement!))
    .on("/levels", () => renderLevelSelectPage(appElement!))
    .on(
      "/game/:folder/:id",
      (match) => {
        const folder = match?.data?.["folder"] ?? "";
        const levelId = match?.data?.["id"] ?? "1";
        // WARNING: la cartella finisce nell'HTML del game over; presa com'è dall'indirizzo, un link potrebbe metterci del codice.
        if (folder !== CAMPAIGN_FOLDER && folder !== PREVIEW_FOLDER) {
          renderMenuPage(appElement);
          return;
        }
        initGame(appElement!, folder, levelId);
      },
      {
        leave: (done) => {
          destroyGame();
          done();
        },
      },
    )
    .on("/gameover", () => renderGameOverPage(appElement!))
    .on("/level-editor", () => renderLevelEditorPage(appElement!), {
      leave: (done) => {
        destroyLevelEditor();
        done();
      },
    })
    .on("/level-editor/guidelines", () =>
      renderLevelDesignGuidelinesPage(appElement!),
    )
    .notFound(() => renderMenuPage(appElement!))
    .resolve();

  router.updatePageLinks();

  return router;
}

export default router;

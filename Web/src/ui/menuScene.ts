import { AssetsRoot } from "../assets/constants";
import { keycap } from "./GamePages";
import { startMenu } from "./menuKeys";

/** Le tappe della prova, una per pagina: davanti al castello, sulla scala che scende, sotto l'ombra del padre. */
export type MenuImage = "castello" | "discesa" | "ombra";

/** Dove sta la fiamma in ogni immagine, in percentuale: lì il bagliore tremola. */
const FLAME: Record<MenuImage, [number, number]> = {
  castello: [78.5, 74.5],
  discesa: [78, 45],
  ombra: [84.7, 58],
};

export interface MenuSceneOptions {
  image: MenuImage;
  path: string;
  /** Titolo e voci, nella colonna di sinistra. */
  content: string;
  /** La pagina a cui porta Esc. */
  back?: { path: string; label: string };
}

export function renderMenuScene(container: HTMLElement, options: MenuSceneOptions): void {
  const [x, y] = FLAME[options.image];
  const back = options.back
    ? `<a href="${options.back.path}" class="scena__indietro" data-navigo data-indietro></a>`
    : "";
  container.innerHTML = `
<div class="scena">
    <div class="scena__quadro" aria-hidden="true">
        <img src="${AssetsRoot}assets/images/menu/${options.image}.webp" alt="" />
        <span class="scena__fiamma" style="left:${x}%;top:${y}%"></span>
    </div>
    <main class="scena__colonna">${options.content}</main>
    <footer class="scena__tasti">${back}</footer>
</div>
`;
  const keys = container.querySelector(".scena__tasti")!;
  keys.prepend(keycap("↑ ↓", "scegli"), keycap("Invio", "apri"));
  if (options.back) keys.querySelector("[data-indietro]")!.append(keycap("Esc", options.back.label));
  startMenu(container, options.path);
}

/** Una voce di menu che porta a un'altra pagina. */
export function menuLink(path: string, label: string, detail = ""): string {
  return `<a href="${path}" class="voce" data-navigo>${label}${detail ? `<small>${detail}</small>` : ""}</a>`;
}

/** La voce che si vuole quasi sempre, da vedere prima delle altre: un pulsante pieno, col dettaglio sotto. */
export function mainMenuLink(path: string, label: string, detail: string): string {
  return `<a href="${path}" class="voce voce--principale" data-navigo>${label}<small>${detail}</small></a>`;
}

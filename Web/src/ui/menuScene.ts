import { AssetsRoot } from "../assets/constants";
import { keycap } from "./GamePages";
import { startMenu } from "./menuKeys";

/** Le tappe della prova, una per pagina: davanti al castello, sulla scala che scende, sotto l'ombra del padre, fuori dal cancello. */
export type MenuImage = "castello" | "discesa" | "ombra" | "fine";

/** Dove sta la fiamma in ogni immagine e quanto è largo il suo bagliore, che tremola: x, y e larghezza in percentuale. Di giorno è piccolo. */
const FLAME: Record<MenuImage, [number, number, number]> = {
  castello: [78.5, 74.5, 26],
  discesa: [78, 45, 26],
  ombra: [84.7, 58, 26],
  fine: [87.6, 78, 9],
};

export interface MenuSceneOptions {
  image: MenuImage;
  path: string;
  /** Titolo e voci, nella colonna di sinistra. */
  content: string;
  /** La pagina a cui porta Esc. */
  back?: { path: string; label: string };
  /** La voce scelta all'apertura, se non è la prima. */
  startAt?: string;
  /** Tasti che valgono solo in questa pagina, nella riga in basso. */
  extraKeys?: readonly [key: string, label: string][];
  /** Una pagina da leggere, senza voci: le frecce scorrono il testo (l'elemento `data-lettura`). */
  isReading?: boolean;
  /** Mette nella pagina ciò che non è solo HTML, prima che i tasti ne cerchino le voci. */
  fill?: (root: HTMLElement) => void;
}

export function renderMenuScene(container: HTMLElement, options: MenuSceneOptions): void {
  const [x, y, glow] = FLAME[options.image];
  const back = options.back
    ? `<a href="${options.back.path}" class="scena__indietro" data-navigo data-indietro></a>`
    : "";
  container.innerHTML = `
<div class="scena">
    <div class="scena__quadro" aria-hidden="true">
        <img src="${AssetsRoot}assets/images/menu/${options.image}.webp" alt="" />
        <span class="scena__fiamma" style="left:${x}%;top:${y}%;width:${glow}%"></span>
    </div>
    <main class="scena__colonna">${options.content}</main>
    <footer class="scena__tasti">${back}</footer>
</div>
`;
  const keys = container.querySelector(".scena__tasti")!;
  const main = options.isReading ? [keycap("↑ ↓", "scorri")] : [keycap("↑ ↓", "scegli"), keycap("Invio", "apri")];
  keys.prepend(...main, ...(options.extraKeys ?? []).map(([key, label]) => keycap(key, label)));
  if (options.back) keys.querySelector("[data-indietro]")!.append(keycap("Esc", options.back.label));
  options.fill?.(container);
  startMenu(container, options.path, options.startAt);
}

/** Una voce di menu che porta a un'altra pagina. */
export function menuLink(path: string, label: string, detail = ""): string {
  return `<a href="${path}" class="voce" data-navigo>${label}${detail ? `<small>${detail}</small>` : ""}</a>`;
}

/** La voce che si vuole quasi sempre, da vedere prima delle altre: sta in un riquadro. */
export function mainMenuLink(path: string, label: string, detail = ""): string {
  return `<a href="${path}" class="voce voce--principale" data-navigo>${label}${detail ? ` <small>${detail}</small>` : ""}</a>`;
}

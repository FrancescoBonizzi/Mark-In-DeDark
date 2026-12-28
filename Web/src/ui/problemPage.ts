import router from "../pages/router";
import { menuLink, renderMenuScene } from "./menuScene";

interface Problem {
  title: string;
  text: string;
  /** Senza, dalla pagina si può solo tornare al menu. */
  onRetry?: () => void;
}

/** Quando una partita non può cominciare: dice perché, e da dove uscirne. */
export function renderProblemPage(container: HTMLElement, { title, text, onRetry }: Problem): void {
  renderMenuScene(container, {
    image: "ombra",
    path: "/problema",
    back: { path: "/", label: "menu" },
    content: `
<h1 class="scena__titolo">${title}</h1>
<p class="scena__testo">${text}</p>
<nav class="scena__voci">
    ${onRetry ? '<button class="voce" data-riprova>Riprova</button>' : ""}
    ${menuLink("/", "Torna al menu")}
</nav>`,
  });
  router.updatePageLinks();
  if (onRetry) container.querySelector("[data-riprova]")!.addEventListener("click", onRetry);
}

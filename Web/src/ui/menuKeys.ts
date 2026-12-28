import { SoundManagerInstance } from "../services/SoundInstance";

/** Sposta la scelta fra le voci di `root`, girando in tondo: ce n'è sempre una sola accesa, quella col focus. */
export function moveChoice(root: HTMLElement, step: number): void {
  const entries = menuEntries(root);
  if (entries.length === 0) return;
  const current = entries.indexOf(document.activeElement as HTMLElement);
  const next = current < 0 ? (step > 0 ? 0 : entries.length - 1) : (current + step + entries.length) % entries.length;
  choose(entries[next]!);
}

function choose(entry: HTMLElement): void {
  if (document.activeElement === entry) return;
  entry.focus();
  SoundManagerInstance.play("menuMove");
}

/**
 * Il mouse sceglie la voce come le frecce. Solo se si muove: un puntatore fermo dove compare la pagina ruberebbe la
 * scelta alla prima voce.
 */
export function chooseWithPointer(entry: HTMLElement): void {
  entry.addEventListener("pointermove", () => choose(entry));
}

/** Un clic a vuoto toglierebbe il focus, cioè la scelta, e Invio non farebbe più niente. */
export function keepChoice(root: HTMLElement): void {
  root.addEventListener("mousedown", (e) => {
    if (!(e.target as Element).closest("a, button")) e.preventDefault();
  });
}

/** Le voci da scegliere con le frecce. «Indietro» no: ha il suo tasto, Esc. */
function menuEntries(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("a[href]:not([data-indietro]), button:not(:disabled)")];
}

/** La pagina di menu da cui si arriva: tornando indietro si ritrova scelta la voce da cui si era passati. */
let previousPath = "";

/**
 * Accende i tasti su una pagina di menu appena disegnata: frecce per scegliere, Invio per aprire, Esc per tornare.
 * `path` è la rotta della pagina: mentre la si disegna, l'indirizzo è ancora quello di prima. `startAt` è la voce da cui
 * cominciare, quando non si sta tornando indietro.
 */
export function startMenu(container: HTMLElement, path: string, startAt?: string): void {
  const root = container.firstElementChild as HTMLElement;
  root.dataset["menu"] = "";
  const entries = menuEntries(root);
  entries.forEach(chooseWithPointer);
  keepChoice(root);
  root.querySelector<HTMLElement>("[data-lettura]")?.focus();
  const goingBack = previousPath.startsWith(path);
  const entryTo = (href: string | undefined) => entries.find((e) => e.getAttribute("href") === href);
  ((goingBack ? entryTo(previousPath) : undefined) ?? entryTo(startAt) ?? entries[0])?.focus();
  previousPath = path;
}

/** Comincia una partita: tornando, il menu si riapre sulla prima voce e non su quella da cui si era partiti. */
export function forgetMenuPath(): void {
  previousPath = "";
}

/** Una volta sola, all'avvio: vale per la pagina di menu aperta in quel momento, se ce n'è una. */
export function wireMenuKeys(container: HTMLElement): void {
  // In cattura: la voce cliccata cambia pagina, e il menu non c'è più quando il clic risale.
  container.addEventListener("click", (e) => {
    const entry = (e.target as Element).closest<HTMLElement>("[data-menu] a, [data-menu] button");
    if (entry) SoundManagerInstance.play(entry.hasAttribute("data-indietro") ? "menuBack" : "menuSelect");
  }, true);
  /** La pagina su cui si è premuto l'ultimo tasto. */
  let pressedOn: HTMLElement | null = null;
  document.addEventListener("keydown", (e) => {
    const root = container.querySelector<HTMLElement>(":scope > [data-menu]");
    if (!root || e.metaKey || e.ctrlKey || e.altKey) return;
    // Chi arriva all'uscita con la freccia ancora premuta non deve far girare le voci della pagina che compare.
    if (!e.repeat) pressedOn = root;
    else if (pressedOn !== root) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      // Una pagina da leggere non ha voci: col focus sul testo, le frecce lo scorrono da sole.
      if (menuEntries(root).length === 0) return;
      moveChoice(root, e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Escape" && !e.repeat) root.querySelector<HTMLElement>("[data-indietro]")?.click();
    else return;
    e.preventDefault();
  });
}

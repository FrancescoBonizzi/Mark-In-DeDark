/**
 * Il testo di un nastrino: le parole del fratello, fra «virgolette», in azzurro; il resto lo pensa Mark, e ha il colore
 * dei suoi pensieri.
 */
export function memoryElement(tag: "div" | "p", className: string, text: string): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  for (const part of text.split(/(«[^»]*»)/)) {
    if (!part.startsWith("«")) {
      el.append(part);
      continue;
    }
    const words = document.createElement("span");
    words.className = "parole-fratello";
    words.textContent = part;
    el.append(words);
  }
  return el;
}

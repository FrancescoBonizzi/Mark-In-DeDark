/** Una regola nuova, spiegata con una tavola in tre riquadri prima del livello in cui serve. */
export interface RuleCard {
  /** Il file in `public/assets/images/regole/`, senza `.webp`. */
  image: string;
  title: string;
  /** Una frase sotto ogni riquadro. */
  steps: readonly [string, string, string];
}

/** Per numero di livello della campagna: spostando un livello si sposta anche la sua tavola. */
export const RULE_CARDS: Readonly<Record<number, RuleCard>> = {
  4: {
    image: "candela",
    title: "La candela",
    steps: [
      "Lo Zombie vede una candela solo entro due passi.",
      "Se l'ha vista, la fiamma prende il suo colore.",
      "In tre secondi la spegne, ma intanto sta fermo lì e tu puoi superarlo.",
    ],
  },
  5: {
    image: "botola",
    title: "La botola",
    steps: [
      "La botola si rompe se ci sta sopra un personaggio. Lasciaci sopra una candela.",
      "Così chi ne viene attratto ci sta sopra troppo a lungo.",
      "E cade giù. Attenzione a non finirci dentro anche tu!",
    ],
  },
  7: {
    image: "scheletro",
    title: "Lo Scheletro",
    steps: [
      "Vede solo dritto davanti a sé. Di fianco e alle spalle no.",
      "Se ti vede ti insegue, ed è più veloce di te.",
      "Gira un angolo. Quando non ti vede più, se ne va.",
    ],
  },
  9: {
    image: "taurus",
    title: "Il Taurus",
    steps: [
      "Se sei sulla sua linea, diventa blu e si prepara a caricare.",
      "Parte dritto e non sa girare. Spostati di lato.",
      "Sfonda i muri con le crepe rosse. Fatteli aprire da lui.",
    ],
  },
  11: {
    image: "ghost",
    title: "Il Ghost",
    steps: [
      "Passa attraverso i muri, e sente chi cammina.",
      "Se ti muovi vicino a lui ti segue, più veloce di te.",
      "Resta fermo. Ti passa attraverso e non ti fa niente.",
    ],
  },
  16: {
    image: "goblin",
    title: "Il Goblin",
    steps: [
      "Sa sempre dove sei, e non smette di inseguirti.",
      "Vuole ogni luce che trova. Una candela vicina lo ferma.",
      "È più lento di te. Se non ti fermi, non ti prende.",
    ],
  },
};

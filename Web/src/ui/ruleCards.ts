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
      "Per tre secondi guarda solo quella. Non toccarlo.",
    ],
  },
  5: {
    image: "botola",
    title: "La botola",
    steps: [
      "Regge, se non ti ci fermi. Lasciaci sopra una candela.",
      "Chi viene a spegnerla ci resta sopra troppo a lungo.",
      "La botola crolla. Il buco resta aperto, anche per te.",
    ],
  },
};

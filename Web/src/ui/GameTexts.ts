/** Gameplay strings (Italian). */
export const GameTexts = {
    closedDoor:        'È incatenato. Ci vuole una chiave.',
    loadingLevel:      'Accensione della candela…',
    levelLoadFailedTitle: 'La candela non si accende',
    levelLoadFailed:   'Il livello non si è caricato. Controlla la connessione.',
    noGraphicsTitle:   'Troppo buio',
    noGraphics:        'Il gioco ha bisogno di WebGPU, che in questo browser manca o è spento. Aprilo con l’ultima versione di Chrome o di Safari, e con l’accelerazione hardware accesa.',
    graphicsLostTitle: 'La candela si è spenta',
    graphicsLost:      'La scheda grafica ha smesso di rispondere. Riprova, e il livello ricomincia da capo.',
    gameOver:          'Game over',
    /** Il Ghost l'ha sentito: detto nel momento in cui succede, dove il Ghost si impara. */
    ghostHears:        'Mi ha sentito. Se mi fermo, mi perde.',
    /** Sotto il game over, chi o cosa ha preso Mark: come si comporta, senza dire cosa fare. */
    diedOf: {
        zombie:   'Va dietro alla luce. Quando la trova, si ferma.',
        skeleton: 'Vede solo dritto davanti a sé.',
        taurus:   'Parte dritto, e non sa fermarsi.',
        goblin:   'Vuole la luce, e non guarda dove mette i piedi.',
        ghost:    'Prende solo chi si muove.',
        trap:     'Chi si ferma sulla crepa, cade.',
        hole:     'Dove il pavimento è crollato, resta il vuoto.',
    },
} as const;

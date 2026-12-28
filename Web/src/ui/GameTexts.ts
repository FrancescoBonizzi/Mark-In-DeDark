/** Gameplay strings (Italian). */
export const GameTexts = {
    closedDoor:        'È incatenato. Ci vuole una chiave.',
    loadingLevel:      'Accensione della candela…',
    levelLoadFailedTitle: 'La candela non si accende',
    levelLoadFailed:   'Il livello non si è caricato. Controlla la connessione.',
    noGraphicsTitle:   'Troppo buio',
    noGraphics:        'Il gioco ha bisogno della grafica 3D (WebGL), che in questo browser è spenta. Accendi l’accelerazione hardware nelle impostazioni, o prova con un altro browser.',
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

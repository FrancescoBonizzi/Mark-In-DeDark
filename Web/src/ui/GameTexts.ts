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
    /** Sotto il game over, a chi il Ghost ha preso: camminare è l'unico modo di farsi prendere da lui. */
    caughtByGhost:     'Prende solo chi si muove.',
} as const;

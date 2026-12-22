/** Gameplay strings (Italian). */
export const GameTexts = {
    notEnoughCandles:  'Non hai candele',
    keyFound:          'Hai la chiave: raggiungi l\'uscita',
    closedDoor:        'Trova la chiave prima di uscire',
    loadingLevel:      'Accensione della candela…',
    levelLoadFailed:   'Ooops! Il livello non si è caricato.',
    gameOver:          'Game Over!',
    levelCompleted:    'Livello completato!',
    candlePackFound:   (n: number) => `Hai trovato ${n} ${n === 1 ? 'candela' : 'candele'}`,
} as const;

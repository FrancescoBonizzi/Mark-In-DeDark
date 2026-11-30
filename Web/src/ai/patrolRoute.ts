import type { GameCell } from '../grid/GameCell';

/**
 * La tappa del giro più vicina a `cell` (in celle, orizzontale più verticale): da lì riprende il giro chi ne era
 * uscito (una candela da spegnere, una carica, un inseguimento). Ripartire dalla tappa verso cui andava prima lo
 * faceva tornare indietro, e rifare la strada calcolata altrove lo faceva vagare.
 */
export function nearestWaypointIndex(waypoints: GameCell[], cell: GameCell): number {
    let best = 0;
    let bestDistance = Infinity;
    waypoints.forEach((w, i) => {
        const d = Math.abs(w.col - cell.col) + Math.abs(w.row - cell.row);
        if (d < bestDistance) {
            best = i;
            bestDistance = d;
        }
    });
    return best;
}

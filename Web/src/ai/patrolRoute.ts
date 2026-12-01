import type { GameCell } from '../grid/GameCell';

/**
 * La tappa da cui riprende il giro chi ne era uscito (una candela da spegnere, una carica, un inseguimento):
 * ripartire dalla tappa verso cui andava prima lo faceva tornare indietro, e rifare la strada calcolata altrove lo
 * faceva vagare. Se è già su una tappa prosegue verso la successiva; altrimenti va alla più vicina per strada
 * (`steps`, 0 = irraggiungibile), così un muro non lo manda al giro dall'altra parte. Null se nessuna è raggiungibile.
 */
export function resumeWaypointIndex(
    waypoints: GameCell[],
    cell: GameCell,
    steps: (from: GameCell, to: GameCell) => number,
): number | null {
    const here = waypoints.findIndex(w => w.col === cell.col && w.row === cell.row);
    if (here >= 0) return (here + 1) % waypoints.length;
    let best: number | null = null;
    let bestSteps = Infinity;
    waypoints.forEach((w, i) => {
        const d = steps(cell, w);
        if (d > 0 && d < bestSteps) {
            best = i;
            bestSteps = d;
        }
    });
    return best;
}

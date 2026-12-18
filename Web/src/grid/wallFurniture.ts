/**
 * Dove si può mettere un arredo a muro (scarpiera, panca): in una cella di pavimento o di sentiero col muro sopra.
 * Una regola sola per editor, validatore e gioco. I valori sono quelli di enums.ts, ricopiati perché i const enum
 * spariscono a runtime.
 */

export const WALL_FURNITURE_OBJECTS: ReadonlySet<number> = new Set([16, 17]);

const NIENTE = 0;
const OCCLUDENTE = 1;
const PAVIMENTO = 1;
const SENTIERO = 2;
const TRAPPOLA = 3;
/** Il muro normale e i sei speciali: porte, fragili, ingresso e uscita si aprono, e l'arredo li chiuderebbe. */
const MURI_PER_ARREDI = new Set([OCCLUDENTE, 11, 12, 13, 14, 15, 16]);

export interface FurnitureCell {
    groundType: number;
    top: number;
    bottom: number;
}

/**
 * Il muro sul lato alto della cella, come lo costruisce il gioco (`GameGrid._withBorderWalls`): quello scritto nella
 * cella, altrimenti quello scritto in basso nella cella sopra; verso il vuoto o fuori dalla griglia, se nessuno dei
 * due lo dice, un muro normale.
 */
export function wallAbove(cell: FurnitureCell, above: FurnitureCell | null): number {
    if (cell.top !== NIENTE) return cell.top;
    if (above && above.bottom !== NIENTE) return above.bottom;
    const sopraSiCammina = above !== null && [PAVIMENTO, SENTIERO, TRAPPOLA].includes(above.groundType);
    return sopraSiCammina ? NIENTE : OCCLUDENTE;
}

/** Perché un arredo a muro non sta in questa cella, o null se ci sta. */
export function wallFurnitureProblem(cell: FurnitureCell, above: FurnitureCell | null): string | null {
    if (cell.groundType !== PAVIMENTO && cell.groundType !== SENTIERO) return 'va su pavimento o sentiero';
    if (!MURI_PER_ARREDI.has(wallAbove(cell, above))) return 'vuole un muro sopra la cella (non porta, fragile, ingresso o uscita)';
    return null;
}

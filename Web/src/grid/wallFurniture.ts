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
 * I muri sul lato alto della cella, come li costruisce il gioco (`GameGrid._withBorderWalls`): quello scritto nella
 * cella e quello scritto in basso nella cella sopra (possono esserci tutti e due, e il gioco ne tiene uno: non si sa
 * quale, quindi contano entrambi); verso il vuoto o fuori dalla griglia, se nessuno dei due lo dice, un muro normale.
 */
export function wallsAbove(cell: FurnitureCell, above: FurnitureCell | null): number[] {
    const scritti = [cell.top, above?.bottom ?? NIENTE].filter((w) => w !== NIENTE);
    if (scritti.length > 0) return scritti;
    const sopraSiCammina = above !== null && [PAVIMENTO, SENTIERO, TRAPPOLA].includes(above.groundType);
    return sopraSiCammina ? [] : [OCCLUDENTE];
}

/** Perché un arredo a muro non sta in questa cella, o null se ci sta. */
export function wallFurnitureProblem(cell: FurnitureCell, above: FurnitureCell | null): string | null {
    if (cell.groundType !== PAVIMENTO && cell.groundType !== SENTIERO) return 'va su pavimento o sentiero';
    const muri = wallsAbove(cell, above);
    if (muri.length === 0 || !muri.every((w) => MURI_PER_ARREDI.has(w))) {
        return 'vuole un muro sopra la cella (non porta, fragile, ingresso o uscita)';
    }
    return null;
}

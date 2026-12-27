/**
 * Sceglie una variante in modo stabile dalla posizione: lo stesso punto della griglia dà sempre la stessa
 * variante, a ogni partita e nell'editor. `salt` separa le famiglie di scelte (muri, pilastri, pavimento…)
 * così che non si ripetano in sincronia.
 */
export function variantIndex(count: number, col: number, row: number, salt: number): number {
    if (count <= 1) return 0;
    // Hash intero a 32 bit (mescolamento di tipo murmur3), senza stato.
    let h = Math.imul(col | 0, 0x9e3779b1) ^ Math.imul(row | 0, 0x85ebca77) ^ Math.imul(salt | 0, 0xc2b2ae3d);
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) % count;
}

/** Famiglie di scelta: un valore diverso per ognuna. */
export const VariantSalt = {
    HorizontalWall: 1,
    VerticalWall: 2,
    Pillar: 3,
    Ground: 5,
    Mass: 6,
    Path: 7,
    PassableObject: 15,
    Puddle: 16,
    PuddleShape: 17,
    HandBelow: 18,
    FaceBelow: 19,
    Column: 26,
    WildGrass: 27,
} as const;

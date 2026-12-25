// Formato dei livelli V5 (GameGridSerializerV5, dicembre 2026): chi disegna un livello dipinge solo dove si
// cammina; muri di bordo, massa attorno alle stanze, varianti del pavimento e forma del sentiero li sceglie il gioco.

export const enum GroundTypes {
    /** Fuori dalle stanze: il gioco ci mette la massa dei muri dove tocca una stanza, nero oltre. */
    Vuoto = 0,
    /** Il pavimento dell'ambientazione, con le varianti scelte dalla posizione. */
    Pavimento = 1,
    /** Il sentiero dell'ambientazione: il pezzo (dritto, curva, incrocio…) dipende dalle celle vicine di sentiero. */
    Sentiero = 2,
    /** La copertura che cede dopo che ci si ferma sopra, e lascia il buco. */
    Trappola = 3,
}

export const enum ObjectTypes {
    // 0, 1 e 3 erano Cancella, Giocatore e Uscita del formato V4: la partenza di Mark e l'uscita ora le portano i
    // muri Ingresso e Uscita della stessa cella.
    Chiave = 2,
    Candele = 4,
    Zombie = 5,
    Scheletro = 6,
    Goblin = 7,
    Taurus = 8,
    Ghost = 10,
    Lucina = 12,
    OggettoNonPassabile1 = 13,
    OggettoNonPassabile2 = 14,
    OggettoPassabile1 = 15,
    /** Arredi a muro: appoggiati al muro sopra la cella, ci si passa davanti (`objects/WallFurniture.ts`). */
    ArredoAMuro1 = 16,
    ArredoAMuro2 = 17,
    /** Il nastrino azzurro che segna un testo facoltativo: va nella cella di quel testo (`objects/HiddenMemory.ts`). */
    Ricordo = 18,
}

export const enum WallTypes {
    Niente = 0,
    Occludente = 1,
    Fragile = 2,
    /** Come `Fragile`, con l'altro disegno dell'ambientazione (nella forgia, un'altra parola incisa); di lato è uguale. */
    Fragile2 = 3,
    /** Il portone d'ingresso: nella sua cella parte Mark. */
    Ingresso = 5,
    /** Il portone d'uscita: la sua cella è l'uscita del livello. */
    Uscita = 6,
    /** I sei muri speciali dell'ambientazione (interi o appoggiati su un muro normale); solo sopra e sotto. */
    Speciale1 = 11,
    Speciale2 = 12,
    Speciale3 = 13,
    Speciale4 = 14,
    Speciale5 = 15,
    Speciale6 = 16,
}

/** Indice 0..5 dello slot di un muro speciale, o -1 se il muro non è speciale. */
export function specialWallSlot(wallType: WallTypes): number {
    return wallType >= WallTypes.Speciale1 && wallType <= WallTypes.Speciale6 ? wallType - WallTypes.Speciale1 : -1;
}

export const enum WallPositions {
    Top = 0,
    Right = 1,
    Left = 2,
    Bottom = 3,
}

export const enum LinkDirection {
    NorthLink = 0,
    EastLink = 1,
    SouthLink = 2,
    WestLink = 3,
}

export const enum PillarPositions {
    NE = 0,
    NW = 1,
    SE = 2,
    SW = 3,
}

export function isFragileWall(wallType: WallTypes): boolean {
    return wallType === WallTypes.Fragile || wallType === WallTypes.Fragile2;
}

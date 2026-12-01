export const enum GroundTypes {
    NonCella = 0,
    Terra1 = 1,
    // 3, 5 e 7 erano la trappola a morte istantanea, la Trappola Goblin e il Buio, tolti il 01/12/2026 perché
    // nessun livello li usava: restano riservati, così un numero vecchio non cambia significato.
    TrappolaTemporizzata = 4,
    Terra2 = 6,
    Riempimento1 = 8,
    Terra3 = 9,
    Terra4 = 10,
    Terra5 = 11,
    Terra6 = 12,
    Terra7 = 13,
    Terra8 = 14,
    Terra9 = 15,
    Terra10 = 16,
    Riempimento2 = 17,
    Riempimento3 = 18,
    Riempimento4 = 19,
    Riempimento5 = 20,
    Riempimento6 = 21,
    Riempimento7 = 22,
    Riempimento8 = 23,
    Riempimento9 = 24,
    Riempimento10 = 25,
    Riempimento11 = 26,
    Riempimento12 = 27,
    Riempimento13 = 28,
}

export const enum ObjectTypes {
    Cancella = 0,
    Giocatore = 1,
    Chiave = 2,
    Uscita = 3,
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
}

export const enum WallTypes {
    Niente = 0,
    Occludente = 1,
    Fragile = 2,
    Porta = 3,
    Muro1 = 4,
    Ingresso = 5,
    Uscita = 6,
    Decal1 = 7,
    Decal2 = 8,
    Decal3 = 9,
    Decal4 = 10,
    Decal5 = 11,
    Muro2 = 12,
    Muro3 = 13,
    Muro4 = 14,
    Muro5 = 15,
    Decal6 = 16,
    Decal7 = 17,
    Decal8 = 18,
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

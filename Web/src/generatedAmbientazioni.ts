// GENERATO AUTOMATICAMENTE — non modificare manualmente.
// Rigenera con: npx tsx Web/scripts/generate-ambientazioni-manifest.ts
// oppure tramite: npm run build

export interface FrameCoord { ss: number; x: number; y: number; w: number; h: number }
export interface SpriteSheetInfo { json: string; image: string; scale: number }

/** Atlas da caricare, nell'ordine a cui rimanda FrameCoord.ss. */
export const SPRITE_SHEETS: readonly SpriteSheetInfo[] = [{"json":"fine-da8fa80698.json","image":"fine-da8fa80698.png","scale":0.375},{"json":"pixel-87d5a1004a.json","image":"pixel-87d5a1004a.png","scale":0.25}];
export interface SpecialWallFrame { kind: "intero" | "appoggiato"; frame: FrameCoord }

export interface AmbientazioneData {
    floor:    FrameCoord[];                        // pavimento_1..N
    path:     Readonly<Record<string, FrameCoord>>; // sentiero per maschera N E S O ("0" se isolato)
    mass:     FrameCoord | null;                   // la massa dei muri attorno alle stanze
    specials: (SpecialWallFrame | null)[];         // slot 1..6, null se l'ambientazione non ha l'immagine
    /** Pezzi che l'ambientazione ha davvero (l'immagine esiste): l'editor blocca gli altri. */
    available: Readonly<Record<"sentiero" | "fragile" | "porta" | "trappola" | "lucina" | "ostacolo1" | "ostacolo2" | "ostacolo3", boolean>>;
}

/** Ambientazioni disponibili (rilevate dai nomi frame negli spritesheet). */
export const AMBIENTAZIONE_IDS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** Dati per ambientazione: pavimento, sentiero, massa e muri speciali, solo le immagini che ci sono. */
export const AMBIENTAZIONI_MANIFEST: Readonly<Record<number, AmbientazioneData>> = {
    1: { floor:[{ss:0,x:1126,y:1542,w:72,h:72}], path:{0:{ss:0,x:2251,y:1542,w:72,h:72},E:{ss:0,x:2476,y:1542,w:72,h:72},EO:{ss:0,x:2551,y:1542,w:72,h:72},ES:{ss:0,x:2776,y:1542,w:72,h:72},ESO:{ss:0,x:2851,y:1542,w:72,h:72},N:{ss:0,x:3376,y:1542,w:72,h:72},NE:{ss:0,x:3451,y:1542,w:72,h:72},NEO:{ss:0,x:3526,y:1542,w:72,h:72},NES:{ss:0,x:3751,y:1542,w:72,h:72},NESO:{ss:0,x:3826,y:1542,w:72,h:72},NO:{ss:0,x:301,y:1617,w:72,h:72},NS:{ss:0,x:526,y:1617,w:72,h:72},NSO:{ss:0,x:601,y:1617,w:72,h:72},O:{ss:0,x:1126,y:1617,w:72,h:72},S:{ss:0,x:1351,y:1617,w:72,h:72},SO:{ss:0,x:1426,y:1617,w:72,h:72}}, mass:{ss:0,x:226,y:1542,w:72,h:72}, specials:[null,null,null,null,null,null], available:{"sentiero":true,"fragile":false,"porta":false,"trappola":false,"lucina":true,"ostacolo1":false,"ostacolo2":false,"ostacolo3":false} },
    2: { floor:[{ss:0,x:2851,y:1767,w:72,h:72}], path:{EO:{ss:0,x:3976,y:1767,w:72,h:72},N:{ss:0,x:151,y:1842,w:72,h:72},NE:{ss:0,x:226,y:1842,w:72,h:72},NESO:{ss:0,x:301,y:1842,w:72,h:72},NO:{ss:0,x:676,y:1842,w:72,h:72},NS:{ss:0,x:901,y:1842,w:72,h:72},S:{ss:0,x:1276,y:1842,w:72,h:72}}, mass:{ss:0,x:1651,y:1767,w:72,h:72}, specials:[null,{kind:"intero",frame:{ss:0,x:1501,y:1842,w:72,h:72}},{kind:"intero",frame:{ss:0,x:1726,y:1842,w:72,h:72}},{kind:"intero",frame:{ss:0,x:1951,y:1842,w:72,h:72}},{kind:"intero",frame:{ss:0,x:2176,y:1842,w:72,h:72}},{kind:"intero",frame:{ss:0,x:2401,y:1842,w:72,h:72}}], available:{"sentiero":true,"fragile":false,"porta":false,"trappola":false,"lucina":false,"ostacolo1":false,"ostacolo2":false,"ostacolo3":false} },
    3: { floor:[{ss:1,x:715,y:68,w:48,h:48}], path:{}, mass:{ss:1,x:613,y:68,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:256,y:119,w:48,h:48}},{kind:"intero",frame:{ss:1,x:358,y:119,w:48,h:48}},{kind:"intero",frame:{ss:1,x:395,y:1,w:48,h:54}},{kind:"appoggiato",frame:{ss:1,x:970,y:68,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:52,y:119,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:154,y:119,w:48,h:48}}], available:{"sentiero":false,"fragile":false,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    4: { floor:[{ss:1,x:715,y:68,w:48,h:48}], path:{}, mass:{ss:1,x:613,y:68,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:358,y:119,w:48,h:48}},{kind:"intero",frame:{ss:1,x:868,y:119,w:48,h:48}},{kind:"intero",frame:{ss:1,x:970,y:119,w:48,h:48}},{kind:"intero",frame:{ss:1,x:52,y:170,w:48,h:48}},{kind:"intero",frame:{ss:1,x:256,y:119,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:970,y:68,w:48,h:48}}], available:{"sentiero":false,"fragile":false,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    5: { floor:[{ss:1,x:358,y:170,w:48,h:48}], path:{}, mass:{ss:1,x:613,y:68,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:1,y:221,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:613,y:170,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:715,y:170,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:817,y:170,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:919,y:170,w:48,h:48}},{kind:"intero",frame:{ss:1,x:103,y:221,w:48,h:48}}], available:{"sentiero":false,"fragile":true,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    6: { floor:[{ss:1,x:358,y:170,w:48,h:48}], path:{}, mass:{ss:1,x:613,y:68,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:1,y:221,w:48,h:48}},{kind:"intero",frame:{ss:1,x:103,y:221,w:48,h:48}},{kind:"intero",frame:{ss:1,x:497,y:1,w:48,h:52}},{kind:"appoggiato",frame:{ss:1,x:613,y:170,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:715,y:170,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:540,y:476,w:48,h:40}}], available:{"sentiero":false,"fragile":true,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    7: { floor:[{ss:1,x:358,y:170,w:48,h:48}], path:{}, mass:{ss:1,x:613,y:68,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:1,y:221,w:48,h:48}},{kind:"intero",frame:{ss:1,x:103,y:221,w:48,h:48}},{kind:"intero",frame:{ss:1,x:497,y:1,w:48,h:52}},{kind:"appoggiato",frame:{ss:1,x:613,y:170,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:715,y:170,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:817,y:170,w:48,h:48}}], available:{"sentiero":false,"fragile":true,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    8: { floor:[{ss:1,x:358,y:170,w:48,h:48}], path:{}, mass:{ss:1,x:613,y:68,w:48,h:48}, specials:[null,null,null,null,null,null], available:{"sentiero":false,"fragile":true,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
};

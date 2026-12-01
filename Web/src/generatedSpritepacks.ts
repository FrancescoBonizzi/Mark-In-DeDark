// GENERATO AUTOMATICAMENTE — non modificare manualmente.
// Rigenera con: npx tsx Web/scripts/generate-spritepack-manifest.ts
// oppure tramite: npm run build

export interface FrameCoord { ss: number; x: number; y: number; w: number; h: number }
export interface SpriteSheetInfo { json: string; image: string; scale: number }

/** Atlas da caricare, nell'ordine a cui rimanda FrameCoord.ss. */
export const SPRITE_SHEETS: readonly SpriteSheetInfo[] = [{"json":"fine-77efa6cf63.json","image":"fine-77efa6cf63.png","scale":0.375},{"json":"pixel-a126f74d05.json","image":"pixel-a126f74d05.png","scale":0.25}];
export interface SpecialWallFrame { kind: "intero" | "appoggiato"; frame: FrameCoord }

export interface PackData {
    floor:    FrameCoord[];                        // pavimento_1..N
    path:     Readonly<Record<string, FrameCoord>>; // sentiero per maschera N E S O ("0" se isolato)
    mass:     FrameCoord | null;                   // la massa dei muri attorno alle stanze
    specials: (SpecialWallFrame | null)[];         // slot 1..6, null se il pacco non ha l'immagine
    /** Pezzi che il pacco ha davvero (immagine vera, non il segnaposto): l'editor blocca gli altri. */
    available: Readonly<Record<"sentiero" | "fragile" | "porta" | "trappola" | "lucina" | "ostacolo1" | "ostacolo2" | "ostacolo3", boolean>>;
}

/** Pack disponibili (rilevati dai nomi frame negli spritesheet). */
export const PACK_IDS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** Dati per pack: pavimento, sentiero, massa e muri speciali, solo le immagini che ci sono. */
export const SPRITEPACK_MANIFEST: Readonly<Record<number, PackData>> = {
    1: { floor:[{ss:0,x:155,y:1467,w:72,h:72}], path:{0:{ss:0,x:980,y:1467,w:72,h:72},E:{ss:0,x:1205,y:1467,w:72,h:72},EO:{ss:0,x:1280,y:1467,w:72,h:72},ES:{ss:0,x:1505,y:1467,w:72,h:72},ESO:{ss:0,x:1580,y:1467,w:72,h:72},N:{ss:0,x:2105,y:1467,w:72,h:72},NE:{ss:0,x:2180,y:1467,w:72,h:72},NEO:{ss:0,x:2255,y:1467,w:72,h:72},NES:{ss:0,x:2480,y:1467,w:72,h:72},NESO:{ss:0,x:2555,y:1467,w:72,h:72},NO:{ss:0,x:3080,y:1467,w:72,h:72},NS:{ss:0,x:3305,y:1467,w:72,h:72},NSO:{ss:0,x:3380,y:1467,w:72,h:72},O:{ss:0,x:3905,y:1467,w:72,h:72},S:{ss:0,x:76,y:1542,w:72,h:72},SO:{ss:0,x:151,y:1542,w:72,h:72}}, mass:null, specials:[null,{kind:"intero",frame:{ss:0,x:601,y:1542,w:72,h:72}},{kind:"intero",frame:{ss:0,x:751,y:1542,w:72,h:72}},{kind:"intero",frame:{ss:0,x:901,y:1542,w:72,h:72}},null,null], available:{"sentiero":true,"fragile":false,"porta":false,"trappola":false,"lucina":true,"ostacolo1":false,"ostacolo2":false,"ostacolo3":false} },
    2: { floor:[{ss:1,x:613,y:119,w:48,h:48}], path:{}, mass:{ss:1,x:562,y:170,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:154,y:170,w:48,h:48}},{kind:"intero",frame:{ss:1,x:256,y:170,w:48,h:48}},{kind:"intero",frame:{ss:1,x:358,y:170,w:48,h:48}},{kind:"intero",frame:{ss:1,x:460,y:170,w:48,h:48}},null,null], available:{"sentiero":false,"fragile":false,"porta":false,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    3: { floor:[{ss:1,x:256,y:272,w:48,h:48}], path:{}, mass:{ss:1,x:562,y:170,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:919,y:272,w:48,h:48}},{kind:"intero",frame:{ss:1,x:1,y:323,w:48,h:48}},{kind:"intero",frame:{ss:1,x:579,y:1,w:48,h:54}},{kind:"appoggiato",frame:{ss:1,x:511,y:272,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:664,y:272,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:817,y:272,w:48,h:48}}], available:{"sentiero":false,"fragile":false,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    4: { floor:[{ss:1,x:256,y:272,w:48,h:48}], path:{}, mass:{ss:1,x:562,y:170,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:1,y:323,w:48,h:48}},{kind:"intero",frame:{ss:1,x:511,y:323,w:48,h:48}},{kind:"intero",frame:{ss:1,x:613,y:323,w:48,h:48}},{kind:"intero",frame:{ss:1,x:715,y:323,w:48,h:48}},{kind:"intero",frame:{ss:1,x:919,y:272,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:511,y:272,w:48,h:48}}], available:{"sentiero":false,"fragile":false,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    5: { floor:[{ss:1,x:1,y:374,w:48,h:48}], path:{}, mass:{ss:1,x:562,y:170,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:664,y:374,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:256,y:374,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:358,y:374,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:460,y:374,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:562,y:374,w:48,h:48}},{kind:"intero",frame:{ss:1,x:766,y:374,w:48,h:48}}], available:{"sentiero":false,"fragile":true,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    6: { floor:[{ss:1,x:1,y:374,w:48,h:48}], path:{}, mass:{ss:1,x:562,y:170,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:664,y:374,w:48,h:48}},{kind:"intero",frame:{ss:1,x:766,y:374,w:48,h:48}},{kind:"intero",frame:{ss:1,x:681,y:1,w:48,h:52}},{kind:"appoggiato",frame:{ss:1,x:256,y:374,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:358,y:374,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:293,y:680,w:48,h:40}}], available:{"sentiero":false,"fragile":true,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    7: { floor:[{ss:1,x:1,y:374,w:48,h:48}], path:{}, mass:{ss:1,x:562,y:170,w:48,h:48}, specials:[{kind:"intero",frame:{ss:1,x:664,y:374,w:48,h:48}},{kind:"intero",frame:{ss:1,x:766,y:374,w:48,h:48}},{kind:"intero",frame:{ss:1,x:681,y:1,w:48,h:52}},{kind:"appoggiato",frame:{ss:1,x:256,y:374,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:358,y:374,w:48,h:48}},{kind:"appoggiato",frame:{ss:1,x:460,y:374,w:48,h:48}}], available:{"sentiero":false,"fragile":true,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
    8: { floor:[{ss:1,x:1,y:374,w:48,h:48}], path:{}, mass:{ss:1,x:562,y:170,w:48,h:48}, specials:[null,null,null,null,null,null], available:{"sentiero":false,"fragile":true,"porta":true,"trappola":true,"lucina":true,"ostacolo1":true,"ostacolo2":true,"ostacolo3":true} },
};

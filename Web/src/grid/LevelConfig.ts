import { Spritesheet, Texture } from 'pixi.js';
import { getTexture, tryGetTexture } from '../assets/AssetsLoader';
import { WallTypes } from './enums';

export interface LevelConfig {
    ambientazioneId: number;
    /**
     * Quanto la massa e i muri est e ovest salgono rispetto alla loro cella, in unità di mondo: fin dove finisce la cima
     * dei muri nord e sud. Più in basso, fra le due spunta la faccia del muro vista da dietro, una fascia nera.
     */
    topsOffset: number;
    /** Le varianti del pavimento (`Pavimento/pavimento_N`): il gioco ne sceglie una dalla posizione. */
    floor: GroundVariant[];
    /** Lato in celle del disegno unico di cui le varianti del pavimento sono i pezzi, riga per riga; 0 se sono celle sciolte. */
    floorSheetSide: number;
    /** Le colonne del disegno unico di cui `mass` sono i pezzi. Se non è 0 la massa riempie lo schermo attorno alle stanze, senza veli. */
    massSheetColumns: number;
    /** I pezzi di `mass` col bordo alto di foglie (`Massa/sud_N`), per le celle a sud di una stanza. */
    massSouth: GroundVariant[];
    /**
     * I pezzi del sentiero per maschera delle vicine (`Sentiero/sentiero_<NESO>`, `sentiero_0` se isolato), con le
     * varianti `sentiero_<NESO>_2`, `_3`, …: il gioco ne sceglie una dalla posizione, così un rettilineo lungo non
     * ripete la stessa chiazza di neve a ogni cella. Dove il pavimento è un disegno unico i pezzi sono trasparenti e ci si
     * posano sopra, e le varianti seguono la colonna.
     */
    path: Map<string, GroundVariant[]>;
    darkCellTexture: Texture;
    /**
     * Le varianti della massa dei muri vista dall'alto (`Massa/massa_N`): il gioco la disegna nel vuoto che tocca
     * una stanza (una cella di spessore, nero oltre) e sceglie la variante dalla posizione. Vuota se l'ambientazione non
     * ce l'ha ancora: lì il vuoto resta nero.
     */
    mass: GroundVariant[];
    /**
     * La massa dietro i muri di un altro materiale (`Massa/<materiale>/massa_N`), e di che materiale è ogni tipo di
     * muro che non è quello normale dell'ambientazione: la massa è la cima del muro che le sta davanti.
     */
    massByMaterial: Map<string, GroundVariant[]>;
    wallMaterial: ReadonlyMap<WallTypes, string>;
    /** I veli che fanno sfumare la massa nel nero, comuni a tutte le ambientazioni: lati `N E S O` e angoli `NE SE SO NO`. */
    massFade: Map<string, Texture>;
    randomHorizontalWalls: Texture[];
    randomHorizontalWallsNormal: (Texture | null)[];
    randomVerticalWalls: Texture[];
    randomVerticalWallsNormal: (Texture | null)[];
    pillarTextures: Texture[];
    pillarNormalTextures: (Texture | null)[];
    /** Il muro fragile, intero e rotto; null dove l'ambientazione non lo disegna (l'editor ne blocca il pulsante). */
    wallHorizontalBreakable: Texture | null;
    wallHorizontalBreakableNormal: Texture | null;
    /** Il secondo disegno del muro fragile intero; dove manca, vale il primo. */
    wallHorizontalBreakable2: Texture | null;
    wallHorizontalBreakable2Normal: Texture | null;
    wallHorizontalBroken: Texture | null;
    wallHorizontalBrokenNormal: Texture | null;
    wallVerticalBreakable: Texture | null;
    wallVerticalBreakableNormal: Texture | null;
    wallVerticalBrokenA: Texture | null;
    wallVerticalBrokenANormal: Texture | null;
    wallVerticalBrokenB: Texture | null;
    wallVerticalBrokenBNormal: Texture | null;
    /** I sei muri speciali dell'ambientazione (slot 1..6), null dove l'ambientazione non ha ancora l'immagine. */
    specialWalls: (SpecialWall | null)[];
    ingressoClosed: Texture | null;
    ingressoClosedNormal: Texture | null;
    ingressoOpen: Texture | null;
    ingressoOpenNormal: Texture | null;
    ingressoUp: Texture | null;
    ingressoUpNormal: Texture | null;
    /** I fotogrammi fra aperto e chiuso del cancello d'ingresso, che si richiude alle spalle di Mark. */
    ingressoChiusura: Fotogrammi;
    /** I fotogrammi fra chiuso e aperto dell'uscita, che si apre quando le catene sono a terra. */
    uscitaApertura: Fotogrammi;
    uscitaClosed: Texture | null;
    uscitaClosedNormal: Texture | null;
    uscitaOpen: Texture | null;
    uscitaOpenNormal: Texture | null;
    uscitaUp: Texture | null;
    uscitaUpNormal: Texture | null;
    /** Catene e lucchetto sopra il portone d'uscita chiuso, uguali in tutte le ambientazioni. */
    uscitaCatene: UscitaCatene;
    /** Le lanterne ai lati del portone d'uscita (sinistra, destra): al minimo finché non si prende la chiave. */
    uscitaLanterne: [UscitaLanterna, UscitaLanterna] | null;
}

export interface GroundVariant {
    texture: Texture;
    normal: Texture | null;
    spec: Texture | null;
}

export interface SpecialWall {
    texture: Texture;
    normal: Texture | null;
}

function groundVariant(sheets: Spritesheet[], name: string): GroundVariant | null {
    const texture = tryGetTexture(sheets, name);
    if (!texture) return null;
    return { texture, normal: tryGetTexture(sheets, `${name}_normal`), spec: tryGetTexture(sheets, `${name}_spec`) };
}

/** Le 16 maschere del sentiero: le lettere delle vicine di sentiero in ordine N E S O, `0` se nessuna. */
export const PATH_MASKS: readonly string[] = Array.from({ length: 16 }, (_, m) =>
    ['N', 'E', 'S', 'O'].filter((_, i) => m & (1 << i)).join('') || '0');

/** Un'animazione: i fotogrammi `<base>_1`, `<base>_2`, … finché ci sono, ognuno con la sua normal. */
export interface Fotogrammi {
    frames: Texture[];
    normals: (Texture | null)[];
}

function fotogrammi(sheets: Spritesheet[], base: string): Fotogrammi {
    const out: Fotogrammi = { frames: [], normals: [] };
    for (let n = 1; ; n++) {
        const texture = tryGetTexture(sheets, `${base}_${n}`);
        if (!texture) return out;
        out.frames.push(texture);
        out.normals.push(tryGetTexture(sheets, `${base}_${n}_normal`));
    }
}

/**
 * Le catene del portone d'uscita con la loro caduta (`Effects/Catene/`) e il lucchetto che le tiene
 * (`Effects/Lucchetto/`): gli stessi in tutte le ambientazioni, perché si riconoscano come elemento di gioco. Quando
 * arriva Mark il lucchetto svanisce mentre le catene cadono.
 */
export interface UscitaCatene {
    chiuse: Texture;
    chiuseNormal: Texture | null;
    caduta: Fotogrammi;
    lucchetto: Texture;
    lucchettoNormal: Texture | null;
}

function cateneUscita(sheets: Spritesheet[]): UscitaCatene {
    return {
        chiuse: getTexture(sheets, 'Effects/Catene/catene'),
        chiuseNormal: tryGetTexture(sheets, 'Effects/Catene/catene_normal'),
        caduta: fotogrammi(sheets, 'Effects/Catene/catene_caduta'),
        lucchetto: getTexture(sheets, 'Effects/Lucchetto/lucchetto'),
        lucchettoNormal: tryGetTexture(sheets, 'Effects/Lucchetto/lucchetto_normal'),
    };
}

/** Una lanterna del portone d'uscita: al minimo (la candela smorzata) prima della chiave, accesa dopo. */
export interface UscitaLanterna {
    minimo: Texture;
    accesa: Texture;
    normal: Texture | null;
}

function lanterneUscita(sheets: Spritesheet[], p: string): [UscitaLanterna, UscitaLanterna] | null {
    const lato = (nome: string): UscitaLanterna | null => {
        const minimo = tryGetTexture(sheets, `${p}/uscita_lanterna_${nome}_minimo`);
        const accesa = tryGetTexture(sheets, `${p}/uscita_lanterna_${nome}_accesa`);
        return minimo && accesa ? { minimo, accesa, normal: tryGetTexture(sheets, `${p}/uscita_lanterna_${nome}_normal`) } : null;
    };
    const sinistra = lato('sinistra');
    const destra = lato('destra');
    return sinistra && destra ? [sinistra, destra] : null;
}

/**
 * I muri dell'ambientazione che non sono del materiale normale, con il materiale di cui sono fatti: dietro, la massa è
 * la loro cima. Nel cortile la facciata del castello (speciali) e il portone d'uscita sono mura di pietra.
 * Un materiale nuovo vuole le sue immagini in `Massa/<materiale>/`, e la riga di `docs/AMBIENTAZIONI.md`.
 */
const MATERIALE_DEI_MURI: Record<number, [WallTypes, string][]> = {
    2: [[WallTypes.Speciale2, 'mura'], [WallTypes.Speciale3, 'mura'], [WallTypes.Speciale4, 'mura'], [WallTypes.Uscita, 'mura']],
};

function varianti(sheets: Spritesheet[], cartella: string, nome = 'massa'): GroundVariant[] {
    const out: GroundVariant[] = [];
    for (let n = 1; ; n++) {
        const v = groundVariant(sheets, `${cartella}/${nome}_${n}`);
        if (!v) return out;
        out.push(v);
    }
}

/**
 * `topsOffset` dove la cima dei muri è una striscia dritta di 12 righe. Giardino e cortile ce l'hanno irregolare: lì resta 48.
 */
const TOPS_OFFSET: Readonly<Record<number, number>> = { 3: 64, 4: 64, 5: 64, 6: 64, 7: 64, 8: 64 };

/** Le ambientazioni col pavimento disegnato in un pezzo solo, che si ripete. */
const FLOOR_SHEET_SIDE: Readonly<Record<number, number>> = { 8: 4, 9: 4 };
/** Le colonne del disegno unico della massa: di giorno non sfuma nel nero, continua fin oltre lo schermo. */
const MASS_SHEET_COLUMNS: Readonly<Record<number, number>> = { 9: 8 };

export function createLevelConfig(ambientazioneId: number, sheets: Spritesheet[]): LevelConfig {
    const p = `Grounds/ambientazione${ambientazioneId}`;

    const floor: GroundVariant[] = [];
    const mass = varianti(sheets, `${p}/Massa`);
    const wallMaterial = new Map(MATERIALE_DEI_MURI[ambientazioneId] ?? []);
    const massByMaterial = new Map([...new Set(wallMaterial.values())].map((m) => [m, varianti(sheets, `${p}/Massa/${m}`)]));
    for (let n = 1; ; n++) {
        const v = groundVariant(sheets, `${p}/Pavimento/pavimento_${n}`);
        if (!v) break;
        floor.push(v);
    }
    if (floor.length === 0) throw new Error(`L'ambientazione ${ambientazioneId} non ha il pavimento (${p}/Pavimento/pavimento_1).`);

    const path = new Map<string, GroundVariant[]>();
    for (const mask of PATH_MASKS) {
        const prima = groundVariant(sheets, `${p}/Sentiero/sentiero_${mask}`);
        if (!prima) continue;
        const pezzi = [prima];
        for (let n = 2; ; n++) {
            const v = groundVariant(sheets, `${p}/Sentiero/sentiero_${mask}_${n}`);
            if (!v) break;
            pezzi.push(v);
        }
        path.set(mask, pezzi);
    }

    const randomHorizontalWalls: Texture[] = [];
    const randomHorizontalWallsNormal: (Texture | null)[] = [];
    for (let n = 1; n <= 19; n++) {
        const tex = tryGetTexture(sheets, `${p}/RandomWalls/wall_horizontal_${n}`);
        if (!tex) break;
        randomHorizontalWalls.push(tex);
        randomHorizontalWallsNormal.push(tryGetTexture(sheets, `${p}/RandomWalls/wall_horizontal_${n}_normal`));
    }

    const randomVerticalWalls: Texture[] = [];
    const randomVerticalWallsNormal: (Texture | null)[] = [];
    for (let n = 1; n <= 19; n++) {
        const tex = tryGetTexture(sheets, `${p}/RandomWalls/wall_vertical_${n}`);
        if (!tex) break;
        randomVerticalWalls.push(tex);
        randomVerticalWallsNormal.push(tryGetTexture(sheets, `${p}/RandomWalls/wall_vertical_${n}_normal`));
    }

    const pillarTextures: Texture[] = [];
    const pillarNormalTextures: (Texture | null)[] = [];
    for (let n = 1; n <= 19; n++) {
        const tex = tryGetTexture(sheets, `${p}/RandomPillars/pillar_${n}`);
        if (!tex) break;
        pillarTextures.push(tex);
        pillarNormalTextures.push(tryGetTexture(sheets, `${p}/RandomPillars/pillar_${n}_normal`));
    }

    const specialWalls: (SpecialWall | null)[] = [];
    for (let n = 1; n <= 6; n++) {
        const texture = tryGetTexture(sheets, `${p}/SpecialWalls/wall_special_${n}`);
        specialWalls.push(texture ? { texture, normal: tryGetTexture(sheets, `${p}/SpecialWalls/wall_special_${n}_normal`) } : null);
    }

    return {
        ambientazioneId,
        topsOffset: TOPS_OFFSET[ambientazioneId] ?? 48,
        mass,
        massByMaterial,
        wallMaterial,
        massFade: new Map(['N', 'E', 'S', 'O', 'NE', 'SE', 'SO', 'NO'].flatMap((k) => {
            const t = tryGetTexture(sheets, `Grounds/MassaSfuma/sfuma_${k}`);
            return t ? [[k, t] as [string, Texture]] : [];
        })),
        floor,
        floorSheetSide: FLOOR_SHEET_SIDE[ambientazioneId] ?? 0,
        massSheetColumns: MASS_SHEET_COLUMNS[ambientazioneId] ?? 0,
        massSouth: varianti(sheets, `${p}/Massa`, 'sud'),
        path,
        darkCellTexture: getTexture(sheets, 'Grounds/celldark'),
        randomHorizontalWalls,
        randomHorizontalWallsNormal,
        randomVerticalWalls,
        randomVerticalWallsNormal,
        pillarTextures,
        pillarNormalTextures,
        wallHorizontalBreakable: tryGetTexture(sheets, `${p}/wall_horizontal_breakable`),
        wallHorizontalBreakableNormal: tryGetTexture(sheets, `${p}/wall_horizontal_breakable_normal`),
        wallHorizontalBreakable2: tryGetTexture(sheets, `${p}/wall_horizontal_breakable_2`),
        wallHorizontalBreakable2Normal: tryGetTexture(sheets, `${p}/wall_horizontal_breakable_2_normal`),
        wallHorizontalBroken: tryGetTexture(sheets, `${p}/wall_horizontal_broken`),
        wallHorizontalBrokenNormal: tryGetTexture(sheets, `${p}/wall_horizontal_broken_normal`),
        wallVerticalBreakable: tryGetTexture(sheets, `${p}/wall_vertical_breakable`),
        wallVerticalBreakableNormal: tryGetTexture(sheets, `${p}/wall_vertical_breakable_normal`),
        wallVerticalBrokenA: tryGetTexture(sheets, `${p}/wall_vertical_broken_A`),
        wallVerticalBrokenANormal: tryGetTexture(sheets, `${p}/wall_vertical_broken_A_normal`),
        wallVerticalBrokenB: tryGetTexture(sheets, `${p}/wall_vertical_broken_B`),
        wallVerticalBrokenBNormal: tryGetTexture(sheets, `${p}/wall_vertical_broken_B_normal`),
        specialWalls,
        ingressoClosed: tryGetTexture(sheets, `${p}/wall_ingresso_closed`),
        ingressoClosedNormal: tryGetTexture(sheets, `${p}/wall_ingresso_closed_normal`),
        ingressoOpen: tryGetTexture(sheets, `${p}/wall_ingresso_open`),
        ingressoOpenNormal: tryGetTexture(sheets, `${p}/wall_ingresso_open_normal`),
        ingressoUp: tryGetTexture(sheets, `${p}/wall_ingresso_up`),
        ingressoUpNormal: tryGetTexture(sheets, `${p}/wall_ingresso_up_normal`),
        uscitaClosed: tryGetTexture(sheets, `${p}/wall_uscita_closed`),
        uscitaClosedNormal: tryGetTexture(sheets, `${p}/wall_uscita_closed_normal`),
        uscitaOpen: tryGetTexture(sheets, `${p}/wall_uscita_open`),
        uscitaOpenNormal: tryGetTexture(sheets, `${p}/wall_uscita_open_normal`),
        uscitaUp: tryGetTexture(sheets, `${p}/wall_uscita_up`),
        uscitaUpNormal: tryGetTexture(sheets, `${p}/wall_uscita_up_normal`),
        uscitaCatene: cateneUscita(sheets),
        uscitaLanterne: lanterneUscita(sheets, p),
        ingressoChiusura: fotogrammi(sheets, `${p}/IngressoChiusura/wall_ingresso_chiusura`),
        uscitaApertura: fotogrammi(sheets, `${p}/UscitaApertura/wall_uscita_apertura`),
    };
}

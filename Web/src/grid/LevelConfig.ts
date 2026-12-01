import { Spritesheet, Texture } from 'pixi.js';
import { getTexture, tryGetTexture } from '../assets/AssetsLoader';
import { SPRITEPACK_MANIFEST } from '../generatedSpritepacks';

export interface LevelConfig {
    envTexturePackId: number;
    groundTextures: Texture[];
    /** Le celle disegnate davvero dal pacco, senza il segnaposto: le trappole ne pescano una a caso. */
    trapGroundTextures: Texture[];
    groundNormalTextures: (Texture | null)[];
    groundSpecTextures: (Texture | null)[];
    riempimentoTextures: Texture[];
    riempimentoNormalTextures: (Texture | null)[];
    /** Maps GroundType enum value → specific texture (Terra1→cell1, Riempimento1→riempimento_1, …) */
    groundTypeToTexture: Map<number, Texture>;
    /** Maps GroundType enum value → normal map texture (null if missing). */
    groundTypeToNormalTexture: Map<number, Texture | null>;
    /** Maps GroundType enum value → specular map texture (null if missing). */
    groundTypeToSpecTexture: Map<number, Texture | null>;
    darkCellTexture: Texture;
    /**
     * La massa dei muri vista dall'alto: il gioco la disegna nel vuoto che tocca una stanza (una cella di
     * spessore, nero oltre). Null se lo strato non ce l'ha ancora: lì il vuoto resta nero.
     */
    massTexture: Texture | null;
    massNormalTexture: Texture | null;
    randomHorizontalWalls: Texture[];
    randomHorizontalWallsNormal: (Texture | null)[];
    randomVerticalWalls: Texture[];
    randomVerticalWallsNormal: (Texture | null)[];
    pillarTextures: Texture[];
    pillarNormalTextures: (Texture | null)[];
    wallHorizontalBreakable: Texture;
    wallHorizontalBroken: Texture;
    wallVerticalBreakable: Texture;
    wallVerticalBrokenA: Texture;
    wallVerticalBrokenB: Texture;
    specialWalls: (Texture | null)[];
    ingressoClosed: Texture | null;
    ingressoClosedNormal: Texture | null;
    ingressoOpen: Texture | null;
    ingressoOpenNormal: Texture | null;
    ingressoUp: Texture | null;
    uscitaClosed: Texture | null;
    uscitaClosedNormal: Texture | null;
    uscitaOpen: Texture | null;
    uscitaOpenNormal: Texture | null;
    uscitaUp: Texture | null;
    wallDoor: Texture | null;
    wallDoorNormal: Texture | null;
    wallDoorUp: Texture | null;
    doorFrames: Texture[];
    doorFrameNormals: (Texture | null)[];
    decalTextures: (Texture | null)[];
    decalNormalTextures: (Texture | null)[];
    dirtyTextures: Texture[];
}

export function createLevelConfig(envPackId: number, sheets: Spritesheet[]): LevelConfig {
    const p = `Grounds/pacco${envPackId}`;

    const groundTextures: Texture[] = [];
    const groundNormalTextures: (Texture | null)[] = [];
    const groundSpecTextures: (Texture | null)[] = [];
    for (let n = 1; n <= 10; n++) {
        const tex = tryGetTexture(sheets, `${p}/cell${n}`);
        if (!tex) break;
        groundTextures.push(tex);
        groundNormalTextures.push(tryGetTexture(sheets, `${p}/cell${n}_normal`));
        groundSpecTextures.push(tryGetTexture(sheets, `${p}/cell${n}_spec`));
    }

    const riempimentoTextures: Texture[] = [];
    const riempimentoNormalTextures: (Texture | null)[] = [];
    for (let n = 1; n <= 13; n++) {
        const tex = tryGetTexture(sheets, `${p}/Riempimento/riempimento_${n}`);
        if (!tex) break;
        riempimentoTextures.push(tex);
        riempimentoNormalTextures.push(tryGetTexture(sheets, `${p}/Riempimento/riempimento_${n}_normal`));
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

    const specialWalls: (Texture | null)[] = [];
    for (let n = 1; n <= 5; n++) {
        specialWalls.push(tryGetTexture(sheets, `${p}/SpecialWalls/wall_special_${n}`));
    }

    const doorFrames: Texture[] = [];
    const doorFrameNormals: (Texture | null)[] = [];
    for (let n = 1; n <= 9; n++) {
        const tex = tryGetTexture(sheets, `${p}/Door/door_${n}`);
        if (tex) {
            doorFrames.push(tex);
            doorFrameNormals.push(tryGetTexture(sheets, `${p}/Door/door_${n}_normal`));
        }
    }

    const decalTextures: (Texture | null)[] = [];
    const decalNormalTextures: (Texture | null)[] = [];
    for (let n = 1; n <= 8; n++) {
        decalTextures.push(tryGetTexture(sheets, `${p}/Decals/decal_${n}`));
        decalNormalTextures.push(tryGetTexture(sheets, `${p}/Decals/decal_${n}_normal`));
    }

    const dirtyTextures: Texture[] = [];
    for (let n = 1; n <= 20; n++) {
        const tex = tryGetTexture(sheets, `${p}/Dirty/dirty_${n}`);
        if (!tex) break;
        dirtyTextures.push(tex);
    }

    // Map each GroundType enum value to its specific texture (Terra1→cell1, Terra2→cell2, …)
    // Terra enum values in order: 1, 6, 9, 10, 11, 12, 13, 14, 15, 16
    const terraEnumValues = [1, 6, 9, 10, 11, 12, 13, 14, 15, 16];
    // Riempimento enum values in order: 8, 17–28
    const riempimentoEnumValues = [8, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28];
    const groundTypeToTexture = new Map<number, Texture>();
    const groundTypeToNormalTexture = new Map<number, Texture | null>();
    const groundTypeToSpecTexture = new Map<number, Texture | null>();
    const fallbackTex = groundTextures[0];
    for (let i = 0; i < terraEnumValues.length; i++) {
        const tex = groundTextures[i] ?? fallbackTex;
        if (tex) groundTypeToTexture.set(terraEnumValues[i]!, tex);
        groundTypeToNormalTexture.set(terraEnumValues[i]!, groundNormalTextures[i] ?? null);
        groundTypeToSpecTexture.set(terraEnumValues[i]!, groundSpecTextures[i] ?? null);
    }
    for (let i = 0; i < riempimentoEnumValues.length; i++) {
        const tex = riempimentoTextures[i];
        if (tex) groundTypeToTexture.set(riempimentoEnumValues[i]!, tex);
        groundTypeToNormalTexture.set(riempimentoEnumValues[i]!, riempimentoNormalTextures[i] ?? null);
    }

    // Il manifest sa quali celle sono il segnaposto comune ai pacchi (real: false): un pacco con 4 celle vere ha
    // cell5 segnaposto, e una trappola che lo pescasse si vedrebbe come un riquadro vuoto.
    const realCells = SPRITEPACK_MANIFEST[envPackId]?.cells ?? [];
    const trapGroundTextures = groundTextures.filter((_, i) => realCells[i]?.real ?? true);

    return {
        envTexturePackId: envPackId,
        massTexture: tryGetTexture(sheets, `${p}/massa`),
        massNormalTexture: tryGetTexture(sheets, `${p}/massa_normal`),
        groundTextures,
        trapGroundTextures,
        groundNormalTextures,
        groundSpecTextures,
        riempimentoTextures,
        riempimentoNormalTextures,
        darkCellTexture: getTexture(sheets, 'Grounds/celldark'),
        randomHorizontalWalls,
        randomHorizontalWallsNormal,
        randomVerticalWalls,
        randomVerticalWallsNormal,
        pillarTextures,
        pillarNormalTextures,
        wallHorizontalBreakable: getTexture(sheets, `${p}/wall_horizontal_breakable`),
        wallHorizontalBroken: getTexture(sheets, `${p}/wall_horizontal_broken`),
        wallVerticalBreakable: getTexture(sheets, `${p}/wall_vertical_breakable`),
        wallVerticalBrokenA: getTexture(sheets, `${p}/wall_vertical_broken_A`),
        wallVerticalBrokenB: getTexture(sheets, `${p}/wall_vertical_broken_B`),
        specialWalls,
        ingressoClosed: tryGetTexture(sheets, `${p}/wall_ingresso_closed`),
        ingressoClosedNormal: tryGetTexture(sheets, `${p}/wall_ingresso_closed_normal`),
        ingressoOpen: tryGetTexture(sheets, `${p}/wall_ingresso_open`),
        ingressoOpenNormal: tryGetTexture(sheets, `${p}/wall_ingresso_open_normal`),
        ingressoUp: tryGetTexture(sheets, `${p}/wall_ingresso_up`),
        uscitaClosed: tryGetTexture(sheets, `${p}/wall_uscita_closed`),
        uscitaClosedNormal: tryGetTexture(sheets, `${p}/wall_uscita_closed_normal`),
        uscitaOpen: tryGetTexture(sheets, `${p}/wall_uscita_open`),
        uscitaOpenNormal: tryGetTexture(sheets, `${p}/wall_uscita_open_normal`),
        uscitaUp: tryGetTexture(sheets, `${p}/wall_uscita_up`),
        wallDoor: tryGetTexture(sheets, `${p}/wall_door`),
        wallDoorNormal: tryGetTexture(sheets, `${p}/wall_door_normal`),
        wallDoorUp: tryGetTexture(sheets, `${p}/wall_door_up`),
        doorFrames,
        doorFrameNormals,
        decalTextures,
        decalNormalTextures,
        dirtyTextures,
        groundTypeToTexture,
        groundTypeToNormalTexture,
        groundTypeToSpecTexture,
    };
}

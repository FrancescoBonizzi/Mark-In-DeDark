import { Assets, Spritesheet, Texture } from 'pixi.js';
import { SPRITE_SHEETS } from '../generatedSpritepacks';
import { AssetsRoot } from './constants';
import type MarkInDeDarkAssets from './MarkInDeDarkAssets';

const spriteSheetsRoot = `${AssetsRoot}assets/images/spriteSheets`;

export const loadAssets = async (): Promise<MarkInDeDarkAssets> => {
    const spriteSheets = await Promise.all(
        SPRITE_SHEETS.map(s => Assets.load<Spritesheet>(`${spriteSheetsRoot}/${s.json}`))
    );
    return { spriteSheets };
};

export const tryGetTexture = (sheets: Spritesheet[], name: string): Texture | null => {
    for (const sheet of sheets) {
        const tex = sheet.textures[name];
        if (tex) return tex;
    }
    return null;
};

export const getTexture = (sheets: Spritesheet[], name: string): Texture => {
    const tex = tryGetTexture(sheets, name);
    if (!tex) throw new Error(`Texture "${name}" not found in any spritesheet`);
    return tex;
};

/**
 * Un pacco (strato) può sostituire qualunque sprite comune mettendolo allo stesso percorso sotto la sua cartella:
 * `Objects/Brazier/brazier_lit_1` diventa `Grounds/pacco1/Objects/Brazier/brazier_lit_1`. Si chiede un gruppo
 * intero (un oggetto con la sua normal, tutti i fotogrammi di un'animazione): viene tutto dal pacco o tutto dalla
 * versione comune. Un gruppo rifatto a metà mescolerebbe due grane (una normal a grana pixel sotto un colore a
 * grana fine): il caricamento si ferma dicendo cosa manca al pacco.
 */
export const getPackTextures = (sheets: Spritesheet[], packId: number, names: readonly string[]): Texture[] => {
    const delPacco = names.map((n) => tryGetTexture(sheets, `Grounds/pacco${packId}/${n}`));
    if (delPacco.every((t) => t === null)) return names.map((n) => getTexture(sheets, n));
    const mancanti = names.filter((_, i) => delPacco[i] === null);
    if (mancanti.length > 0) {
        throw new Error(`Il pacco ${packId} ha rifatto solo una parte del gruppo: mancano ${mancanti.join(', ')}.`);
    }
    return delPacco as Texture[];
};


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
 * `Objects/Brazier/brazier_lit_1` diventa `Grounds/pacco1/Objects/Brazier/brazier_lit_1`. Senza la sua versione,
 * vale quella comune.
 */
export const getPackTexture = (sheets: Spritesheet[], packId: number, name: string): Texture =>
    tryGetTexture(sheets, `Grounds/pacco${packId}/${name}`) ?? getTexture(sheets, name);


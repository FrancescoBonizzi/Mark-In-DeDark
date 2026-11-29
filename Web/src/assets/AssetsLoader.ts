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

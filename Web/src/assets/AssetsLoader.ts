import { Assets, Spritesheet, Texture } from 'pixi.js';
import { SPRITE_SHEETS } from '../generatedAmbientazioni';
import { AssetsRoot } from './constants';
import type MarkInDeDarkAssets from './MarkInDeDarkAssets';

const spriteSheetsRoot = `${AssetsRoot}assets/images/spriteSheets`;

export const loadAssets = async (): Promise<MarkInDeDarkAssets> => {
    const spriteSheets = await Promise.all(
        SPRITE_SHEETS.map(s => Assets.load<Spritesheet>(`${spriteSheetsRoot}/${s.json}`))
    );
    return { spriteSheets };
};

/** Pezzi da terra: la loro `_spec` è quella del pavimento (grigia, per la maschera dell'alone), non un materiale. */
const PEZZO_DA_TERRA = /(^|\/)(Pavimento|Sentiero)\/|^Effects\/footprint_|^Grounds\/trap\//;

/**
 * Specular degli oggetti: per ogni normal dell'atlas a grana fine, la sua `_spec` (R = intensità, G = lucentezza),
 * se c'è; le fa `pulisci-immagini.py luce`. Restano fuori i pezzi da terra, la cui `_spec` ha il formato del
 * pavimento: una cella di pavimento che finisce fra gli oggetti riflette come oggi, cioè niente. La grana pixel non
 * ha specular di oggetti. ShadowSystem la usa per disegnare la specular degli oggetti dal container delle normal.
 */
export const objectSpeculars = (sheets: Spritesheet[]): Map<Texture, Texture> => {
    const out = new Map<Texture, Texture>();
    SPRITE_SHEETS.forEach((info, i) => {
        if (!info.json.startsWith('fine-')) return;
        const textures = sheets[i]!.textures;
        for (const [name, normal] of Object.entries(textures)) {
            if (!name.endsWith('_normal') || PEZZO_DA_TERRA.test(name)) continue;
            const spec = textures[`${name.slice(0, -'_normal'.length)}_spec`];
            if (!spec) continue;
            if (spec.orig.width !== normal.orig.width || spec.orig.height !== normal.orig.height) {
                throw new Error(`La specular di "${name}" non ha la misura della sua normal.`);
            }
            out.set(normal, spec);
        }
    });
    return out;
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
 * Un'ambientazione può sostituire qualunque sprite comune mettendolo allo stesso percorso sotto la sua cartella:
 * `Objects/Brazier/brazier_lit_1` diventa `Grounds/ambientazione1/Objects/Brazier/brazier_lit_1`. Si chiede un gruppo
 * intero (un oggetto con la sua normal, tutti i fotogrammi di un'animazione): viene tutto dall'ambientazione o tutto dalla
 * versione comune. Un gruppo rifatto a metà mescolerebbe due grane (una normal a grana pixel sotto un colore a
 * grana fine): il caricamento si ferma dicendo cosa manca all'ambientazione.
 */
export const getAmbientazioneTextures = (sheets: Spritesheet[], ambientazioneId: number, names: readonly string[]): Texture[] => {
    const dellAmbientazione = names.map((n) => tryGetTexture(sheets, `Grounds/ambientazione${ambientazioneId}/${n}`));
    if (dellAmbientazione.every((t) => t === null)) return names.map((n) => getTexture(sheets, n));
    const mancanti = names.filter((_, i) => dellAmbientazione[i] === null);
    if (mancanti.length > 0) {
        throw new Error(`L'ambientazione ${ambientazioneId} ha rifatto solo una parte del gruppo: mancano ${mancanti.join(', ')}.`);
    }
    return dellAmbientazione as Texture[];
};

/** Quante varianti dell'oggetto a terra (`Objects/object_passable_N`) disegna l'ambientazione: una, se usa quella comune. */
export const countPassableVariants = (sheets: Spritesheet[], ambientazioneId: number): number => {
    let n = 1;
    while (tryGetTexture(sheets, `Grounds/ambientazione${ambientazioneId}/Objects/object_passable_${n + 1}`)) n++;
    return n;
};


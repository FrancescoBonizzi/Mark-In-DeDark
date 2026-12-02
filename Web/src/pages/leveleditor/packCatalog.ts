/**
 * packCatalog.ts — Disponibilità texture e preview per pack ambiente.
 *
 * Tutti i dati provengono da generatedSpritepacks.ts, generato a build-time
 * da scripts/generate-spritepack-manifest.ts scansionando gli spritesheet JSON.
 * Non modificare i dati qui — rigenera il manifesto.
 */

import {
    PACK_IDS,
    SPRITEPACK_MANIFEST,
    SPRITE_SHEETS,
    type FrameCoord,
} from '../../generatedSpritepacks';

// ---------------------------------------------------------------------------
// Interfaccia pubblica
// ---------------------------------------------------------------------------

export interface PackAvailability {
    /** Per ogni muro speciale (valore 11..16): com'è disegnato nel pacco, o null se il pacco non ha l'immagine. */
    specialWalls: ReadonlyMap<number, 'intero' | 'appoggiato' | null>;
    /** Celle (per valore di terreno) che il pacco non sa disegnare: l'editor le blocca. */
    missingGrounds: ReadonlySet<number>;
    /** Muri (per valore) che il pacco non sa disegnare, muri speciali senza immagine compresi. */
    missingWalls: ReadonlySet<number>;
    /** Oggetti (per valore) che il pacco non sa disegnare. */
    missingObjects: ReadonlySet<number>;
}

/**
 * Cosa ha il pacco. Si disegna solo ciò che i livelli dell'ambientazione usano (decisione del 01/12/2026), quindi
 * l'editor blocca i pezzi senza immagine: chi disegna un livello non può usare qualcosa che non c'è.
 */
export function getPackAvailability(packId: number): PackAvailability {
    const pd = SPRITEPACK_MANIFEST[packId];
    const specialWalls = new Map<number, 'intero' | 'appoggiato' | null>();
    for (let slot = 0; slot < 6; slot++) specialWalls.set(11 + slot, pd?.specials[slot]?.kind ?? null);
    const a = pd?.available;
    const missingGrounds = new Set<number>();
    if (!a?.sentiero) missingGrounds.add(2);
    if (!a?.trappola) missingGrounds.add(3);
    const missingWalls = new Set<number>([...specialWalls].filter(([, k]) => k === null).map(([v]) => v));
    if (!a?.fragile) missingWalls.add(2);
    if (!a?.porta) missingWalls.add(3);
    const missingObjects = new Set<number>();
    if (!a?.lucina) missingObjects.add(12);
    if (!a?.ostacolo1) missingObjects.add(13);
    if (!a?.ostacolo2) missingObjects.add(14);
    if (!a?.ostacolo3) missingObjects.add(15);
    return { specialWalls, missingGrounds, missingWalls, missingObjects };
}

// ---------------------------------------------------------------------------
// Preview canvas
// ---------------------------------------------------------------------------

// Una cella misura 192 unità di mondo: l'anteprima la mostra in 48 pixel, cioè 1:1 per l'atlas `pixel` (scala
// 0.25) e ridotta di 2/3 per l'atlas `fine` (scala 0.375); i frame più alti o più bassi si riducono mantenendo
// le proporzioni.
const PREVIEW_CELL_SIZE = 48;

const imageCache = new Map<string, HTMLImageElement>();

function loadImage(url: string): Promise<HTMLImageElement> {
    const cached = imageCache.get(url);
    if (cached) return Promise.resolve(cached);
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => { imageCache.set(url, img); resolve(img); };
        img.onerror = () => reject(new Error(`Impossibile caricare: ${url}`));
        img.src = url;
    });
}

/**
 * Renderizza la preview delle texture del pack nel container.
 * Sezioni: Pavimento | Sentiero | Massa | Muri speciali
 */
export function renderPackPreview(
    packId: number,
    container: HTMLElement,
    assetsRoot: string
): void {
    container.innerHTML = '';

    const pd = SPRITEPACK_MANIFEST[packId];
    if (!pd) return;

    const canvases: Array<{ canvas: HTMLCanvasElement; frame: FrameCoord }> = [];

    function makeItem(frame: FrameCoord, label: string): void {
        const wrapper = document.createElement('div');
        wrapper.className = 'pack-preview-item';

        const canvas = document.createElement('canvas');
        canvas.width  = PREVIEW_CELL_SIZE;
        canvas.height = PREVIEW_CELL_SIZE;
        canvas.className = 'pack-preview-cell';
        canvas.title = label;

        const lbl = document.createElement('span');
        lbl.className = 'pack-preview-item-label';
        lbl.textContent = label;

        wrapper.appendChild(canvas);
        wrapper.appendChild(lbl);
        container.appendChild(wrapper);
        canvases.push({ canvas, frame });
    }

    function addSep(): void {
        const sep = document.createElement('div');
        sep.className = 'pack-preview-sep';
        container.appendChild(sep);
    }

    // Pavimento (varianti), sentiero (pezzi per maschera delle vicine), massa dei muri, muri speciali
    pd.floor.forEach((frame, idx) => makeItem(frame, `Pav${idx + 1}`));
    const pathEntries = Object.entries(pd.path);
    if (pathEntries.length > 0) {
        addSep();
        pathEntries.forEach(([mask, frame]) => makeItem(frame, `Sent ${mask}`));
    }
    if (pd.mass) {
        addSep();
        makeItem(pd.mass, 'Massa');
    }
    if (pd.specials.some(sp => sp)) {
        addSep();
        pd.specials.forEach((sp, idx) => {
            if (sp) makeItem(sp.frame, `S${idx + 1}`);
        });
    }

    // Carica spritesheet e disegna
    const neededSS = new Set(canvases.map(c => c.frame.ss));
    neededSS.forEach(ssIdx => {
        const url = `${assetsRoot}assets/images/spriteSheets/${SPRITE_SHEETS[ssIdx]!.image}`;
        loadImage(url).then(img => {
            for (const { canvas, frame } of canvases) {
                if (frame.ss !== ssIdx) continue;
                const ctx = canvas.getContext('2d');
                if (!ctx) continue;
                // Pixel per unità di mondo dell'anteprima diviso pixel per unità dell'atlas.
                const grana = 0.25 / SPRITE_SHEETS[ssIdx]!.scale;
                ctx.clearRect(0, 0, PREVIEW_CELL_SIZE, PREVIEW_CELL_SIZE);
                const s = Math.min(grana, PREVIEW_CELL_SIZE / frame.w, PREVIEW_CELL_SIZE / frame.h);
                // Ridotta, a scatti salterebbe righe e colonne: meglio sfumare. Ingrandita di un intero resta netta.
                ctx.imageSmoothingEnabled = !Number.isInteger(s);
                const w = frame.w * s, h = frame.h * s;
                ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h,
                                   (PREVIEW_CELL_SIZE - w) / 2, (PREVIEW_CELL_SIZE - h) / 2, w, h);
            }
        }).catch(() => {
            for (const { canvas, frame } of canvases) {
                if (frame.ss !== ssIdx) continue;
                const ctx = canvas.getContext('2d');
                if (!ctx) continue;
                ctx.fillStyle = '#3a1020';
                ctx.fillRect(0, 0, PREVIEW_CELL_SIZE, PREVIEW_CELL_SIZE);
            }
        });
    });
}

/** Pack disponibili (da manifesto generato). */
export { PACK_IDS };

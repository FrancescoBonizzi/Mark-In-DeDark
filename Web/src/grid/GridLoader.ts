import { WallTypes } from './enums';
import type { CellData, GridBundle } from './GridTypes';
import { loadLevelText } from '../assets/LevelLoader';

/** L'intestazione del formato dei livelli; un file con un'altra intestazione non si legge (vedi `enums.ts`). */
export const LEVEL_FORMAT_HEADER = 'GameGridSerializerV5';

function parseWallType(s: string | undefined): WallTypes {
    if (s === undefined || s === '') return WallTypes.Niente;
    return Number(s) as WallTypes;
}

/**
 * Legge un livello nel formato V5: intestazione, nome, `righe|colonne`, ambientazione, poi una riga per cella
 * `riga|colonna|terreno|oggetto|dati|sopra|destra|sotto|sinistra|testo`. I numeri del V4 avevano altri
 * significati: un file V4 si rifiuta invece di leggerlo male.
 */
export function parseLevel(text: string): GridBundle {
    const lines = text.replace(/\r/g, '').trim().split('\n');

    const header = lines[0]?.trim();
    if (header !== LEVEL_FORMAT_HEADER) {
        throw new Error(
            header === 'GameGridSerializerV4'
                ? 'Livello nel formato V4, che non si legge più: va convertito con scripts/converti-livelli-v5.ts.'
                : `Formato del livello non valido: attesa l'intestazione ${LEVEL_FORMAT_HEADER}.`,
        );
    }

    const levelName = (lines[1] ?? '').trim();
    const headerParts = lines[2]!.split('|');
    const rows = Number(headerParts[0]);
    const cols = Number(headerParts[1]);
    const ambientazioneId = Number(lines[3]!.split('|')[0]);

    // Initialize grid[col][row] with nulls
    const grid: (CellData | null)[][] = Array.from(
        { length: cols },
        () => new Array<CellData | null>(rows).fill(null)
    );

    for (let i = 4; i < lines.length; i++) {
        const line = lines[i]!.trim();
        if (!line) continue;

        const parts = line.split('|');
        const row = Number(parts[0]);
        const col = Number(parts[1]);

        if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

        const objectTypeRaw = parts[3];
        grid[col]![row] = {
            groundType: Number(parts[2] ?? 0),
            objectType: objectTypeRaw !== undefined && objectTypeRaw !== '' ? Number(objectTypeRaw) : null,
            objectAdditionalData: parts[4] ?? '',
            top: parseWallType(parts[5]),
            right: parseWallType(parts[6]),
            bottom: parseWallType(parts[7]),
            left: parseWallType(parts[8]),
            stringCode: parts[9] ?? '',
        };
    }

    return { rows, columns: cols, ambientazioneId, levelName, grid };
}

export async function loadAndParseLevel(folder: string, levelId: number): Promise<GridBundle> {
    const text = await loadLevelText(folder, levelId);
    return parseLevel(text);
}

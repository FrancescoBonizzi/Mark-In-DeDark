import { LEVEL_FORMAT_HEADER } from './GridLoader';
import type { CellData, GridBundle } from './GridTypes';

function isEmpty(cell: CellData): boolean {
    return cell.groundType === 0 && cell.objectType === null && !cell.stringCode &&
        !cell.top && !cell.right && !cell.bottom && !cell.left;
}

/**
 * Serializza un GridBundle nel formato .mark V5 (vedi `parseLevel`).
 * Itera row 0..rows-1, col 0..cols-1 e salta le celle che non portano niente.
 */
export function serializeMark(bundle: GridBundle): string {
    const lines: string[] = [
        LEVEL_FORMAT_HEADER,
        bundle.levelName,
        `${bundle.rows}|${bundle.columns}`,
        `${bundle.envTexturePackId}`,
    ];

    for (let row = 0; row < bundle.rows; row++) {
        for (let col = 0; col < bundle.columns; col++) {
            const cell: CellData | null = bundle.grid[col]?.[row] ?? null;
            if (!cell || isEmpty(cell)) continue;

            const objStr = cell.objectType !== null ? String(cell.objectType) : '';
            lines.push([
                row,
                col,
                cell.groundType,
                objStr,
                cell.objectAdditionalData,
                cell.top,
                cell.right,
                cell.bottom,
                cell.left,
                cell.stringCode,
            ].join('|'));
        }
    }

    return lines.join('\n') + '\n';
}

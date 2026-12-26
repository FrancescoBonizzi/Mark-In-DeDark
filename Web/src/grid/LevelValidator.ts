/**
 * LevelValidator.ts — Validatore dei livelli .mark (formato V5), uno solo per l'editor nel browser e per
 * `scripts/validate-level.ts` da riga di comando.
 */

import { AMBIENTAZIONE_IDS } from '../generatedAmbientazioni';
import { WALL_FURNITURE_OBJECTS, wallFurnitureProblem } from './wallFurniture';

// ---------------------------------------------------------------------------
// Costanti (valori di enums.ts, ricopiati perché i const enum spariscono a runtime)
// ---------------------------------------------------------------------------

const VALID_GROUND_TYPES = new Set([0, 1, 2, 3]);
const GROUND_TRAP = 3;
const WALKABLE_GROUND_TYPES = new Set([1, 2, 3]);

const GROUND_TYPE_NAMES: Record<number, string> = {
    0: 'Vuoto', 1: 'Pavimento', 2: 'Sentiero', 3: 'Trappola',
};

const VALID_OBJECT_TYPES = new Set([2, 4, 5, 6, 7, 8, 10, 12, 13, 14, 15, 16, 17, 18]);

const OBJECT_TYPE_NAMES: Record<number, string> = {
    2: 'Chiave', 4: 'Candele',
    5: 'Zombie', 6: 'Scheletro', 7: 'Goblin', 8: 'Taurus', 10: 'Ghost',
    12: 'Lucina', 13: 'OggettoNonPassabile1', 14: 'OggettoNonPassabile2',
    15: 'OggettoPassabile1', 16: 'ArredoAMuro1', 17: 'ArredoAMuro2', 18: 'Ricordo',
};

const ENEMY_TYPES = new Set([5, 6, 7, 8, 10]);
const ENEMY_TYPES_WITH_WAYPOINT = new Set([5, 6, 7, 8, 10]);

const WALL_INGRESSO = 5;
const WALL_USCITA = 6;
const SPECIAL_WALLS = new Set([11, 12, 13, 14, 15, 16]);
const VALID_WALL_TYPES = new Set([0, 1, 2, 3, 5, 6, ...SPECIAL_WALLS]);

const WALL_TYPE_NAMES: Record<number, string> = {
    0: 'Niente', 1: 'Muro', 2: 'Fragile', 3: 'Fragile2', 5: 'Ingresso', 6: 'Uscita',
    11: 'Speciale1', 12: 'Speciale2', 13: 'Speciale3', 14: 'Speciale4', 15: 'Speciale5', 16: 'Speciale6',
};

const OPENABLE_WALLS = new Set([0]);
/** Con un Taurus nel livello anche il muro fragile: lo sfonda solo la sua carica. */
const OPENABLE_WALLS_WITH_TAURUS = new Set([0, 2, 3]);
const OBJECT_TAURUS = 8;
const OBJECT_GHOST = 10;
const OBJECT_RICORDO = 18;
const UNPASSABLE_OBJECTS = new Set([13, 14]);

const EXPECTED_ROWS = 25;
const EXPECTED_COLS = 45;

// ---------------------------------------------------------------------------
// Strutture dati interne
// ---------------------------------------------------------------------------

interface CellEntry {
    lineNumber: number;
    row: number;
    col: number;
    groundType: number;
    objectType: number | null;
    objectAdditionalData: string;
    wallTop: number;
    wallRight: number;
    wallBottom: number;
    wallLeft: number;
    text: string;
}

export interface ValidationResult {
    errors: string[];
    warnings: string[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isInt(s: string): boolean {
    return /^-?\d+$/.test(s.trim());
}

function manhattanDistance(r1: number, c1: number, r2: number, c2: number): number {
    return Math.abs(r1 - r2) + Math.abs(c1 - c2);
}

/** Le celle a cui si arriva camminando da `da`: fra due celle non ci deve essere un muro pieno, da nessuna delle due parti. */
function celleRaggiungibili(da: CellEntry, celle: ReadonlyMap<string, CellEntry>, passaggi: ReadonlySet<number>): Set<CellEntry> {
    const viste = new Set([da]);
    const coda = [da];
    for (let c = coda.pop(); c; c = coda.pop()) {
        const vicine = [
            [c.wallTop, celle.get(`${c.col},${c.row - 1}`), 'wallBottom'],
            [c.wallBottom, celle.get(`${c.col},${c.row + 1}`), 'wallTop'],
            [c.wallLeft, celle.get(`${c.col - 1},${c.row}`), 'wallRight'],
            [c.wallRight, celle.get(`${c.col + 1},${c.row}`), 'wallLeft'],
        ] as const;
        for (const [muro, vicina, muroVicina] of vicine) {
            if (!vicina || viste.has(vicina) || !WALKABLE_GROUND_TYPES.has(vicina.groundType)) continue;
            if (!passaggi.has(muro) || !passaggi.has(vicina[muroVicina])) continue;
            if (vicina.objectType !== null && UNPASSABLE_OBJECTS.has(vicina.objectType)) continue;
            viste.add(vicina);
            coda.push(vicina);
        }
    }
    return viste;
}

// ---------------------------------------------------------------------------
// Validazione principale
// ---------------------------------------------------------------------------

export function validateLevel(text: string): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const addError = (msg: string) => errors.push(`ERRORE: ${msg}`);
    const addWarning = (msg: string) => warnings.push(`AVVISO: ${msg}`);

    const rawLines = text.replace(/\r/g, '').split('\n');
    const lines = rawLines.map((l, i) => ({ content: l.trim(), lineNumber: i + 1 }));
    // Dopo l'intestazione la riga del nome conta anche vuota (l'editor la scrive così): si prende per posizione,
    // altrimenti al suo posto si leggerebbe la riga delle dimensioni.
    const primaPiena = lines.findIndex(l => l.content.length > 0);
    const nonEmpty = primaPiena < 0 ? [] : [
        lines[primaPiena]!,
        ...(lines[primaPiena + 1] ? [lines[primaPiena + 1]!] : []),
        ...lines.slice(primaPiena + 2).filter(l => l.content.length > 0),
    ];

    // Header
    if (nonEmpty.length === 0) {
        addError('Il file è vuoto.');
        return { errors, warnings };
    }

    const headerLine = nonEmpty[0]!;
    if (headerLine.content !== 'GameGridSerializerV5') {
        addError(
            `Riga ${headerLine.lineNumber}: header non valido. ` +
            `Trovato: "${headerLine.content}", atteso: "GameGridSerializerV5".`
        );
        return { errors, warnings };
    }

    // Riga 2 il nome, riga 3 le dimensioni
    if (nonEmpty.length < 3 || nonEmpty[1]!.content.includes('|')) {
        addError('Mancano il nome del livello o le dimensioni.');
        return { errors, warnings };
    }
    if (nonEmpty[1]!.content.length === 0) addWarning('Il livello non ha un nome.');

    let nextIdx = 2;
    const dimLine = nonEmpty[nextIdx]!;
    nextIdx++;
    const dimParts = dimLine.content.split('|');
    if (dimParts.length !== 2 || !isInt(dimParts[0]!) || !isInt(dimParts[1]!)) {
        addError(`Riga ${dimLine.lineNumber}: formato dimensioni non valido. Atteso "RIGHE|COLONNE".`);
        return { errors, warnings };
    }

    const rows = parseInt(dimParts[0]!, 10);
    const cols = parseInt(dimParts[1]!, 10);

    if (rows !== EXPECTED_ROWS || cols !== EXPECTED_COLS) {
        addError(
            `Riga ${dimLine.lineNumber}: dimensioni errate. ` +
            `Atteso ${EXPECTED_ROWS}|${EXPECTED_COLS}, trovato ${rows}|${cols}.`
        );
    }

    // Configurazione ambiente
    if (nonEmpty.length <= nextIdx) {
        addError('Mancano configurazione ambiente e celle.');
        return { errors, warnings };
    }

    const envLine = nonEmpty[nextIdx]!;
    nextIdx++;
    if (!isInt(envLine.content)) {
        addError(`Riga ${envLine.lineNumber}: l'ambientazione "${envLine.content}" non è un numero.`);
    } else {
        const ambientazione = parseInt(envLine.content, 10);
        if (!AMBIENTAZIONE_IDS.includes(ambientazione)) {
            addError(`Riga ${envLine.lineNumber}: l'ambientazione ${ambientazione} non esiste (ci sono ${AMBIENTAZIONE_IDS.join(', ')}).`);
        }
    }

    // Celle
    const cellLines = nonEmpty.slice(nextIdx);
    const parsedCells: CellEntry[] = [];
    const seenPositions = new Map<string, number>();

    for (const { content, lineNumber } of cellLines) {
        const parts = content.split('|');

        if (parts.length < 9) {
            addError(
                `Riga ${lineNumber}: cella con ${parts.length} campi (minimo 9). Contenuto: "${content}".`
            );
            continue;
        }

        const rowStr = parts[0]!.trim();
        const colStr = parts[1]!.trim();

        if (!isInt(rowStr) || !isInt(colStr)) {
            addError(`Riga ${lineNumber}: ROW o COL non interi (ROW="${rowStr}", COL="${colStr}").`);
            continue;
        }

        const row = parseInt(rowStr, 10);
        const col = parseInt(colStr, 10);

        if (row < 0 || row >= EXPECTED_ROWS) {
            addError(`Riga ${lineNumber}: ROW=${row} fuori dai limiti (0–${EXPECTED_ROWS - 1}).`);
            continue;
        }
        if (col < 0 || col >= EXPECTED_COLS) {
            addError(`Riga ${lineNumber}: COL=${col} fuori dai limiti (0–${EXPECTED_COLS - 1}).`);
            continue;
        }

        const posKey = `${row},${col}`;
        if (seenPositions.has(posKey)) {
            addError(
                `Riga ${lineNumber}: posizione (ROW=${row}, COL=${col}) già definita ` +
                `alla riga ${seenPositions.get(posKey)!}.`
            );
            continue;
        }
        seenPositions.set(posKey, lineNumber);

        const groundStr = parts[2]!.trim();
        if (!isInt(groundStr)) {
            addError(`Riga ${lineNumber}: GROUND="${groundStr}" non intero (cella ${row},${col}).`);
            continue;
        }
        const groundType = parseInt(groundStr, 10);
        if (!VALID_GROUND_TYPES.has(groundType)) {
            addError(
                `Riga ${lineNumber}: GROUND=${groundType} non riconosciuto ` +
                `(cella ${row},${col}).`
            );
            continue;
        }

        const objectStr = parts[3]!.trim();
        let objectType: number | null = null;
        if (objectStr !== '') {
            if (!isInt(objectStr)) {
                addError(`Riga ${lineNumber}: OBJECT="${objectStr}" non intero (cella ${row},${col}).`);
                continue;
            }
            objectType = parseInt(objectStr, 10);
            if (!VALID_OBJECT_TYPES.has(objectType)) {
                addError(
                    `Riga ${lineNumber}: OBJECT=${objectType} non riconosciuto (cella ${row},${col}).`
                );
                continue;
            }
        }

        const objectAdditionalData = parts[4]!.trim();

        const wallNames = ['TOP', 'RIGHT', 'BOTTOM', 'LEFT'];
        const wallValues: number[] = [];
        let wallError = false;
        for (let w = 0; w < 4; w++) {
            const wallStr = parts[5 + w]!.trim();
            if (!isInt(wallStr)) {
                addError(`Riga ${lineNumber}: muro ${wallNames[w]}="${wallStr}" non intero (cella ${row},${col}).`);
                wallError = true;
                break;
            }
            const wallVal = parseInt(wallStr, 10);
            if (!VALID_WALL_TYPES.has(wallVal)) {
                addError(
                    `Riga ${lineNumber}: muro ${wallNames[w]}=${wallVal} ` +
                    `("${WALL_TYPE_NAMES[wallVal] ?? 'sconosciuto'}") non riconosciuto (cella ${row},${col}).`
                );
                wallError = true;
                break;
            }
            wallValues.push(wallVal);
        }
        if (wallError) continue;

        if ([wallValues[1]!, wallValues[3]!].some(w => SPECIAL_WALLS.has(w) || w === WALL_INGRESSO || w === WALL_USCITA)) {
            addError(
                `Riga ${lineNumber}: muri speciali, ingresso e uscita stanno solo sopra o sotto, non sui lati ` +
                `(cella ${row},${col}).`
            );
        }
        if (wallValues[2] === WALL_INGRESSO || wallValues[2] === WALL_USCITA) {
            addError(`Riga ${lineNumber}: ingresso e uscita stanno solo sul lato superiore (cella ${row},${col}).`);
        }

        parsedCells.push({
            lineNumber, row, col, groundType, objectType, objectAdditionalData,
            wallTop: wallValues[0]!, wallRight: wallValues[1]!,
            wallBottom: wallValues[2]!, wallLeft: wallValues[3]!,
            text: parts[9] ?? '',
        });
    }

    // --- Validazioni semantiche ---

    // Mark parte dalla cella del portone d'ingresso, l'uscita è la cella del portone d'uscita.
    const players = parsedCells.filter(c => c.wallTop === WALL_INGRESSO);
    const exits   = parsedCells.filter(c => c.wallTop === WALL_USCITA);
    const keys    = parsedCells.filter(c => c.objectType === 2);
    const candles = parsedCells.filter(c => c.objectType === 4);
    const enemies = parsedCells.filter(c => c.objectType !== null && ENEMY_TYPES.has(c.objectType));

    // Ingresso
    if (players.length === 0) {
        addError('Manca il portone d\'ingresso (muro Ingresso): Mark non ha da dove partire.');
    } else if (players.length > 1) {
        const positions = players.map(p => `(${p.row},${p.col})`).join(', ');
        addError(`${players.length} portoni d'ingresso — deve essercene esattamente 1. Trovati: ${positions}.`);
    }

    for (const player of players) {
        if (!WALKABLE_GROUND_TYPES.has(player.groundType)) {
            const groundName = GROUND_TYPE_NAMES[player.groundType] ?? String(player.groundType);
            addError(`L'ingresso (riga ${player.lineNumber}) è su terreno "${groundName}" non percorribile.`);
        }
    }
    for (const exit of exits) {
        if (!WALKABLE_GROUND_TYPES.has(exit.groundType)) {
            const groundName = GROUND_TYPE_NAMES[exit.groundType] ?? String(exit.groundType);
            addError(`L'uscita (riga ${exit.lineNumber}) è su terreno "${groundName}" non percorribile.`);
        }
    }

    // Uscita
    if (exits.length === 0) {
        addError('Manca il portone d\'uscita (muro Uscita). Il livello non può essere completato.');
    } else if (exits.length > 1) {
        const positions = exits.map(p => `(${p.row},${p.col})`).join(', ');
        addError(`${exits.length} portoni d'uscita — deve essercene esattamente 1. Trovati: ${positions}.`);
    }

    // Chiave
    if (keys.length === 0) {
        addWarning('Nessuna chiave (OBJECT=2). Senza chiave l\'uscita non si apre mai.');
    }

    // Candele
    if (candles.length === 0) {
        addWarning('Nessun pacco di candele (OBJECT=4). Il gioco è praticamente ingiocabile senza luce.');
    }

    // Ricordi segreti: il nastrino segna un testo
    const memories = parsedCells.filter(c => c.objectType === OBJECT_RICORDO);
    for (const c of memories) {
        if (c.text === '') addError(`Il ricordo (${c.row},${c.col}) non ha un testo: va messo nella cella di un testo.`);
    }

    // Dati candele
    for (const cell of candles) {
        const data = cell.objectAdditionalData;
        if (data !== '' && (!isInt(data) || parseInt(data, 10) <= 0)) {
            addError(
                `Riga ${cell.lineNumber}: il pacco candele (${cell.row},${cell.col}) ` +
                `ha OBJ_DATA="${data}" non valido. Deve essere un intero positivo o vuoto.`
            );
        }
    }

    // Distanza giocatore-nemici
    if (players.length === 1) {
        const player = players[0]!;
        for (const enemy of enemies) {
            const dist = manhattanDistance(player.row, player.col, enemy.row, enemy.col);
            const enemyName = OBJECT_TYPE_NAMES[enemy.objectType!] ?? String(enemy.objectType);
            if (dist < 3) {
                addWarning(
                    `${enemyName} (${enemy.row},${enemy.col}) a distanza ${dist} dallo spawn ` +
                    `(${player.row},${player.col}). Raccomandati almeno 3–4 celle.`
                );
            }
        }
    }

    // Formato waypoint nemici
    const waypointPattern = /^[A-Za-z]+-\d+-\d+$/;
    const waypointGroups = new Map<string, number[]>();

    for (const cell of parsedCells) {
        if (cell.objectType === null || !ENEMY_TYPES_WITH_WAYPOINT.has(cell.objectType)) continue;
        const data = cell.objectAdditionalData;
        if (data === '') continue;

        if (!waypointPattern.test(data)) {
            const enemyName = OBJECT_TYPE_NAMES[cell.objectType] ?? String(cell.objectType);
            addError(
                `Riga ${cell.lineNumber}: ${enemyName} (${cell.row},${cell.col}) ` +
                `ha OBJ_DATA="${data}" formato waypoint non valido. ` +
                `Atteso: "PREFIX-GRUPPO-INDICE" (es. "Z-1-2").`
            );
            continue;
        }

        const parts = data.split('-');
        const prefix = parts[0]!;
        const group = parts[1]!;
        const idx = parseInt(parts[2]!, 10);
        const groupKey = `${prefix}-${group}`;

        if (!waypointGroups.has(groupKey)) waypointGroups.set(groupKey, []);
        waypointGroups.get(groupKey)!.push(idx);
    }

    for (const [groupKey, indices] of waypointGroups) {
        if (!indices.includes(1)) {
            addError(
                `Il gruppo waypoint "${groupKey}" non contiene l'indice 1. ` +
                `Trovati: [${indices.sort((a, b) => a - b).join(', ')}].`
            );
        }
        const uniqueIndices = new Set(indices);
        if (uniqueIndices.size !== indices.length) {
            const dups = indices.filter((v, i, arr) => arr.indexOf(v) !== i);
            addWarning(`Il gruppo waypoint "${groupKey}" ha indici duplicati: [${dups.join(', ')}].`);
        }
    }

    // Nemici su terreno percorribile
    for (const enemy of enemies) {
        const enemyName = OBJECT_TYPE_NAMES[enemy.objectType!] ?? String(enemy.objectType);
        if (!WALKABLE_GROUND_TYPES.has(enemy.groundType)) {
            addError(
                `Riga ${enemy.lineNumber}: ${enemyName} (${enemy.row},${enemy.col}) ` +
                `è sul vuoto. I nemici devono essere su terreno percorribile.`
            );
        }
    }

    // Doppio muro: se cella A ha muro su un lato, la cella adiacente non deve averlo sul lato opposto
    const cellMap = new Map<string, CellEntry>();
    for (const c of parsedCells) cellMap.set(`${c.col},${c.row}`, c);

    const reportedPairs = new Set<string>();
    for (const cell of parsedCells) {
        const checks: Array<{ myWall: number; adjCol: number; adjRow: number; adjWallKey: 'wallTop'|'wallRight'|'wallBottom'|'wallLeft'; sideLabel: string }> = [
            { myWall: cell.wallTop,    adjCol: cell.col,     adjRow: cell.row - 1, adjWallKey: 'wallBottom', sideLabel: 'Top' },
            { myWall: cell.wallBottom, adjCol: cell.col,     adjRow: cell.row + 1, adjWallKey: 'wallTop',    sideLabel: 'Bottom' },
            { myWall: cell.wallLeft,   adjCol: cell.col - 1, adjRow: cell.row,     adjWallKey: 'wallRight',  sideLabel: 'Left' },
            { myWall: cell.wallRight,  adjCol: cell.col + 1, adjRow: cell.row,     adjWallKey: 'wallLeft',   sideLabel: 'Right' },
        ];
        for (const { myWall, adjCol, adjRow, adjWallKey, sideLabel } of checks) {
            if (myWall === 0) continue;
            const adj = cellMap.get(`${adjCol},${adjRow}`);
            if (!adj) continue;
            if (adj[adjWallKey] === 0) continue;
            const pairKey = [
                `${cell.col},${cell.row},${sideLabel}`,
                `${adjCol},${adjRow}`,
            ].sort().join('|');
            if (reportedPairs.has(pairKey)) continue;
            reportedPairs.add(pairKey);
            addWarning(
                `Muro doppio tra (${cell.row},${cell.col}) lato ${sideLabel} e ` +
                `(${adjRow},${adjCol}): stesso confine fisico definito due volte.`
            );
        }
    }

    // Raggiungibilità
    const passaggi = enemies.some(c => c.objectType === OBJECT_TAURUS) ? OPENABLE_WALLS_WITH_TAURUS : OPENABLE_WALLS;
    if (players.length === 1) {
        const raggiungibili = celleRaggiungibili(players[0]!, cellMap, passaggi);
        for (const [celle, nome] of [[keys, 'La chiave'], [exits, 'L\'uscita']] as const) {
            for (const c of celle) {
                if (!raggiungibili.has(c)) addError(`${nome} (${c.row},${c.col}) non si raggiunge dall'ingresso: il livello non si può finire.`);
            }
        }
        for (const c of candles) {
            if (!raggiungibili.has(c)) addWarning(`Il pacco di candele (${c.row},${c.col}) non si raggiunge dall'ingresso.`);
        }
        for (const c of memories) {
            if (!raggiungibili.has(c)) addWarning(`Il ricordo (${c.row},${c.col}) non si raggiunge dall'ingresso.`);
        }
    }

    // Tappe di uno stesso giro separate da un muro: il mostro resta dov'è e colpisce a vuoto. Il Ghost passa i muri.
    const giri = new Map<string, CellEntry[]>();
    for (const c of enemies) {
        if (c.objectType === OBJECT_GHOST || !waypointPattern.test(c.objectAdditionalData)) continue;
        const giro = c.objectAdditionalData.slice(0, c.objectAdditionalData.lastIndexOf('-'));
        giri.set(giro, [...(giri.get(giro) ?? []), c]);
    }
    for (const [giro, tappe] of giri) {
        const raggiungibili = celleRaggiungibili(tappe[0]!, cellMap, passaggi);
        for (const c of tappe) {
            if (!raggiungibili.has(c)) addError(`Giro "${giro}": la tappa (${c.row},${c.col}) non si raggiunge dalla tappa (${tappe[0]!.row},${tappe[0]!.col}).`);
        }
    }

    // Trappole: un muro sopra o sotto copre mezza cella, e la lastra non si riconosce.
    for (const cell of parsedCells) {
        if (cell.groundType !== GROUND_TRAP) continue;
        const sopra = cellMap.get(`${cell.col},${cell.row - 1}`), sotto = cellMap.get(`${cell.col},${cell.row + 1}`);
        const muroSopra = cell.wallTop !== 0 || !sopra || !WALKABLE_GROUND_TYPES.has(sopra.groundType) || sopra.wallBottom !== 0;
        const muroSotto = cell.wallBottom !== 0 || !sotto || !WALKABLE_GROUND_TYPES.has(sotto.groundType) || sotto.wallTop !== 0;
        if (muroSopra || muroSotto) addWarning(`La trappola (${cell.row},${cell.col}) è coperta per metà dal muro ${muroSopra ? 'sopra' : 'sotto'}: si vede intera solo con il pavimento sopra e sotto.`);
    }

    // Arredi a muro: solo sotto un muro (la stessa regola dell'editor e del gioco)
    const comeCella = (c: CellEntry) => ({ groundType: c.groundType, top: c.wallTop, bottom: c.wallBottom });
    for (const cell of parsedCells) {
        if (cell.objectType === null || !WALL_FURNITURE_OBJECTS.has(cell.objectType)) continue;
        const sopra = cellMap.get(`${cell.col},${cell.row - 1}`);
        const problema = wallFurnitureProblem(comeCella(cell), sopra ? comeCella(sopra) : null);
        if (problema) addError(`Riga ${cell.lineNumber}: l'arredo a muro in (${cell.row},${cell.col}) ${problema}.`);
    }

    return { errors, warnings };
}

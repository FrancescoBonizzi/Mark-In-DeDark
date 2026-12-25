/**
 * editorTypes.ts — Lookup maps runtime per il Level Editor.
 *
 * I `const enum` di enums.ts sono cancellati a compile time:
 * questi array/mappe forniscono i valori numerici a runtime per
 * iterare nei radio button e fare lookup O(1) nel rendering.
 */

export const enum EditorAction {
    Ground = 0,
    Wall = 1,
    Object = 2,
    Enemy = 3,
    Text = 4,
}

/** Valore sentinella per il bottone "Testo" nella sidebar Oggetti */
export const TEXT_MODE_SENTINEL = -1;

// ---------------------------------------------------------------------------
// Ground entries
// ---------------------------------------------------------------------------

export interface GroundEntry {
    value: number;
    label: string;
    color: string;
}

// Le celle del formato V5 (enums.ts GroundTypes): si dipinge solo dove si cammina.
export const GROUND_ENTRIES: GroundEntry[] = [
    { value: 0, label: 'Vuoto',     color: '#000000' },
    { value: 1, label: 'Pavimento', color: '#6E2233' },
    { value: 2, label: 'Sentiero',  color: '#5a7a3a' },
    { value: 3, label: 'Trappola',  color: '#00FFFF' },
];

export const GROUND_COLOR_MAP: Record<number, string> = Object.fromEntries(
    GROUND_ENTRIES.map(e => [e.value, e.color])
);

// ---------------------------------------------------------------------------
// Wall entries
// ---------------------------------------------------------------------------

export interface WallEntry {
    value: number;
    label: string;
    code: string;
    color: string;
}

// I muri del formato V5 (enums.ts WallTypes). Gli speciali stanno solo sopra e sotto.
export const WALL_ENTRIES: WallEntry[] = [
    { value: 0,  label: 'No muro',    code: '',   color: '#555555' },
    { value: 1,  label: 'Muro',       code: 'M',  color: '#008000' },
    { value: 11, label: 'Speciale 1', code: 'S1', color: '#EE82EE' },
    { value: 12, label: 'Speciale 2', code: 'S2', color: '#EE82EE' },
    { value: 13, label: 'Speciale 3', code: 'S3', color: '#EE82EE' },
    { value: 14, label: 'Speciale 4', code: 'S4', color: '#EE82EE' },
    { value: 15, label: 'Speciale 5', code: 'S5', color: '#EE82EE' },
    { value: 16, label: 'Speciale 6', code: 'S6', color: '#EE82EE' },
    { value: 2,  label: 'Fragile',    code: 'MB', color: '#FF0000' },
    { value: 3,  label: 'Fragile 2',  code: 'M2', color: '#FF0000' },
    { value: 5,  label: 'Ingresso',   code: 'I',  color: '#006868' },
    { value: 6,  label: 'Uscita',     code: 'U',  color: '#006868' },
];

/** I muri speciali (Speciale 1-6): solo sopra e sotto. */
export const SPECIAL_WALL_VALUES: ReadonlySet<number> = new Set([11, 12, 13, 14, 15, 16]);
/** Ingresso e Uscita: uno per livello, solo sopra. Mettendone un altro, il precedente si sposta. */
export const WALL_INGRESSO = 5;
export const WALL_USCITA = 6;

export const WALL_COLOR_MAP: Record<number, string> = Object.fromEntries(
    WALL_ENTRIES.map(e => [e.value, e.color])
);

export const WALL_CODE_MAP: Record<number, string> = Object.fromEntries(
    WALL_ENTRIES.map(e => [e.value, e.code])
);

// ---------------------------------------------------------------------------
// Object entries (tab "Oggetti" — non nemici)
// ---------------------------------------------------------------------------

export interface ObjectEntry {
    value: number;
    label: string;
    emoji: string;
}

export const OBJECT_ENTRIES: ObjectEntry[] = [
    { value: -1, label: 'Testo (A)',           emoji: 'A' },
    { value: 0,  label: 'Cancella',           emoji: '✕' },
    { value: 2,  label: 'Chiave',             emoji: '🗝' },
    { value: 4,  label: 'Candele',            emoji: '🕯' },
    { value: 12, label: 'Lucina',             emoji: '🔥' },
    { value: 13, label: 'OggettoNonPass.1',   emoji: '🪨' },
    { value: 14, label: 'OggettoNonPass.2',   emoji: '🏛' },
    { value: 15, label: 'OggettoPass.1',      emoji: '🏺' },
    { value: 16, label: 'Arredo a muro 1',    emoji: '🪑' },
    { value: 17, label: 'Arredo a muro 2',    emoji: '🗄' },
    { value: 18, label: 'Ricordo (con testo)', emoji: '🎀' },
];

// ---------------------------------------------------------------------------
// Enemy entries (tab "Nemici")
// ---------------------------------------------------------------------------

export const ENEMY_ENTRIES: ObjectEntry[] = [
    { value: 5,  label: 'Zombie',   emoji: '🧟' },
    { value: 6,  label: 'Scheletro', emoji: '💀' },
    { value: 7,  label: 'Goblin',   emoji: '👺' },
    { value: 8,  label: 'Taurus',   emoji: '🐂' },
    { value: 10, label: 'Ghost',    emoji: '👻' },
];

// Emoji usata nella cella per ogni ObjectType
export const OBJECT_LABEL_MAP: Record<number, string> = {
    2:  '🗝',
    4:  '🕯',
    5:  '🧟',
    6:  '💀',
    7:  '👺',
    8:  '🐂',
    10: '👻',
    12: '🔥',
    13: '🪨',
    14: '🏛',
    15: '🏺',
    16: '🪑',
    17: '🗄',
    18: '🎀',
};

// Singleton: un solo esemplare per livello (Chiave=2, Goblin=7). Partenza e uscita le portano i muri Ingresso e
// Uscita, unici anche loro (vedi setWallType).
export const SINGLETON_OBJECTS: Set<number> = new Set([2, 7]);

// Nemici: richiedono prompt per il path identifier
export const ENEMY_OBJECT_VALUES: Set<number> = new Set([5, 6, 7, 8, 10]);

// Tipi che richiedono prompt (candele=4 per quantità; nemici per path)
export const NEEDS_PROMPT_OBJECTS: Set<number> = new Set([4, 5, 6, 7, 8, 10]);

// Prefisso waypoint per tipo nemico (usato per auto-generazione ID)
export const ENEMY_PREFIX_MAP: Record<number, string> = {
    5:  'Z',  // Zombie
    6:  'S',  // Scheletro
    7:  'G',  // Goblin
    8:  'T',  // Taurus
    10: 'H',  // Ghost
};

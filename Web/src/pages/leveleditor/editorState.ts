import { serializeMark } from "../../grid/GridSerializer";
import type { CellData, GridBundle } from "../../grid/GridTypes";
import {
  EditorAction,
  SINGLETON_OBJECTS,
  SPECIAL_WALL_VALUES,
  WALL_INGRESSO,
  WALL_USCITA,
} from "./editorTypes";

// Posizione muro (speculare a WallPositions enum)
export const WP_TOP = 0;
export const WP_RIGHT = 1;
export const WP_LEFT = 2;
export const WP_BOTTOM = 3;

export interface EditorState {
  grid: GridBundle;
  currentAction: EditorAction;
  selectedGround: number;
  selectedWall: number;
  selectedObject: number;
  hoveredCell: { col: number; row: number } | null;
  lastSavedSnapshot: string;
  currentFilename: string;
  singletonPlaced: Set<number>;
  /** Gruppo corrente per l'auto-generazione waypoint nemici (default 1) */
  currentWaypointGroup: number;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createEmptyState(): EditorState {
  const ROWS = 25;
  const COLS = 45;
  const grid: (CellData | null)[][] = Array.from({ length: COLS }, () =>
    new Array<CellData | null>(ROWS).fill(null),
  );
  const bundle: GridBundle = {
    rows: ROWS,
    columns: COLS,
    envTexturePackId: 1,
    levelName: "Nuovo livello",
    grid,
  };
  return {
    grid: bundle,
    currentAction: EditorAction.Ground,
    selectedGround: 1, // Pavimento
    selectedWall: 1, // Occludente
    selectedObject: 0, // Cancella
    hoveredCell: null,
    lastSavedSnapshot: serializeMark(bundle),
    currentFilename: "nuovo-livello.mark",
    singletonPlaced: new Set(),
    currentWaypointGroup: 1,
  };
}

export function createStateFromBundle(
  bundle: GridBundle,
  filename: string,
): EditorState {
  const singletonPlaced = new Set<number>();
  for (let col = 0; col < bundle.columns; col++) {
    for (let row = 0; row < bundle.rows; row++) {
      const cell = bundle.grid[col]?.[row];
      if (cell?.objectType != null && SINGLETON_OBJECTS.has(cell.objectType)) {
        singletonPlaced.add(cell.objectType);
      }
    }
  }
  return {
    grid: bundle,
    currentAction: EditorAction.Ground,
    selectedGround: 1,
    selectedWall: 1,
    selectedObject: 0,
    hoveredCell: null,
    lastSavedSnapshot: serializeMark(bundle),
    currentFilename: filename,
    singletonPlaced,
    currentWaypointGroup: 1,
  };
}

// ---------------------------------------------------------------------------
// Cell helpers
// ---------------------------------------------------------------------------

export function ensureCell(
  grid: GridBundle,
  col: number,
  row: number,
): CellData {
  let cell = grid.grid[col]?.[row] ?? null;
  if (!cell) {
    cell = {
      groundType: 0,
      objectType: null,
      objectAdditionalData: "",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      stringCode: "",
    };
    grid.grid[col]![row] = cell;
  }
  return cell;
}

// ---------------------------------------------------------------------------
// Mutazioni
// ---------------------------------------------------------------------------

export function setGroundType(
  state: EditorState,
  col: number,
  row: number,
  type: number,
): void {
  const cell = ensureCell(state.grid, col, row);
  cell.groundType = type;
  // Il vuoto non porta oggetti né testi: si cancellano (come il riempimento nel C#)
  if (type === 0) {
    if (cell.objectType !== null && SINGLETON_OBJECTS.has(cell.objectType)) {
      state.singletonPlaced.delete(cell.objectType);
    }
    cell.objectType = null;
    cell.objectAdditionalData = "";
    cell.stringCode = "";
  }
}

/** Ingresso e Uscita solo sopra; i muri speciali solo sopra o sotto (sui lati il gioco li disegna normali). */
function wallPositionError(wallType: number, wallPosition: number): string | undefined {
  if ((wallType === WALL_INGRESSO || wallType === WALL_USCITA) && wallPosition !== WP_TOP) {
    return "Ingresso/Uscita è ammesso solo sul lato superiore.";
  }
  if (SPECIAL_WALL_VALUES.has(wallType) && (wallPosition === WP_LEFT || wallPosition === WP_RIGHT)) {
    return "I muri speciali si mettono solo sopra o sotto.";
  }
  return undefined;
}

// Delta (dCol, dRow) per raggiungere la cella adiacente sul lato indicato
const ADJACENT_DELTA: Record<number, [number, number]> = {
  [WP_TOP]: [0, -1],
  [WP_BOTTOM]: [0, +1],
  [WP_LEFT]: [-1, 0],
  [WP_RIGHT]: [+1, 0],
};

// Lato opposto per la regola del doppio muro
const OPPOSITE_WALL: Record<number, number> = {
  [WP_TOP]: WP_BOTTOM,
  [WP_BOTTOM]: WP_TOP,
  [WP_LEFT]: WP_RIGHT,
  [WP_RIGHT]: WP_LEFT,
};

export interface SetWallResult {
  ok: boolean;
  reason: string | undefined;
  /** La cella da cui è stato tolto l'Ingresso o l'Uscita precedente, da ridisegnare. */
  moved?: { col: number; row: number } | undefined;
}

export function setWallType(
  state: EditorState,
  col: number,
  row: number,
  wallType: number,
  wallPosition: number,
): SetWallResult {
  const positionError = wallPositionError(wallType, wallPosition);
  if (positionError) return { ok: false, reason: positionError };

  if (wallType !== 0) {
    const [dColExt, dRowExt] = ADJACENT_DELTA[wallPosition]!;
    const adjColExt = col + dColExt;
    const adjRowExt = row + dRowExt;

    // Regola "solo interni": la cella adiacente deve esistere e essere nella griglia
    if (
      adjColExt < 0 ||
      adjColExt >= state.grid.columns ||
      adjRowExt < 0 ||
      adjRowExt >= state.grid.rows
    ) {
      return {
        ok: false,
        reason:
          "I muri possono essere piazzati solo tra celle esistenti (non sul bordo esterno della mappa).",
      };
    }
  }

  // Regola doppio muro: se sto aggiungendo un muro (wallType != 0),
  // la cella adiacente non può già avere un muro sul lato opposto.
  if (wallType !== 0) {
    const [dCol, dRow] = ADJACENT_DELTA[wallPosition]!;
    const adjCol = col + dCol;
    const adjRow = row + dRow;
    if (
      adjCol >= 0 &&
      adjCol < state.grid.columns &&
      adjRow >= 0 &&
      adjRow < state.grid.rows
    ) {
      const adjCell = state.grid.grid[adjCol]?.[adjRow];
      if (adjCell) {
        const oppSide = OPPOSITE_WALL[wallPosition]!;
        const adjWall =
          oppSide === WP_TOP
            ? adjCell.top
            : oppSide === WP_RIGHT
              ? adjCell.right
              : oppSide === WP_LEFT
                ? adjCell.left
                : adjCell.bottom;
        if (adjWall !== 0) {
          return {
            ok: false,
            reason:
              "Muro doppio: la cella adiacente ha già un muro su questo confine.",
          };
        }
      }
    }
  }

  // Ingresso e Uscita sono unici: mettendone uno nuovo, il precedente si toglie.
  let moved: { col: number; row: number } | undefined;
  if (wallType === WALL_INGRESSO || wallType === WALL_USCITA) {
    for (let c = 0; c < state.grid.columns; c++) {
      for (let r = 0; r < state.grid.rows; r++) {
        const other = state.grid.grid[c]?.[r];
        if (other && other.top === wallType && (c !== col || r !== row)) {
          other.top = 0;
          moved = { col: c, row: r };
        }
      }
    }
  }

  const cell = ensureCell(state.grid, col, row);
  if ((wallType === WALL_INGRESSO || wallType === WALL_USCITA) && cell.groundType === 0) {
    cell.groundType = 1; // Mark parte, o esce, da questa cella: deve essere percorribile
  }
  switch (wallPosition) {
    case WP_TOP:
      cell.top = wallType;
      break;
    case WP_RIGHT:
      cell.right = wallType;
      break;
    case WP_LEFT:
      cell.left = wallType;
      break;
    case WP_BOTTOM:
      cell.bottom = wallType;
      break;
  }
  return { ok: true, reason: undefined, moved };
}

export function setObjectType(
  state: EditorState,
  col: number,
  row: number,
  objectType: number | null,
  additionalData: string = "",
): void {
  const cell = ensureCell(state.grid, col, row);

  // Rimuovi il vecchio singleton tracking
  if (cell.objectType !== null && SINGLETON_OBJECTS.has(cell.objectType)) {
    state.singletonPlaced.delete(cell.objectType);
  }

  if (objectType === null || objectType === 0) {
    // Cancella oggetto
    cell.objectType = null;
    cell.objectAdditionalData = "";
    cell.stringCode = "";
  } else {
    // Un oggetto sta sul pavimento: sul vuoto, la cella diventa pavimento
    if (cell.groundType === 0) {
      cell.groundType = 1;
    }
    cell.objectType = objectType;
    cell.objectAdditionalData = additionalData;

    // Tracking singleton
    if (SINGLETON_OBJECTS.has(objectType)) {
      state.singletonPlaced.add(objectType);
    }
  }
}

export function setStringCode(
  state: EditorState,
  col: number,
  row: number,
  code: string,
): void {
  const cell = ensureCell(state.grid, col, row);
  cell.stringCode = code;
  // Un testo sta sul pavimento: sul vuoto, la cella diventa pavimento
  if (cell.groundType === 0) {
    cell.groundType = 1;
  }
}

export function isDirty(state: EditorState): boolean {
  return serializeMark(state.grid) !== state.lastSavedSnapshot;
}

export function markSaved(state: EditorState): void {
  state.lastSavedSnapshot = serializeMark(state.grid);
}

import { CAMPAIGN_FOLDER } from "../assets/LevelLoader";
import { LEVELS } from "../generatedLevelManifest";

const FINISHED_KEY = "mark-livelli-finiti";
/** I livelli aperti, dal meno al più recente. */
const OPENED_KEY = "mark-livelli-aperti";
/** I nastrini raccolti, ognuno col suo livello e la sua cella. */
const MEMORIES_KEY = "mark-ricordi";
/** Vale solo per questa scheda: la partita appena vinta, per la pagina che lo dice. */
const LAST_WIN_KEY = "mark-ultima-vittoria";

export interface Win {
  folder: string;
  levelId: number;
}

function readList<T>(key: string, type: "number" | "string"): T[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? saved.filter((v) => typeof v === type) as T[] : [];
  } catch {
    return [];
  }
}

function writeList(key: string, list: readonly (number | string)[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Memoria del browser bloccata: vale solo per questa partita, che non legge niente da qui.
  }
}

const readFinished = () => readList<number>(FINISHED_KEY, "number");
const readOpened = () => readList<number>(OPENED_KEY, "number").filter(exists);
const exists = (levelId: number) => LEVELS.some((l) => l.id === levelId);

/** Un livello si è aperto: solo quelli della campagna contano, qui e sotto, l'anteprima dell'editor no. */
export function markOpened(folder: string, levelId: number): void {
  if (folder !== CAMPAIGN_FOLDER || !exists(levelId)) return;
  writeList(OPENED_KEY, [...readOpened().filter((id) => id !== levelId), levelId]);
}

/** Mark è uscito da un livello: si apre quello dopo, e finita la campagna il primo. */
export function markFinished(folder: string, levelId: number): void {
  if (folder !== CAMPAIGN_FOLDER) return;
  writeList(FINISHED_KEY, [...new Set([...readFinished(), levelId])].sort((a, b) => a - b));
  markOpened(folder, exists(levelId + 1) ? levelId + 1 : 1);
}

/**
 * Il livello da cui riprendere: il più lontano raggiunto, anche dopo averne rigiocato uno vecchio. Finita la campagna la discesa
 * ricomincia, e vale l'ultimo aperto.
 */
export function levelToResume(): number {
  const finished = readFinished();
  const opened = readOpened();
  if (finished.includes(LEVELS[LEVELS.length - 1]!.id)) return opened[opened.length - 1] ?? 1;
  return Math.max(1, ...opened, ...finished.map((id) => id + 1).filter(exists));
}

/** I livelli di cui si può dire il nome: aperti, o subito dopo uno finito. Gli altri lo tengono nascosto. */
export function reachedLevels(): ReadonlySet<number> {
  const finished = readFinished();
  return new Set([1, ...finished, ...finished.map((id) => id + 1), ...readOpened()]);
}

export const memoryKey = (levelId: number, row: number, col: number): string => `${levelId}:${row}:${col}`;

export function markMemoryFound(folder: string, levelId: number, row: number, col: number): void {
  if (folder !== CAMPAIGN_FOLDER) return;
  writeList(MEMORIES_KEY, [...foundMemories(folder).add(memoryKey(levelId, row, col))]);
}

/** Le chiavi (`memoryKey`) dei ricordi già trovati. */
export function foundMemories(folder: string): Set<string> {
  return new Set(folder === CAMPAIGN_FOLDER ? readList<string>(MEMORIES_KEY, "string") : []);
}

export function saveLastWin(win: Win): void {
  try {
    sessionStorage.setItem(LAST_WIN_KEY, JSON.stringify(win));
  } catch {
    // Memoria del browser bloccata: invece della pagina di fine livello si apre il menu.
  }
}

export function readLastWin(): Win | null {
  try {
    return JSON.parse(sessionStorage.getItem(LAST_WIN_KEY) ?? "null") as Win | null;
  } catch {
    return null;
  }
}

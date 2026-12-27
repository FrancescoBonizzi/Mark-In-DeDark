import { CAMPAIGN_FOLDER } from "../assets/LevelLoader";
import { LEVELS } from "../generatedLevelManifest";

const FINISHED_KEY = "mark-livelli-finiti";

function readFinished(): Set<number> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FINISHED_KEY) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === "number") : []);
  } catch {
    return new Set();
  }
}

/** Mark è uscito da un livello: solo quelli della campagna contano, l'anteprima dell'editor no. */
export function markFinished(folder: string, levelId: number): void {
  if (folder !== CAMPAIGN_FOLDER) return;
  try {
    localStorage.setItem(FINISHED_KEY, JSON.stringify([...readFinished().add(levelId)].sort((a, b) => a - b)));
  } catch {
    // Memoria del browser bloccata: si riparte dal primo livello.
  }
}

/** Il livello da cui riprendere: quello dopo l'ultimo finito, o il primo se non ce n'è o la campagna è finita. */
export function levelToResume(): number {
  const next = Math.max(0, ...readFinished()) + 1;
  return LEVELS.some((l) => l.id === next) ? next : 1;
}

/**
 * Genera Web/src/generatedLevelManifest.ts dai livelli della campagna, Web/public/assets/levels/default/.
 * Oltre al nome porta i ricordi (oggetto 18) coi loro testi: la pagina che li rilegge non apre i livelli.
 * Eseguire con:
 *   npx tsx Web/scripts/generate-level-manifest.ts
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const levelsDir = path.join(__dirname, "..", "public", "assets", "levels", "default");
const outputFile = path.join(
  __dirname,
  "..",
  "src",
  "generatedLevelManifest.ts",
);

/** Legge il nome dal file .mark (riga 2 se non contiene '|', altrimenti vuoto). */
function readLevelName(filePath: string): string {
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split("\n");
    if (lines.length >= 2 && !lines[1]!.includes("|")) {
      return lines[1]!.trim();
    }
  } catch {
    // file non leggibile: ignora
  }
  return "";
}

/** I campi di una cella nei `.mark` V5: riga|colonna|terreno|oggetto|dato|muri (4)|testo. */
const MEMORY_OBJECT = "18";

function readMemories(filePath: string): MemoryEntry[] {
  return fs.readFileSync(filePath, "utf-8").split(/\r?\n/)
    .map((line) => line.split("|"))
    .filter((f) => f.length === 10 && f[3] === MEMORY_OBJECT)
    .map((f) => ({ row: Number(f[0]), col: Number(f[1]), text: f[9]!.trim() }));
}

interface MemoryEntry {
  row: number;
  col: number;
  text: string;
}

interface LevelEntry {
  id: number;
  name: string;
  memories: MemoryEntry[];
}

// Solo i file col nome numerico (1.mark, 2.mark): draft.mark e simili restano fuori.
const levels: LevelEntry[] = fs
  .readdirSync(levelsDir)
  .filter((f) => /^\d+\.mark$/.test(f))
  .map((f) => {
    const file = path.join(levelsDir, f);
    return { id: parseInt(f, 10), name: readLevelName(file), memories: readMemories(file) };
  })
  .sort((a, b) => a.id - b.id);

const output = `// GENERATO AUTOMATICAMENTE — non modificare manualmente.
// Rigenera con: npx tsx Web/scripts/generate-level-manifest.ts

export interface LevelEntry {
    id: number;
    name: string;
    /** I ricordi del livello, uno per nastrino. */
    memories: readonly { row: number; col: number; text: string }[];
}

export const LEVELS: readonly LevelEntry[] = [
${levels.map((l) => `    { id: ${l.id}, name: ${JSON.stringify(l.name)}, memories: ${JSON.stringify(l.memories)} },`).join("\n")}
];
`;

fs.writeFileSync(outputFile, output, "utf-8");
console.info(`✅ ${levels.length} livelli -> ${path.relative(process.cwd(), outputFile)}`);

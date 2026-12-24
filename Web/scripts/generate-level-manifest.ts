/**
 * Genera Web/src/generatedLevelManifest.ts dai livelli della campagna, Web/public/assets/levels/default/.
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

interface LevelEntry {
  id: number;
  name: string;
}

// Solo i file col nome numerico (1.mark, 2.mark): draft.mark e simili restano fuori.
const levels: LevelEntry[] = fs
  .readdirSync(levelsDir)
  .filter((f) => /^\d+\.mark$/.test(f))
  .map((f) => ({ id: parseInt(f, 10), name: readLevelName(path.join(levelsDir, f)) }))
  .sort((a, b) => a.id - b.id);

const output = `// GENERATO AUTOMATICAMENTE — non modificare manualmente.
// Rigenera con: npx tsx Web/scripts/generate-level-manifest.ts

export interface LevelEntry {
    id: number;
    name: string;
}

export const LEVELS: readonly LevelEntry[] = [
${levels.map((l) => `    { id: ${l.id}, name: ${JSON.stringify(l.name)} },`).join("\n")}
];
`;

fs.writeFileSync(outputFile, output, "utf-8");
console.info(`✅ ${levels.length} livelli -> ${path.relative(process.cwd(), outputFile)}`);

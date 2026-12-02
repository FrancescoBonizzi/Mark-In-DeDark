/**
 * Validatore di livelli .mark — Mark In DeDark
 *
 * Uso:
 *   npx tsx scripts/validate-level.ts <percorso/al/livello.mark>
 *
 * Restituisce exit code 0 se il livello è valido, 1 se ci sono errori.
 * Gli avvertimenti (warning) non alterano l'exit code. Le regole sono quelle dell'editor
 * (src/grid/LevelValidator.ts): una copia sola, così le due non si separano.
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { validateLevel } from '../src/grid/LevelValidator';

// ---------------------------------------------------------------------------
// Entrypoint
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
if (args.length === 0) {
    console.error('Uso: npx tsx scripts/validate-level.ts <percorso/al/livello.mark>');
    process.exit(1);
}

const filePath = resolve(args[0]!);
let content: string;
try {
    content = readFileSync(filePath, 'utf-8');
} catch (err) {
    console.error(`Impossibile leggere il file: ${filePath}`);
    console.error((err as Error).message);
    process.exit(1);
}

console.log(`\nValidazione: ${filePath}\n`);

const { errors, warnings } = validateLevel(content);

if (warnings.length > 0) {
    console.log(`⚠  AVVISI (${warnings.length}):`);
    for (const w of warnings) console.log(w);
    console.log();
}

if (errors.length > 0) {
    console.log(`✗  ERRORI (${errors.length}):`);
    for (const e of errors) console.log(e);
    console.log();
    console.log('Il livello NON è valido.\n');
    process.exit(1);
} else {
    if (warnings.length === 0) {
        console.log('✓  Nessun problema trovato.');
    } else {
        console.log('✓  Nessun errore bloccante (vedi avvisi sopra).');
    }
    console.log('Il livello è valido.\n');
    process.exit(0);
}

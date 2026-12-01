/**
 * Genera Web/src/generatedSpritepacks.ts scansionando gli atlas
 * Web/public/assets/images/spriteSheets/<tipo>-<hash>.json scritti da
 * strumenti/impacchetta-sprite.py.
 *
 * Elenca gli atlas da caricare (SPRITE_SHEETS) e si ferma se un atlas non
 * corrisponde più alle sorgenti in Web/grafica/<tipo>/: chi cambia uno sprite
 * deve reimpacchettare.
 *
 * Per ogni "pacco" trovato nei nomi dei frame (es. Grounds/pacco2/cell1)
 * raccoglie le coordinate {ss, x, y, w, h} (ss = indice in SPRITE_SHEETS) di:
 *   - celle Terra  (Grounds/paccoN/cellM)
 *   - decal        (Grounds/paccoN/Decals/decal_M)
 *   - muri speciali(Grounds/paccoN/SpecialWalls/wall_special_M)
 *   - riempimento  (Grounds/paccoN/Riempimento/riempimento_M)
 *
 * Rileva automaticamente il frame "placeholder" (coordinata usata come
 * fallback quando un pack non ha quella texture) come la coordinata
 * che appare più volte nei dati cells+decals+specwalls.
 *
 * Eseguire con:
 *   npx tsx Web/scripts/generate-spritepack-manifest.ts
 */

import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ssDir = path.join(
  __dirname,
  "..",
  "public",
  "assets",
  "images",
  "spriteSheets",
);
const outFile = path.join(__dirname, "..", "src", "generatedSpritepacks.ts");
const graficaDir = path.join(__dirname, "..", "grafica");

/** Stesso calcolo di hash_sorgenti in strumenti/impacchetta-sprite.py: percorso, NUL, byte, NUL. */
function hashSorgenti(cartella: string): string {
  const files = (fs.readdirSync(cartella, { recursive: true }) as string[])
    .map((f) => f.split(path.sep).join("/"))
    .filter((f) => f.endsWith(".png"))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const h = crypto.createHash("sha256");
  for (const f of files) {
    h.update(Buffer.from(f + "\0", "utf-8"));
    h.update(fs.readFileSync(path.join(cartella, f)));
    h.update(Buffer.from("\0"));
  }
  return h.digest("hex");
}

// ---------------------------------------------------------------------------
// Lettura frame da tutti i JSON
// ---------------------------------------------------------------------------

interface FrameCoord {
  ss: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SheetInfo {
  json: string;
  image: string;
  scale: number;
}

interface RawPackData {
  cells: Map<number, FrameCoord>;
  decals: Map<number, FrameCoord>;
  specwalls: Map<number, FrameCoord>;
  riemp: Map<number, FrameCoord>;
}

const packs = new Map<number, RawPackData>();

function getOrCreate(packId: number): RawPackData {
  if (!packs.has(packId)) {
    packs.set(packId, {
      cells: new Map(),
      decals: new Map(),
      specwalls: new Map(),
      riemp: new Map(),
    });
  }
  return packs.get(packId)!;
}

const ssFiles = fs
  .readdirSync(ssDir)
  .filter((f) => f.endsWith(".json"))
  .sort();
// Un atlas con un nome che il caricamento non riconosce resterebbe fuori in silenzio, e con lui le sue texture.
for (const f of ssFiles) {
  if (!/^[a-z]+-[0-9a-f]+\.json$/.test(f)) {
    throw new Error(`Atlas con un nome non valido: ${f} (atteso <tipo di sole lettere>-<hash>.json).`);
  }
}
const sheets: SheetInfo[] = [];
// Lo stesso nome in due atlas si risolverebbe in modi opposti: il gioco prende il primo (AssetsLoader), questo
// manifest l'ultimo. Un asset rifatto si sposta di atlas, non si copia.
const giaVisti = new Map<string, string>();

for (const file of ssFiles) {
  const ssIdx = sheets.length;
  const data = JSON.parse(fs.readFileSync(path.join(ssDir, file), "utf-8")) as {
    frames: Record<
      string,
      { frame: { x: number; y: number; w: number; h: number } }
    >;
    meta: { image: string; scale: string; sorgenti: string };
  };
  const tipo = file.split("-")[0]!;
  const attuale = hashSorgenti(path.join(graficaDir, tipo));
  if (attuale !== data.meta.sorgenti) {
    throw new Error(
      `L'atlas ${file} non corrisponde alle sorgenti in grafica/${tipo}/: ` +
        `rilancia strumenti/impacchetta-sprite.py (vedi l'intestazione dello script).`,
    );
  }
  sheets.push({ json: file, image: data.meta.image, scale: parseFloat(data.meta.scale) });
  for (const name of Object.keys(data.frames)) {
    const altro = giaVisti.get(name);
    if (altro) throw new Error(`Il frame "${name}" è sia in ${altro} sia in ${file}: spostalo, non copiarlo.`);
    giaVisti.set(name, file);
  }

  for (const [name, val] of Object.entries(data.frames)) {
    const pm = name.match(/pacco(\d+)/);
    if (!pm) continue;
    const packId = parseInt(pm[1]!, 10);
    const { x, y, w, h } = val.frame;
    const coord: FrameCoord = { ss: ssIdx, x, y, w, h };
    const pd = getOrCreate(packId);

    let m: RegExpMatchArray | null;
    if ((m = name.match(/\/cell(\d+)$/)))
      pd.cells.set(parseInt(m[1]!, 10), coord);
    else if ((m = name.match(/\/Decals\/decal_(\d+)$/)))
      pd.decals.set(parseInt(m[1]!, 10), coord);
    else if ((m = name.match(/\/SpecialWalls\/wall_special_(\d+)$/)))
      pd.specwalls.set(parseInt(m[1]!, 10), coord);
    else if ((m = name.match(/\/Riempimento\/riempimento_(\d+)$/)))
      pd.riemp.set(parseInt(m[1]!, 10), coord);
  }
}

// ---------------------------------------------------------------------------
// Rilevamento automatico frame placeholder
// ---------------------------------------------------------------------------

const coordFreq = new Map<string, number>();

for (const pd of packs.values()) {
  for (const section of [pd.cells, pd.decals, pd.specwalls] as Map<
    number,
    FrameCoord
  >[]) {
    for (const c of section.values()) {
      const key = `${c.ss}:${c.x}:${c.y}`;
      coordFreq.set(key, (coordFreq.get(key) ?? 0) + 1);
    }
  }
}

// Il placeholder è la coordinata più frequente
const [placeholderKey] = [...coordFreq.entries()].sort(
  (a, b) => b[1] - a[1],
)[0]!;
const [pss, px, py] = placeholderKey.split(":").map(Number) as [
  number,
  number,
  number,
];
// Il segnaposto è un'immagine ripetuta in più pacchi: se compare una volta sola, la regola ha scelto
// una texture vera e il level editor la nasconderebbe.
if (coordFreq.get(placeholderKey)! < 2) {
  throw new Error("Nessun frame segnaposto: la coordinata più frequente compare una volta sola.");
}
const placeholderFrame = [...packs.values()]
  .flatMap((pd) => [...pd.cells.values(), ...pd.decals.values(), ...pd.specwalls.values()])
  .find((c) => c.ss === pss && c.x === px && c.y === py)!;
const placeholder: FrameCoord = placeholderFrame;

console.info(`\n${"=".repeat(60)}`);
console.info(`  GENERATE-SPRITEPACK-MANIFEST`);
console.info(`  Analizza gli spritesheet JSON e genera il manifesto dei`);
console.info(`  texture pack in generatedSpritepacks.ts`);
console.info(`${"=".repeat(60)}\n`);

console.info(`🔍 Placeholder rilevato: SS${pss} (${px},${py}) — appare ${coordFreq.get(placeholderKey)} volte`);

// ---------------------------------------------------------------------------
// Generazione output TypeScript
// ---------------------------------------------------------------------------

const packIds = [...packs.keys()].sort((a, b) => a - b);
console.info(`🎨 Pack trovati: ${packIds.length} → [${packIds.join(", ")}]`);

function coordStr(c: FrameCoord): string {
  return `{ss:${c.ss},x:${c.x},y:${c.y},w:${c.w},h:${c.h}}`;
}

function isPlaceholder(c: FrameCoord): boolean {
  return (
    c.ss === placeholder.ss && c.x === placeholder.x && c.y === placeholder.y
  );
}

function sectionCode(m: Map<number, FrameCoord>): string {
  const entries = [...m.entries()].sort((a, b) => a[0] - b[0]);
  return (
    "[" +
    entries
      .map(([, c]) => `{frame:${coordStr(c)},real:${!isPlaceholder(c)}}`)
      .join(",") +
    "]"
  );
}

// Riempimento: prendi dal primo pack che li ha (sono identici per tutti)
const riempSource = packs.get(packIds[0]!)!.riemp;
const riempCode =
  "[" +
  [...riempSource.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, c]) => coordStr(c))
    .join(",") +
  "]";

const packsCode = packIds
  .map((id) => {
    const pd = packs.get(id)!;
    return `    ${id}: { cells:${sectionCode(pd.cells)}, decals:${sectionCode(pd.decals)}, specwalls:${sectionCode(pd.specwalls)} },`;
  })
  .join("\n");

const output = `// GENERATO AUTOMATICAMENTE — non modificare manualmente.
// Rigenera con: npx tsx Web/scripts/generate-spritepack-manifest.ts
// oppure tramite: npm run build

export interface FrameCoord { ss: number; x: number; y: number; w: number; h: number }
export interface SpriteSheetInfo { json: string; image: string; scale: number }

/** Atlas da caricare, nell'ordine a cui rimanda FrameCoord.ss. */
export const SPRITE_SHEETS: readonly SpriteSheetInfo[] = ${JSON.stringify(sheets)};
export interface PackFrame   { frame: FrameCoord; real: boolean }

export interface PackData {
    cells:     PackFrame[];  // cell1..N in ordine
    decals:    PackFrame[];  // decal_1..N in ordine
    specwalls: PackFrame[];  // wall_special_1..N in ordine
}

/** Frame placeholder — coordinata usata dai pack che non hanno la texture. */
export const PLACEHOLDER_FRAME: FrameCoord = ${coordStr(placeholder)};

/** Pack disponibili (rilevati dai nomi frame negli spritesheet). */
export const PACK_IDS: readonly number[] = [${packIds.join(", ")}] as const;

/** Frame dei 13 Riempimento — identici per tutti i pack. */
export const RIEMPIMENTO_FRAMES: FrameCoord[] = ${riempCode};

/** Dati per pack: celle, decal, muri speciali con flag real/placeholder. */
export const SPRITEPACK_MANIFEST: Readonly<Record<number, PackData>> = {
${packsCode}
};
`;

fs.writeFileSync(outFile, output, "utf-8");
console.info(`✅ Manifesto spritepacks scritto → ${path.relative(process.cwd(), outFile)}`);

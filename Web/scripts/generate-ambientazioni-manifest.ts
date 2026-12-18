/**
 * Genera Web/src/generatedAmbientazioni.ts scansionando gli atlas
 * Web/public/assets/images/spriteSheets/<tipo>-<hash>.json scritti da
 * strumenti/impacchetta-sprite.py.
 *
 * Elenca gli atlas da caricare (SPRITE_SHEETS) e si ferma se un atlas non
 * corrisponde più alle sorgenti in Web/grafica/<tipo>/: chi cambia uno sprite
 * deve reimpacchettare.
 *
 * Per ogni ambientazione trovata nei nomi dei frame (es. Grounds/ambientazione2/Pavimento/pavimento_1)
 * raccoglie le coordinate {ss, x, y, w, h} (ss = indice in SPRITE_SHEETS) di ciò che l'editor mostra:
 *   - varianti del pavimento (Grounds/ambientazioneN/Pavimento/pavimento_M)
 *   - pezzi del sentiero     (Grounds/ambientazioneN/Sentiero/sentiero_<NESO>)
 *   - massa dei muri         (Grounds/ambientazioneN/Massa/massa_1: l'editor ne mostra la prima variante)
 *   - i sei muri speciali    (Grounds/ambientazioneN/SpecialWalls/wall_special_M interi, wall_decal_M appoggiati)
 *
 * Un'ambientazione ha solo le immagini vere: dove manca un'immagine il gioco ripiega (pavimento al posto del pezzo di
 * sentiero, muro normale al posto dello speciale) e l'editor lo dice.
 *
 * Eseguire con:
 *   npx tsx Web/scripts/generate-ambientazioni-manifest.ts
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
const outFile = path.join(__dirname, "..", "src", "generatedAmbientazioni.ts");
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

interface RawAmbientazioneData {
  floor: Map<number, FrameCoord>;
  path: Map<string, FrameCoord>;
  mass: FrameCoord | null;
  specials: Map<number, { kind: "intero" | "appoggiato"; frame: FrameCoord }>;
}

const ambientazioni = new Map<number, RawAmbientazioneData>();

function getOrCreate(ambientazioneId: number): RawAmbientazioneData {
  if (!ambientazioni.has(ambientazioneId)) {
    ambientazioni.set(ambientazioneId, { floor: new Map(), path: new Map(), mass: null, specials: new Map() });
  }
  return ambientazioni.get(ambientazioneId)!;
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
    const pm = name.match(/ambientazione(\d+)/);
    if (!pm) continue;
    const ambientazioneId = parseInt(pm[1]!, 10);
    const { x, y, w, h } = val.frame;
    const coord: FrameCoord = { ss: ssIdx, x, y, w, h };
    const pd = getOrCreate(ambientazioneId);

    let m: RegExpMatchArray | null;
    if ((m = name.match(/\/Pavimento\/pavimento_(\d+)$/)))
      pd.floor.set(parseInt(m[1]!, 10), coord);
    else if ((m = name.match(/\/Sentiero\/sentiero_([NESO]+|0)$/)))
      pd.path.set(m[1]!, coord);
    else if (/\/ambientazione\d+\/Massa\/massa_1$/.test(name))
      pd.mass = coord;
    else if ((m = name.match(/\/SpecialWalls\/wall_(special|decal)_(\d+)$/))) {
      const slot = parseInt(m[2]!, 10);
      if (slot < 1 || slot > 6) throw new Error(`Muro speciale fuori dagli slot 1-6: ${name}`);
      if (pd.specials.has(slot)) throw new Error(`Lo slot ${slot} dell'ambientazione ${ambientazioneId} ha due immagini (intera e appoggiata).`);
      pd.specials.set(slot, { kind: m[1] === "special" ? "intero" : "appoggiato", frame: coord });
    }
  }
}

console.info(`\n${"=".repeat(60)}`);
console.info(`  GENERATE-AMBIENTAZIONI-MANIFEST`);
console.info(`  Analizza gli spritesheet JSON e genera il manifesto delle`);
console.info(`  ambientazioni in generatedAmbientazioni.ts`);
console.info(`${"=".repeat(60)}\n`);


// ---------------------------------------------------------------------------
// Generazione output TypeScript
// ---------------------------------------------------------------------------

const ambientazioneIds = [...ambientazioni.keys()].sort((a, b) => a - b);
console.info(`🎨 Ambientazioni trovate: ${ambientazioneIds.length} → [${ambientazioneIds.join(", ")}]`);

function coordStr(c: FrameCoord): string {
  return `{ss:${c.ss},x:${c.x},y:${c.y},w:${c.w},h:${c.h}}`;
}

// ---------------------------------------------------------------------------
// Pezzi disponibili per ambientazione: l'editor blocca ciò che l'ambientazione non ha (si disegna solo ciò che i livelli usano).
// Un pezzo c'è se la sua immagine esiste. Ostacoli, braciere e trappola hanno una
// versione comune: vale per le ambientazioni ancora alla grana vecchia; un'ambientazione rifatta (pavimento in `fine`) deve
// avere la sua, sotto la sua cartella (vedi getAmbientazioneTextures).
// ---------------------------------------------------------------------------

function immagineVera(relativo: string): boolean {
  return ["fine", "pixel"].some((grana) => fs.existsSync(path.join(graficaDir, grana, `${relativo}.png`)));
}

function disponibili(id: number): Record<string, boolean> {
  const p = `Grounds/ambientazione${id}`;
  const rifatto = fs.existsSync(path.join(graficaDir, "fine", p, "Pavimento"));
  const comune = (nome: string) => immagineVera(`${p}/${nome}`) || (!rifatto && immagineVera(nome));
  return {
    sentiero: ambientazioni.get(id)!.path.size > 0,
    // gli stessi quattro pezzi che il gioco vuole per disegnare il fragile (WallFactory), altrimenti è un muro normale
    fragile: ["wall_horizontal_breakable", "wall_horizontal_broken", "wall_vertical_breakable", "wall_vertical_broken_A"]
      .every((n) => immagineVera(`${p}/${n}`)),
    porta: immagineVera(`${p}/wall_door`),
    trappola: comune("Grounds/trap/trap_1"),
    lucina: comune("Objects/Brazier/brazier_lit_1"),
    ostacolo1: comune("Objects/object_unpassable_1"),
    ostacolo2: comune("Objects/object_unpassable_2"),
    ostacolo3: comune("Objects/object_passable_1"),
    // solo dell'ambientazione: non c'è una versione comune
    arredo1: immagineVera(`${p}/Objects/arredo_a_muro_1`),
    arredo2: immagineVera(`${p}/Objects/arredo_a_muro_2`),
  };
}

const ambientazioniCode = ambientazioneIds
  .map((id) => {
    const pd = ambientazioni.get(id)!;
    const floor = [...pd.floor.entries()].sort((a, b) => a[0] - b[0]).map(([, c]) => coordStr(c));
    const path = [...pd.path.entries()].sort().map(([k, c]) => `${k}:${coordStr(c)}`);
    const specials = [1, 2, 3, 4, 5, 6].map((slot) => {
      const sp = pd.specials.get(slot);
      return sp ? `{kind:"${sp.kind}",frame:${coordStr(sp.frame)}}` : "null";
    });
    return `    ${id}: { floor:[${floor.join(",")}], path:{${path.join(",")}}, mass:${pd.mass ? coordStr(pd.mass) : "null"}, specials:[${specials.join(",")}], available:${JSON.stringify(disponibili(id))} },`;
  })
  .join("\n");

const output = `// GENERATO AUTOMATICAMENTE — non modificare manualmente.
// Rigenera con: npx tsx Web/scripts/generate-ambientazioni-manifest.ts
// oppure tramite: npm run build

export interface FrameCoord { ss: number; x: number; y: number; w: number; h: number }
export interface SpriteSheetInfo { json: string; image: string; scale: number }

/** Atlas da caricare, nell'ordine a cui rimanda FrameCoord.ss. */
export const SPRITE_SHEETS: readonly SpriteSheetInfo[] = ${JSON.stringify(sheets)};
export interface SpecialWallFrame { kind: "intero" | "appoggiato"; frame: FrameCoord }

export interface AmbientazioneData {
    floor:    FrameCoord[];                        // pavimento_1..N
    path:     Readonly<Record<string, FrameCoord>>; // sentiero per maschera N E S O ("0" se isolato)
    mass:     FrameCoord | null;                   // la massa dei muri attorno alle stanze
    specials: (SpecialWallFrame | null)[];         // slot 1..6, null se l'ambientazione non ha l'immagine
    /** Pezzi che l'ambientazione ha davvero (l'immagine esiste): l'editor blocca gli altri. */
    available: Readonly<Record<"sentiero" | "fragile" | "porta" | "trappola" | "lucina" | "ostacolo1" | "ostacolo2" | "ostacolo3" | "arredo1" | "arredo2", boolean>>;
}

/** Ambientazioni disponibili (rilevate dai nomi frame negli spritesheet). */
export const AMBIENTAZIONE_IDS: readonly number[] = [${ambientazioneIds.join(", ")}] as const;

/** Dati per ambientazione: pavimento, sentiero, massa e muri speciali, solo le immagini che ci sono. */
export const AMBIENTAZIONI_MANIFEST: Readonly<Record<number, AmbientazioneData>> = {
${ambientazioniCode}
};
`;

fs.writeFileSync(outFile, output, "utf-8");
console.info(`✅ Manifesto delle ambientazioni scritto → ${path.relative(process.cwd(), outFile)}`);

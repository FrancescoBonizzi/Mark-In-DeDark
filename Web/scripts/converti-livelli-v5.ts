/**
 * Conversione una tantum dei livelli dal formato V4 al V5 (dicembre 2026), lanciata sui `.mark` di
 * public/assets/levels/ e committata insieme ai file convertiti. Riscrive i file al loro posto; si ferma con un
 * errore, senza scrivere niente, se un livello non torna con le regole qui sotto.
 *
 *   npx tsx scripts/converti-livelli-v5.ts
 *
 * Cosa fa, cella per cella, perché il livello si giochi e si veda come prima:
 * - la vecchia cartella 2 diventa la 1 (i livelli che usavano la vecchia grafica del castello prendono il
 *   giardino, decisione di Francesco);
 * - Terra1 → Pavimento; Terra2-10 → Sentiero nei livelli delle vecchie cartelle 1-2 (lì erano pezzi di siepe), Pavimento
 *   altrove (le mattonelle grosse si perdono); la trappola temporizzata 4 → 3; riempimento e non-cella → vuoto;
 * - i muri: occludente, fragile, ingresso, uscita restano; la porta, tolta dal gioco, diventa un passaggio; Muro1-5 e Decal1-8 vanno nello slot
 *   dell'ambientazione finale (tabella SLOT, la stessa con cui sono state spostate le immagini); su un lato, uno speciale diventa
 *   muro normale (il gioco lo disegnava già così);
 * - i muri scritti su una cella di riempimento (il gioco la creava e ne disegnava i muri) passano sul lato della
 *   cella percorribile vicina; su un confine con due muri resta quello che il gioco creava per primo (ordine per
 *   colonne, poi righe, poi lati sopra-destra-sotto-sinistra; un muro fragile vince sempre), cioè quello che si
 *   vede oggi. I muri delle non-celle non si vedevano e spariscono, come quelli fra due celle non percorribili;
 * - gli oggetti Giocatore e Uscita spariscono: li portano il muro Ingresso e Uscita della stessa cella. L'oggetto 0
 *   (Cancella) diventa vuoto; dati (waypoint, candele) e testi restano.
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const levelsDir = path.join(__dirname, "..", "public", "assets", "levels");

/** Muro speciale o decal V4 → slot 1..6 dell'ambientazione finale. */
const SLOT: Record<number, Record<string, number>> = {
  1: { M1: 1, M3: 2, M4: 3, M5: 4 },
  2: { M1: 1, M3: 2, M4: 3, M5: 4 },
  3: { M1: 1, M2: 2, M3: 3, D1: 4, D4: 5, D5: 6 },
  4: { M2: 1, M3: 2, M4: 3, M5: 4, M1: 5, D1: 6 },
  5: { M1: 1, D1: 2, D2: 3, D3: 4, D5: 5, M2: 6 },
  6: { M1: 1, M2: 2, M3: 3, D1: 4, D2: 5, D3: 6 },
  7: { M1: 1, M2: 2, M3: 3, D1: 4, D2: 5, D3: 6 },
  8: {},
};
const V4_SPECIAL: Record<number, string> = {
  4: "M1", 12: "M2", 13: "M3", 14: "M4", 15: "M5",
  7: "D1", 8: "D2", 9: "D3", 10: "D4", 11: "D5", 16: "D6", 17: "D7", 18: "D8",
};
const RIEMPIMENTO = new Set([8, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28]);
const PATHLIKE = new Set([6, 9, 10, 11, 12, 13, 14, 15, 16]);
const ROOM_V4 = new Set([1, 4, ...PATHLIKE]);
// Lati nell'ordine delle colonne del formato e di GameCell.initializeWalls: sopra, destra, sotto, sinistra.
const SIDES = [
  { dc: 0, dr: -1, opp: 2 },
  { dc: 1, dr: 0, opp: 3 },
  { dc: 0, dr: 1, opp: 0 },
  { dc: -1, dr: 0, opp: 1 },
];

interface Cell {
  row: number;
  col: number;
  ground: number;
  object: string;
  data: string;
  walls: number[];
  text: string;
}

function convert(file: string, text: string): string {
  const lines = text.replace(/\r/g, "").trim().split("\n");
  if (lines[0] !== "GameGridSerializerV4") throw new Error(`${file}: non è un livello V4`);
  const name = lines[1]!;
  const [rows, cols] = lines[2]!.split("|").map(Number) as [number, number];
  const vecchiaAmbientazione = Number(lines[3]!.split("|")[0]);
  const ambientazione = vecchiaAmbientazione === 2 ? 1 : vecchiaAmbientazione;
  const slots = SLOT[ambientazione]!;

  const cells = new Map<string, Cell>();
  const key = (c: number, r: number) => `${c},${r}`;
  for (const l of lines.slice(4)) {
    if (!l.trim()) continue;
    const p = l.split("|");
    const c: Cell = {
      row: Number(p[0]), col: Number(p[1]), ground: Number(p[2] || 0), object: p[3] ?? "", data: p[4] ?? "",
      walls: [p[5], p[6], p[7], p[8]].map((w) => Number(w || 0)), text: p[9] ?? "",
    };
    cells.set(key(c.col, c.row), c);
  }
  const isRoom = (c: number, r: number) => ROOM_V4.has(cells.get(key(c, r))?.ground ?? 0);
  // Il gioco V4 creava (e ne disegnava i muri) le celle percorribili e quelle di riempimento.
  const isCreated = (c: Cell) => ROOM_V4.has(c.ground) || RIEMPIMENTO.has(c.ground);

  const wallCode = (w: number, side: number, where: string): number => {
    if (w === 3) return 0;
    if ([0, 1, 2, 5, 6].includes(w)) return w;
    const code = V4_SPECIAL[w];
    if (!code) throw new Error(`${file} ${where}: muro sconosciuto ${w}`);
    if (side === 1 || side === 3) return 1;
    const slot = slots[code];
    if (!slot) throw new Error(`${file} ${where}: ${code} non ha uno slot nell'ambientazione ${ambientazione}`);
    return 10 + slot;
  };

  // Tutti i muri che il gioco V4 creava, per confine, nell'ordine in cui li creava.
  const order = [...cells.values()].filter(isCreated).sort((a, b) => a.col - b.col || a.row - b.row);
  const boundaries = new Map<string, { code: number; c: Cell; side: number }[]>();
  for (const c of order) {
    c.walls.forEach((w, side) => {
      if (!w) return;
      const s = SIDES[side]!;
      const nc = c.col + s.dc, nr = c.row + s.dr;
      const b = side === 0 || side === 2
        ? `h${c.col},${side === 0 ? c.row : c.row + 1}`
        : `v${side === 3 ? c.col : c.col + 1},${c.row}`;
      if (!isRoom(c.col, c.row) && !isRoom(nc, nr)) return; // fra due celle non percorribili: non serve più
      const list = boundaries.get(b) ?? [];
      list.push({ code: wallCode(w, side, `${c.row}|${c.col}`), c, side });
      boundaries.set(b, list);
    });
  }

  const out = new Map<string, Cell>();
  const outCell = (c: number, r: number): Cell => {
    const k = key(c, r);
    let o = out.get(k);
    if (!o) {
      const src = cells.get(k)!;
      o = { ...src, walls: [0, 0, 0, 0] };
      out.set(k, o);
    }
    return o;
  };
  for (const c of cells.values()) {
    if (ROOM_V4.has(c.ground)) outCell(c.col, c.row);
    else if (c.object || c.text) {
      if (RIEMPIMENTO.has(c.ground) && c.object === "0" && !c.text) continue;
      throw new Error(`${file} ${c.row}|${c.col}: oggetto o testo su una cella non percorribile`);
    }
  }
  for (const list of boundaries.values()) {
    const chosen = list.find((w) => w.code === 2) ?? list[0]!;
    const { c, side } = chosen;
    if (isRoom(c.col, c.row)) {
      outCell(c.col, c.row).walls[side] = chosen.code;
    } else {
      const s = SIDES[side]!;
      const target = outCell(c.col + s.dc, c.row + s.dr);
      target.walls[s.opp] = chosen.code === 5 || chosen.code === 6 ? 1 : chosen.code;
    }
  }

  // Terreno, oggetti, ingresso e uscita.
  let entrances = 0, exits = 0;
  for (const o of out.values()) {
    const where = `${o.row}|${o.col}`;
    const g = o.ground;
    o.ground = g === 1 ? 1 : g === 4 ? 3 : PATHLIKE.has(g) ? (vecchiaAmbientazione <= 2 ? 2 : 1) : 0;
    if (o.ground === 0) throw new Error(`${file} ${where}: terreno ${g} inatteso`);
    if (o.walls[0] === 5) entrances++;
    if (o.walls[0] === 6) exits++;
    if (o.walls.slice(1).some((w) => w === 5 || w === 6)) throw new Error(`${file} ${where}: ingresso o uscita non sopra`);
    if (o.object === "1") {
      if (o.walls[0] !== 5) throw new Error(`${file} ${where}: il Giocatore non è nella cella dell'Ingresso`);
      o.object = "";
    } else if (o.object === "3") {
      if (o.walls[0] !== 6) throw new Error(`${file} ${where}: l'Uscita non è nella cella del portone d'uscita`);
      o.object = "";
    } else if (o.object === "0") {
      o.object = "";
      o.data = "";
    }
  }
  if (entrances !== 1 || exits !== 1) throw new Error(`${file}: ${entrances} ingressi e ${exits} uscite`);

  const result = ["GameGridSerializerV5", name, `${rows}|${cols}`, String(ambientazione)];
  for (const o of [...out.values()].sort((a, b) => a.row - b.row || a.col - b.col)) {
    result.push([o.row, o.col, o.ground, o.object, o.data, ...o.walls, o.text].join("|"));
  }
  return result.join("\n") + "\n";
}

const converted: [string, string][] = [];
for (const folder of fs.readdirSync(levelsDir)) {
  const dir = path.join(levelsDir, folder);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".mark"))) {
    const file = path.join(dir, f);
    converted.push([file, convert(`${folder}/${f}`, fs.readFileSync(file, "utf-8"))]);
  }
}
for (const [file, text] of converted) fs.writeFileSync(file, text, "utf-8");
console.info(`Convertiti ${converted.length} livelli al formato V5.`);

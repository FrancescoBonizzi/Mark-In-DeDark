import { LinkDirection } from "../grid/enums";
import type { GameCell } from "../grid/GameCell";
import { DIRECTIONS, type Neighbour, stepsFrom } from "./Heart";

/** Lato di una cella in pixel di gioco. */
export const CELL_PX = 72;
/** Il muro sta a cavallo del bordo fra due celle: di qua e di là ne copre metà della sua altezza, o del suo spessore. */
const WALL_COVERS_Y = 38;
const WALL_COVERS_X = 14;
/** Oltre il bordo della vena la carne si accende appena, per questi pixel. */
const HALO = 6;
const HALO_STRENGTH = 0.3;
/** La distanza dalla chiave sta in due canali da 8 bit, in quarti di pixel. */
export const DISTANCE_SCALE = 4;

/** Il piombo dal fondo delle pieghe al dorso, preso dalle vene che il modello ha disegnato sui muri. */
const LEAD: readonly (readonly [number, number, number])[] = [
  [14, 11, 16], [30, 26, 34], [44, 41, 52], [58, 56, 70], [74, 73, 90], [92, 93, 112], [116, 119, 138], [150, 153, 168],
];
/** Dove la carne ricopre la vena. */
const SKIN: readonly [number, number, number] = [74, 40, 46];

export interface VeinDrawing {
  /** Le celle con un pezzo di vena, nell'ordine dei loro riquadri. */
  readonly cells: readonly GameCell[];
  /** Un riquadro CELL_PX×CELL_PX per cella, uno sotto l'altro. */
  readonly color: Uint8ClampedArray;
  readonly normal: Uint8ClampedArray;
  /** R e G = distanza dalla chiave lungo la vena, B = quanto quel pixel si accende. */
  readonly data: Uint8ClampedArray;
  /** Distanza dalla chiave della vena a metà cella, in pixel di gioco. */
  readonly distances: ReadonlyMap<GameCell, number>;
}

interface Point { x: number; y: number }
interface Crossing extends Point { slant: number }
interface TraceSample extends Point { dx: number; dy: number; distance: number; radius: number }

/** Numeri fra 0 e 1, sempre gli stessi per lo stesso seme: il disegno di un livello non cambia da una partita all'altra. */
function seeded(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(x: number, y: number): number {
  let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Rumore morbido fra 0 e 1. */
function noise(x: number, y: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const sx = (x - x0) ** 2 * (3 - 2 * (x - x0)), sy = (y - y0) ** 2 * (3 - 2 * (y - y0));
  const top = lattice(x0, y0) * (1 - sx) + lattice(x0 + 1, y0) * sx;
  const bottom = lattice(x0, y0 + 1) * (1 - sx) + lattice(x0 + 1, y0 + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

const radiusFor = (cellsBehind: number): number => Math.min(6.5, 1.1 + 0.5 * Math.sqrt(cellsBehind));

/**
 * Disegna tutte le vene del livello in una volta sola: un albero che da ogni cella porta alla chiave e lì è più grosso. Fra
 * due celle la vena è la stessa curva, con lo stesso spessore e la stessa distanza, quindi non c'è un punto in cui si agganciano.
 * `next` dice dove si passa: anche attraverso un muro fragile, o dalla partenza le vene non porterebbero alla chiave.
 */
export function drawVeins(cells: readonly GameCell[], heart: GameCell | null, columns: number, rows: number, next: Neighbour): VeinDrawing {
  const random = seeded(columns * 73856093 ^ rows * 19349663 ^ cells.length);
  const width = columns * CELL_PX, height = rows * CELL_PX;
  const relief = new Float32Array(width * height);
  const along = new Float32Array(width * height);
  const across = new Float32Array(width * height);
  const halo = new Float32Array(width * height);

  const steps = new Map<GameCell, number>();
  const roots: GameCell[] = [];
  for (const from of heart ? [heart, ...cells] : cells) {
    if (steps.has(from)) continue;
    roots.push(from);
    for (const [cell, s] of stepsFrom(from, next)) steps.set(cell, s.steps);
  }
  const parent = new Map<GameCell, LinkDirection>();
  const children = new Map<GameCell, GameCell[]>();
  const outward = [...steps.keys()].sort((a, b) => steps.get(a)! - steps.get(b)!);
  for (const cell of outward) {
    const towards = DIRECTIONS.filter((d) => next(cell, d) && steps.get(next(cell, d)!) === steps.get(cell)! - 1);
    if (towards.length === 0) continue;
    const d = towards[Math.floor(random() * towards.length)]!;
    parent.set(cell, d);
    const to = next(cell, d)!;
    children.set(to, [...(children.get(to) ?? []), cell]);
  }
  const behind = new Map<GameCell, number>();
  for (const cell of [...outward].reverse()) {
    behind.set(cell, 1 + (children.get(cell) ?? []).reduce((n, c) => n + behind.get(c)!, 0));
  }

  const left = (c: GameCell): number => c.col * CELL_PX, top = (c: GameCell): number => c.row * CELL_PX;
  /** La parte di una cella che i muri attorno non coprono. */
  const visible = (c: GameCell) => ({
    x0: next(c, LinkDirection.WestLink) ? 8 : WALL_COVERS_X, x1: CELL_PX - (next(c, LinkDirection.EastLink) ? 8 : WALL_COVERS_X),
    y0: next(c, LinkDirection.NorthLink) ? 8 : WALL_COVERS_Y, y1: CELL_PX - (next(c, LinkDirection.SouthLink) ? 8 : WALL_COVERS_Y),
  });
  const between = (a: number, b: number): number => {
    const m = (a + b) / 2, half = Math.max(0, (b - a) / 2) * 0.75;
    return m + (random() * 2 - 1) * half;
  };
  const crossing = (cell: GameCell, d: LinkDirection): Crossing => {
    const a = visible(cell), b = visible(next(cell, d)!);
    const slant = (random() - 0.5) * 1.1;
    if (d === LinkDirection.NorthLink || d === LinkDirection.SouthLink) {
      return { x: left(cell) + between(Math.max(a.x0, b.x0), Math.min(a.x1, b.x1)), y: top(cell) + (d === LinkDirection.SouthLink ? CELL_PX : 0), slant };
    }
    return { x: left(cell) + (d === LinkDirection.EastLink ? CELL_PX : 0), y: top(cell) + between(Math.max(a.y0, b.y0), Math.min(a.y1, b.y1)), slant };
  };
  const heading = (d: LinkDirection, slant: number): Point => {
    const base = { [LinkDirection.NorthLink]: -Math.PI / 2, [LinkDirection.EastLink]: 0, [LinkDirection.SouthLink]: Math.PI / 2, [LinkDirection.WestLink]: Math.PI }[d];
    return { x: Math.cos(base + slant), y: Math.sin(base + slant) };
  };

  const stamp = (s: TraceSample): void => {
    const reach = s.radius + HALO, r2 = s.radius * s.radius;
    for (let y = Math.max(0, Math.floor(s.y - reach)); y <= Math.min(height - 1, s.y + reach); y++) {
      for (let x = Math.max(0, Math.floor(s.x - reach)); x <= Math.min(width - 1, s.x + reach); x++) {
        const px = x + 0.5 - s.x, py = y + 0.5 - s.y, d2 = px * px + py * py;
        if (d2 >= reach * reach) continue;
        const i = y * width + x;
        const h = d2 < r2 ? Math.sqrt(r2 - d2) : 0;
        const glow = d2 < r2 ? 1 : (1 - (Math.sqrt(d2) - s.radius) / HALO) ** 2 * Math.min(1, s.radius / 3);
        if (h > relief[i]!) {
          relief[i] = h;
          across[i] = px * -s.dy + py * s.dx;
          along[i] = s.distance;
        } else if (relief[i] === 0 && glow > halo[i]!) {
          along[i] = s.distance;
        }
        if (glow > halo[i]!) halo[i] = glow;
      }
    }
  };

  /** Una curva che serpeggia da `a` a `b`, dove la distanza dalla chiave è `endDistance`. */
  const trace = (a: Point, ta: Point, b: Point, tb: Point, ra: number, rb: number, endDistance: number): TraceSample[] => {
    const span = Math.hypot(b.x - a.x, b.y - a.y), pull = span * 1.05, n = Math.max(8, Math.ceil(span * 2.6));
    const phase = random() * 6.28, bend = Math.min(7, span * 0.12), turns = 1 + random() * 1.4;
    const points: Point[] = [];
    for (let i = 0; i <= n; i++) {
      const q = i / n, q2 = q * q, q3 = q2 * q;
      const h1 = 2 * q3 - 3 * q2 + 1, h2 = q3 - 2 * q2 + q, h3 = -2 * q3 + 3 * q2, h4 = q3 - q2;
      const w = Math.sin(Math.PI * q) ** 2 * bend * Math.sin(phase + q * 6.28 * turns);
      points.push({
        x: h1 * a.x + h2 * ta.x * pull + h3 * b.x + h4 * tb.x * pull - (b.y - a.y) / (span || 1) * w,
        y: h1 * a.y + h2 * ta.y * pull + h3 * b.y + h4 * tb.y * pull + (b.x - a.x) / (span || 1) * w,
      });
    }
    const out: TraceSample[] = new Array(points.length);
    let distance = endDistance;
    for (let i = n; i >= 0; i--) {
      const p = points[i]!, next = points[Math.min(n, i + 1)]!, prev = points[Math.max(0, i - 1)]!;
      if (i < n) distance += Math.hypot(next.x - p.x, next.y - p.y);
      const long = Math.hypot(next.x - prev.x, next.y - prev.y) || 1;
      // I nodi seguono la distanza, che è continua da una cella all'altra: lo spessore non scatta sul bordo.
      const knot = 0.82 + 0.42 * noise(distance / 8, 3.5);
      out[i] = { x: p.x, y: p.y, dx: (next.x - prev.x) / long, dy: (next.y - prev.y) / long, distance, radius: (ra + (rb - ra) * (i / n)) * knot };
    }
    out.forEach(stamp);
    return out;
  };

  const cellAt = new Map<number, GameCell>();
  for (const cell of cells) cellAt.set(cell.row * columns + cell.col, cell);
  /** Un capillare: parte da una vena e si perde nella carne, senza mai passare un muro. */
  const capillary = (from: TraceSample, radius: number, length: number, depth: number): void => {
    const side = random() < 0.5 ? -1 : 1;
    let angle = Math.atan2(-from.dy, -from.dx) + side * (0.6 + random() * 0.8), turn = 0;
    let { x, y } = from, distance = from.distance;
    let cell = cellAt.get(Math.floor(y / CELL_PX) * columns + Math.floor(x / CELL_PX));
    for (let i = 0; i < length; i++) {
      turn = turn * 0.6 + (random() - 0.5) * 0.3;
      angle += turn;
      x += Math.cos(angle); y += Math.sin(angle); distance += 1;
      const here = cellAt.get(Math.floor(y / CELL_PX) * columns + Math.floor(x / CELL_PX));
      if (!here || (here !== cell && !(cell && DIRECTIONS.some((d) => cell!.links.get(d) === here)))) return;
      cell = here;
      const s = { x, y, dx: -Math.cos(angle), dy: -Math.sin(angle), distance, radius: Math.max(0.55, radius * (1 - i / length)) };
      stamp(s);
      if (depth > 0 && i > 5 && random() < 0.045) capillary(s, s.radius * 0.8, length * (0.3 + random() * 0.4), depth - 1);
    }
  };

  const exits = new Map<GameCell, Crossing>();
  const exitDistance = new Map<GameCell, number>();
  const distances = new Map<GameCell, number>();
  for (const cell of outward) if (parent.has(cell)) exits.set(cell, crossing(cell, parent.get(cell)!));
  for (const cell of outward) {
    const box = visible(cell), ownRadius = radiusFor(behind.get(cell)!);
    const inside = (): Point => ({ x: left(cell) + between(box.x0, box.x1), y: top(cell) + between(box.y0, box.y1) });
    const isRoot = roots.includes(cell);
    const d = parent.get(cell);
    const end: Point = isRoot ? { x: left(cell) + CELL_PX / 2, y: top(cell) + CELL_PX / 2 } : exits.get(cell)!;
    const endHeading: Point | null = d === undefined ? null : heading(d, exits.get(cell)!.slant);
    const endDistance = exitDistance.get(cell) ?? 0;
    const inflow = [...(children.get(cell) ?? [])].sort((a, b) => behind.get(b)! - behind.get(a)!);
    const start = (child: GameCell) => {
      const e = exits.get(child)!;
      return { point: e as Point, heading: heading(parent.get(child)!, e.slant), radius: radiusFor(behind.get(child)!) };
    };
    const unit = (a: Point, b: Point): Point => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
    const drawn: TraceSample[] = [];
    let trunk: TraceSample[] | null = null;
    for (const child of inflow) {
      const s = start(child);
      let line: TraceSample[];
      if (isRoot || !trunk) {
        const to = isRoot ? end : exits.get(cell)!;
        line = trace(s.point, s.heading, to, endHeading ?? unit(s.point, to), s.radius, isRoot ? s.radius : ownRadius, endDistance);
        trunk ??= line;
      } else {
        const join = trunk[Math.floor(trunk.length * (0.42 + random() * 0.3))]!;
        line = trace(s.point, s.heading, join, { x: join.dx, y: join.dy }, s.radius, s.radius * 0.95, join.distance);
      }
      exitDistance.set(child, line[0]!.distance);
      drawn.push(...line);
    }
    if (inflow.length === 0 && !isRoot) {
      const from = inside();
      trunk = trace(from, unit(from, end), end, endHeading!, 0.6, ownRadius, endDistance);
      drawn.push(...trunk);
    }
    distances.set(cell, trunk ? trunk[Math.floor(trunk.length / 2)]!.distance : endDistance);
    for (let i = 0; i < drawn.length; i += 26 + Math.floor(random() * 46)) {
      capillary(drawn[i]!, Math.min(1.7, drawn[i]!.radius * 0.55), 14 + random() * 34, 2);
    }
  }

  const slot = CELL_PX * CELL_PX * 4;
  const color = new Uint8ClampedArray(cells.length * slot), normal = new Uint8ClampedArray(cells.length * slot), data = new Uint8ClampedArray(cells.length * slot);
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= width || y >= height ? 0 : relief[y * width + x]!);
  cells.forEach((cell, n) => {
    for (let j = 0; j < CELL_PX; j++) {
      for (let i = 0; i < CELL_PX; i++) {
        const x = left(cell) + i, y = top(cell) + j, p = y * width + x, o = n * slot + (j * CELL_PX + i) * 4;
        const distance = Math.min(65535, Math.round(along[p]! * DISTANCE_SCALE));
        data[o] = distance >> 8; data[o + 1] = distance & 255; data[o + 3] = 255;
        const h = relief[p]!;
        if (h === 0) {
          // L'ombra che la vena getta sulla carne, a sud-est, e la piega in cui affonda.
          const shade = Math.max(at(x - 1, y - 1) * 0.3, at(x - 2, y - 2) * 0.16, at(x - 1, y - 2) * 0.16, at(x - 3, y - 3) * 0.08, at(x + 1, y) * 0.14, at(x, y + 1) * 0.14);
          color[o] = 8; color[o + 1] = 3; color[o + 2] = 6; color[o + 3] = Math.min(0.75, shade) * 255;
          data[o + 2] = halo[p]! * HALO_STRENGTH * 255 * (0.6 + 0.6 * noise(x / 2.3, y / 2.3));
          continue;
        }
        // Fibre lungo la vena, macchie larghe, pori.
        const fibre = noise(along[p]! / 7, across[p]! * 1.1 + 40), stain = noise(x / 9 + 80, y / 9), pore = lattice(x, y);
        const slope = 0.75 + 0.5 * fibre;
        const nx = -(at(x + 1, y) - at(x - 1, y)) * 0.55 * slope, ny = -(at(x, y + 1) - at(x, y - 1)) * 0.55 * slope;
        const long = Math.hypot(nx, ny, 1);
        const light = (-0.5 * nx - 0.62 * ny + 0.6) / long;
        const tone = Math.min(LEAD.length - 1.01, Math.max(0, (0.12 + 0.62 * light + 0.5 * (fibre - 0.5) + 0.26 * (stain - 0.5) - (pore > 0.92 ? 0.2 : 0)) * (LEAD.length - 1)));
        const a = LEAD[Math.floor(tone)]!, b = LEAD[Math.floor(tone) + 1]!, f = tone % 1;
        const skin = Math.min(0.6, Math.max(0, (stain - 0.55) * 2.4));
        for (let c = 0; c < 3; c++) color[o + c] = (a[c]! * (1 - f) + b[c]! * f) * (1 - skin) + SKIN[c]! * (0.45 + 0.75 * Math.max(0, light)) * skin;
        color[o + 3] = 255;
        normal[o] = (nx / long + 1) * 127.5; normal[o + 1] = (1 - ny / long) * 127.5; normal[o + 2] = (1 / long + 1) * 127.5; normal[o + 3] = 255;
        data[o + 2] = Math.min(1, 0.22 + 0.62 * Math.max(0, light) + 0.35 * (fibre - 0.5)) * (1 - skin * 0.7) * 255;
      }
    }
  });
  return { cells, color, normal, data, distances };
}

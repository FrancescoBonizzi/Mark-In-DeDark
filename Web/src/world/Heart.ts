import { LinkDirection } from "../grid/enums";
import type { GameCell } from "../grid/GameCell";

export const BEAT_MS = 1700;
/** Di quanto il battito di una cella è in ritardo su quella un passo più lontana dalla chiave. */
const DELAY_PER_CELL = 0.085;

export const DIRECTIONS = [LinkDirection.NorthLink, LinkDirection.EastLink, LinkDirection.SouthLink, LinkDirection.WestLink] as const;

/** Passi da `from` a ogni cella che si raggiunge a piedi, con la cella da cui ci si arriva. */
export function stepsFrom(from: GameCell): Map<GameCell, { steps: number; via: GameCell | null }> {
  const seen = new Map<GameCell, { steps: number; via: GameCell | null }>([[from, { steps: 0, via: null }]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!;
    for (const d of DIRECTIONS) {
      const next = cell.links.get(d);
      if (!next || seen.has(next)) continue;
      seen.set(next, { steps: seen.get(cell)!.steps + 1, via: cell });
      queue.push(next);
    }
  }
  return seen;
}

/** Il battito, da 0 a 1: due colpi ravvicinati, il secondo più debole, che corrono verso la chiave. */
export function heartbeat(ms: number, stepsFromKey: number): number {
  const t = (((ms / BEAT_MS + stepsFromKey * DELAY_PER_CELL) % 1) + 1) % 1;
  const thump = (at: number, strength: number): number => {
    const q = t - at;
    return q < 0 ? 0 : strength * Math.min(1, q / 0.05) * Math.exp(-Math.max(0, q - 0.05) * 9);
  };
  return Math.max(thump(0, 1), thump(0.24, 0.65));
}

/** Una tinta scurita: `k` da 0 a 1. */
export function dimmed(color: number, k: number): number {
  const c = Math.min(1, Math.max(0, k));
  return (Math.round((color >> 16) * c) << 16) | (Math.round(((color >> 8) & 255) * c) << 8) | Math.round((color & 255) * c);
}

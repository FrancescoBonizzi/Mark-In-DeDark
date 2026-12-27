import { LinkDirection } from "../grid/enums";
import type { GameCell } from "../grid/GameCell";

/** WARNING: il suono `heartbeat` ha dentro la distanza fra i due colpi (`BEAT_MS` × `SECOND_AT`): cambiandoli va rifatto. */
export const BEAT_MS = 1700;
/** Quanto corre il battito lungo le vene, in pixel di gioco al millisecondo: circa sei celle al secondo. */
export const BEAT_SPEED = 0.44;
/** Il secondo colpo, più debole: a che punto del battito cade. */
export const SECOND_AT = 0.24;
export const SECOND_STRENGTH = 0.65;
/** Fra un battito e l'altro resta un filo di luce. */
export const REST = 0.1;

export const DIRECTIONS = [LinkDirection.NorthLink, LinkDirection.EastLink, LinkDirection.SouthLink, LinkDirection.WestLink] as const;

/** La vicina da quel lato, se ci si passa. */
export type Neighbour = (cell: GameCell, d: LinkDirection) => GameCell | null | undefined;

const linked: Neighbour = (cell, d) => cell.links.get(d);

/** Passi da `from` a ogni cella che si raggiunge passando per `next`, di solito a piedi, con la cella da cui ci si arriva. */
export function stepsFrom(from: GameCell, next: Neighbour = linked): Map<GameCell, { steps: number; via: GameCell | null }> {
  const seen = new Map<GameCell, { steps: number; via: GameCell | null }>([[from, { steps: 0, via: null }]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!;
    for (const d of DIRECTIONS) {
      const near = next(cell, d);
      if (!near || seen.has(near)) continue;
      seen.set(near, { steps: seen.get(cell)!.steps + 1, via: cell });
      queue.push(near);
    }
  }
  return seen;
}

/** Il battito, da 0 a 1: due colpi ravvicinati, come in `PulseMesh`. */
export function heartbeat(ms: number): number {
  const thump = (t: number, strength: number): number => {
    const q = t - Math.floor(t);
    return strength * Math.min(1, q / 0.05) * Math.exp(-Math.max(0, q - 0.05) * 9);
  };
  return Math.max(thump(ms / BEAT_MS, 1), thump(ms / BEAT_MS - SECOND_AT, SECOND_STRENGTH));
}

/** Una tinta scurita: `k` da 0 a 1. */
export function dimmed(color: number, k: number): number {
  const c = Math.min(1, Math.max(0, k));
  return (Math.round((color >> 16) * c) << 16) | (Math.round(((color >> 8) & 255) * c) << 8) | Math.round((color & 255) * c);
}

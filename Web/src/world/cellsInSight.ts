import { LinkDirection } from "../grid/enums";
import type { GameCell } from "../grid/GameCell";

/** Le celle che da `from` si vedono senza girare un angolo: due passi in linea, e le diagonali di uno spazio aperto. */
export function cellsInSight(from: GameCell): Set<GameCell> {
  const seen = new Set([from]);
  const vertical = [LinkDirection.NorthLink, LinkDirection.SouthLink];
  const horizontal = [LinkDirection.EastLink, LinkDirection.WestLink];
  for (const d of [...vertical, ...horizontal]) {
    const near = from.links.get(d);
    if (!near) continue;
    seen.add(near);
    const far = near.links.get(d);
    if (far) seen.add(far);
  }
  for (const v of vertical) {
    for (const h of horizontal) {
      const corner = from.links.get(v)?.links.get(h);
      if (corner && corner === from.links.get(h)?.links.get(v)) seen.add(corner);
    }
  }
  return seen;
}

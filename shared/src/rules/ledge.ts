// Ledges and boosting (PLAN.md Sections 2 and 4.8). Pip stands on a tile next to a
// ledge, a teammate stands within TUNING.pip.boostRange of him, both hold F for
// TUNING.pip.boostTime, and the teammate pops up onto the ledge. From there, E
// takes the item (Kiwi) or pushes it off (Mochi), and E again hops back down.
// Pure functions, used by the server's rules and the client's prompts.

import { TUNING } from "../tuning.js";
import { type Grid, type Tile, type Vec2, isWalkableForPlayer, tileCenter, worldToTile } from "../grid.js";

const DIRS: ReadonlyArray<readonly [number, number]> = [[0, 1], [1, 0], [-1, 0], [0, -1]];

/** The ledge right next to the tile this position is on (so Pip there can boost), or null. */
export function ledgeBeside(g: Grid, pos: Vec2): Tile | null {
  const t = worldToTile(pos.x, pos.z);
  return g.ledges.find((l) => Math.abs(l.x - t.x) + Math.abs(l.y - t.y) === 1) ?? null;
}

/** Can these two boost? Pip beside a ledge and the friend close to him: the ledge, or null. */
export function canBoost(g: Grid, pip: Vec2, friend: Vec2): Tile | null {
  const ledge = ledgeBeside(g, pip);
  if (!ledge) return null;
  return Math.hypot(friend.x - pip.x, friend.z - pip.z) <= TUNING.pip.boostRange ? ledge : null;
}

/** Where you land hopping down from a ledge (or where a pushed item lands): the open tile beside it nearest `near`. */
export function hopDownSpot(g: Grid, ledge: Tile, near?: Vec2): Vec2 {
  let best: Vec2 | null = null, bestD = Infinity;
  for (const [dx, dy] of DIRS) {
    const x = ledge.x + dx, y = ledge.y + dy;
    if (!isWalkableForPlayer(g, x, y)) continue;
    const c = tileCenter({ x, y });
    const d = near ? Math.hypot(c.x - near.x, c.z - near.z) : 0;
    if (d < bestD) { bestD = d; best = c; }
  }
  return best ?? tileCenter(ledge);
}

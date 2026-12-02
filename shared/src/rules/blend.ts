// Kiwi's colour and blending, and Mochi's cheek pouch

import { TUNING } from "../tuning.js";
import type { FoodKind, SurfaceColor } from "../types.js";
import { type Grid, type Vec2, surfaceColorAt, worldToTile } from "../grid.js";

// the colour each food turns Kiwi
export const FOOD_COLOR: Readonly<Record<FoodKind, SurfaceColor>> = { strawberry: "red", cheese: "yellow", blueberry: "blue" };

// Kiwi's colour right now: what she last ate, or her own leaf green
export function kiwiColor(color: string): SurfaceColor {
  return color === "red" || color === "yellow" || color === "blue" ? color : "green";
}

// what's under Kiwi: a rug of her own colour, a rug of the wrong colour, or just floor
export type Ground = "match" | "clash" | "plain";
export function groundFor(g: Grid, p: Vec2, color: string): Ground {
  const t = worldToTile(p.x, p.z);
  const rug = surfaceColorAt(g, t.x, t.y);
  return rug === null ? "plain" : rug === kiwiColor(color) ? "match" : "clash";
}

// Kiwi goes invisible when she stands still. on a rug of her colour she can sneak around too, on one of the
// wrong colour she sticks out. once he's chasing her, only a matching rug helps
export function isBlended(ground: Ground, o: { stillFor: number; sneaking: boolean; chased: boolean }): boolean {
  if (ground === "clash") return false;
  if (ground === "plain") return !o.chased && o.stillFor >= TUNING.kiwi.stillOnFloor;
  return o.stillFor >= TUNING.kiwi.stillToBlend || (o.sneaking && !o.chased);
}

// her colour flashes for its last few seconds, then fades back to green
export function colorFlashing(colorLeft: number): boolean {
  return colorLeft > 0 && colorLeft <= TUNING.kiwi.flashLast;
}

// Mochi's pouch is kept in the synced state as a comma-separated list, oldest first
export function pouchList(pouch: string): FoodKind[] {
  return pouch ? pouch.split(",").filter((k): k is FoodKind => k in FOOD_COLOR) : [];
}

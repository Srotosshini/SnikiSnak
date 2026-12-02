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

// is Kiwi standing on a rug of her own colour?
export function onMatchingSurface(g: Grid, p: Vec2, color: string): boolean {
  const t = worldToTile(p.x, p.z);
  return surfaceColorAt(g, t.x, t.y) === kiwiColor(color);
}

// standing still for a moment on a matching surface makes Kiwi invisible
export function isBlended(onMatch: boolean, stillFor: number): boolean {
  return onMatch && stillFor >= TUNING.kiwi.stillToBlend;
}

// her colour flashes for its last few seconds, then fades back to green
export function colorFlashing(colorLeft: number): boolean {
  return colorLeft > 0 && colorLeft <= TUNING.kiwi.flashLast;
}

// Mochi's pouch is kept in the synced state as a comma-separated list, oldest first
export function pouchList(pouch: string): FoodKind[] {
  return pouch ? pouch.split(",").filter((k): k is FoodKind => k in FOOD_COLOR) : [];
}

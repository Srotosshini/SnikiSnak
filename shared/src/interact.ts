// "What would E do here?" (PLAN.md Sections 2 and 4.8). One rule used by the
// server (to act) and the client (to show the prompt), so they always agree.
//
// The nearest thing within reach wins: an item to pick up or lift, food to eat
// or pouch, Kiwi (for Mochi to hand her food), a vent, a latch, a locked door, or
// a bell to ring, or a basket to nudge the item out of. `allowed` says whether this role can do it.

import { TUNING } from "./tuning.js";
import type { Role } from "./types.js";
import { type Action, canDo, whoCan } from "./roles.js";
import { type Grid, type OpenSet, type Tile, type Vec2, tileCenter } from "./grid.js";

export type TargetKind = "item" | "food" | "friend" | "vent" | "latch" | "door" | "bell" | "stash" | "wire" | "roomba";

export interface InteractItem {
  id: string;
  kind: string; // "small" | "heavy" | "croissant"
  x: number;
  z: number;
  carriedBy: string;
  onLedge: boolean;
  visible: boolean;
}

/** A food spot (Level 5): strawberry, cheese or blueberries. */
export interface InteractFood { id: string; kind: string; x: number; z: number; ready: boolean; }

/** Another player (Mochi hands food to Kiwi). */
export interface InteractFriend { id: string; role: string; x: number; z: number; }

/** What else is around: food spots, the other players, and how much food Mochi carries. */
export interface InteractExtra {
  food?: Iterable<InteractFood>;
  friends?: Iterable<InteractFriend>;
  pouch?: number;
  /** The list item is still hidden in the level's stash (Level 2's sewing basket). */
  stashFull?: boolean;
  /** Wires already chewed ("x,y"): each works once (Level 6). */
  chewed?: ReadonlySet<string>;
  /** The Roomba, when nobody is riding it (Level 7). */
  roomba?: Vec2 | null;
}

export interface InteractTarget {
  kind: TargetKind;
  /** Item id, door id, "x,y" of the vent or latch tile, or the bell's index. */
  id: string;
  action: Action;
  allowed: boolean;
  /** Roles that can do it (for "Pip can do this"). */
  canBeDoneBy: Role[];
  /** Where the target is. */
  at: Vec2;
  dist: number;
  /** The door a latch opens. */
  doorId?: string;
  /** The vent tile this vent leads to. */
  ventTo?: Tile;
  /** The food at a food spot. */
  food?: string;
}

const PRIORITY: Record<TargetKind, number> = { item: 0, food: 1, friend: 2, latch: 3, vent: 4, door: 5, bell: 6, stash: 7, wire: 8, roomba: 9 };

function itemAction(kind: string): Action {
  return kind === "heavy" ? "liftHeavy" : kind === "croissant" ? "liftCroissant" : "pickUpSmall";
}

function make(kind: TargetKind, id: string, action: Action, role: Role, at: Vec2, dist: number): InteractTarget {
  return { kind, id, action, allowed: canDo(role, action), canBeDoneBy: whoCan(action), at, dist };
}

/** Every target within reach of a player, nearest first. */
export function interactTargets(
  grid: Grid, open: OpenSet, items: Iterable<InteractItem>, role: Role, pos: Vec2, extra: InteractExtra = {},
): InteractTarget[] {
  const reach = TUNING.player.interactRange;
  const out: InteractTarget[] = [];
  const near = (p: Vec2): number => Math.hypot(p.x - pos.x, p.z - pos.z);

  for (const item of items) {
    if (item.carriedBy || item.onLedge || !item.visible) continue;
    const d = near(item);
    if (d <= reach) out.push(make("item", item.id, itemAction(item.kind), role, { x: item.x, z: item.z }, d));
  }
  // Food: Kiwi eats it on the spot, Mochi stuffs it in her cheeks. Pip leaves it alone.
  for (const f of extra.food ?? []) {
    if (!f.ready) continue;
    const d = near(f);
    if (d > reach) continue;
    const action: Action = role === "mochi" ? "pouchFood" : "eatFood";
    out.push({ ...make("food", f.id, action, role, { x: f.x, z: f.z }, d), canBeDoneBy: ["kiwi", "mochi"], food: f.kind });
  }
  // Mochi with food in her cheeks can hand Kiwi one.
  if (role === "mochi" && (extra.pouch ?? 0) > 0) {
    for (const friend of extra.friends ?? []) {
      if (friend.role !== "kiwi") continue;
      const d = near(friend);
      if (d <= reach) out.push(make("friend", friend.id, "giveFood", role, { x: friend.x, z: friend.z }, d));
    }
  }
  // You crawl into a vent by standing on its grate: a shorter reach, so grabbing food or an
  // item next to a vent (Level 5's closet) doesn't send you back down the tube.
  for (const [a, b] of grid.ventPairs) {
    for (const [from, to] of [[a, b], [b, a]] as const) {
      const c = tileCenter(from);
      const d = near(c);
      if (d <= TUNING.mochi.ventReach) out.push({ ...make("vent", `${from.x},${from.y}`, "vent", role, c, d), ventTo: to });
    }
  }
  for (const door of grid.doors) {
    if (open.has(door.id)) continue;
    if (door.latch) {
      const c = tileCenter(door.latch);
      const d = near(c);
      if (d <= reach) out.push({ ...make("latch", `${door.latch.x},${door.latch.y}`, "latch", role, c, d), doorId: door.id });
    }
    // A locked door is picked from a tile right next to it.
    let best = Infinity, at: Vec2 = { x: 0, z: 0 };
    for (const t of door.tiles) {
      const c = tileCenter(t);
      const d = near(c);
      if (d < best) { best = d; at = c; }
    }
    if (best <= reach + 0.05) out.push(make("door", door.id, "pickLock", role, at, best));
  }
  grid.bells.forEach((b, i) => {
    const d = near(b);
    if (d <= TUNING.bell.reach) out.push(make("bell", String(i), "ringBell", role, b, d));
  });
  // Level 2: the thimble is still in the sewing basket, and Mochi can climb in and nudge it out.
  if (grid.stash && extra.stashFull) {
    const d = near(grid.stash);
    if (d <= TUNING.stash.reach) out.push(make("stash", "stash", "nudgeOut", role, grid.stash, d));
  }
  // Level 7: hop on the Roomba (anyone).
  if (extra.roomba) {
    const d = near(extra.roomba);
    if (d <= TUNING.roomba.rideReach) out.push(make("roomba", "roomba", "rideRoomba", role, extra.roomba, d));
  }
  // Level 6: a wire in its wall outlet, chewed from the tile beside it. Each one works once.
  for (const w of grid.wires) {
    const id = `${w.x},${w.y}`;
    if (extra.chewed?.has(id)) continue;
    const c = tileCenter(w);
    const d = near(c);
    if (d <= reach + 0.05) out.push(make("wire", id, "chewWire", role, c, d));
  }
  return out.sort((x, y) => x.dist - y.dist || PRIORITY[x.kind] - PRIORITY[y.kind]);
}

/** The single target E acts on: the nearest one. */
export function interactTarget(
  grid: Grid, open: OpenSet, items: Iterable<InteractItem>, role: Role, pos: Vec2, extra: InteractExtra = {},
): InteractTarget | null {
  return interactTargets(grid, open, items, role, pos, extra)[0] ?? null;
}

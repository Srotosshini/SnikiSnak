// Level 2's sewing basket: the thimble starts inside, and only Mochi can nudge it out.

import { describe, expect, it } from "vitest";
import { ALL_CLOSED, LEVELS, getLevel, interactTarget, levelGrid, tileCenter, validateStash } from "../src/index.js";

describe("Level 2's sewing basket", () => {
  const g2 = levelGrid(getLevel(2));

  it("is in Level 2, with the thimble right beside it, and every level's stash checks out", () => {
    expect(g2.stash).not.toBeNull();
    for (const level of LEVELS) expect(validateStash(level), `level ${level.id}`).toEqual([]);
  });

  it("a stash inside a wall, or with no item beside it, fails the check", () => {
    expect(validateStash({ map: getLevel(2).map, stash: { x: 0.5, z: 0.5 } }).length).toBeGreaterThan(0);
    expect(validateStash({ map: getLevel(1).map, stash: { x: 3.5, z: 3.5 } }).length).toBeGreaterThan(0);
  });

  it("only Mochi can nudge the thimble out, and only while it's still inside", () => {
    const at = tileCenter({ x: 15, y: 1 });
    const mochi = interactTarget(g2, ALL_CLOSED, [], "mochi", at, { stashFull: true })!;
    expect(mochi.kind).toBe("stash");
    expect(mochi.action).toBe("nudgeOut");
    expect(mochi.allowed).toBe(true);
    const kiwi = interactTarget(g2, ALL_CLOSED, [], "kiwi", at, { stashFull: true })!;
    expect(kiwi.allowed).toBe(false);
    expect(kiwi.canBeDoneBy).toEqual(["mochi"]);
    expect(interactTarget(g2, ALL_CLOSED, [], "mochi", at, { stashFull: false })).toBeNull();
  });
});

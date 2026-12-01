// Ledges and boosting, and wires as something E can act on (PLAN.md Sections 2 and 4.8).

import { describe, expect, it } from "vitest";
import { ALL_CLOSED, canBoost, getLevel, hopDownSpot, interactTarget, ledgeBeside, levelGrid, tileCenter } from "../src/index.js";

const g6 = levelGrid(getLevel(6));

describe("the Level 6 ledge", () => {
  it("Pip on the tile below the machine is beside the ledge; one tile further isn't", () => {
    expect(ledgeBeside(g6, tileCenter({ x: 13, y: 2 }))).toEqual({ x: 13, y: 1 });
    expect(ledgeBeside(g6, tileCenter({ x: 13, y: 3 }))).toBeNull();
  });

  it("a boost needs the friend close to Pip", () => {
    const pip = tileCenter({ x: 13, y: 2 });
    expect(canBoost(g6, pip, { x: 13.5, z: 3.3 })).toEqual({ x: 13, y: 1 });
    expect(canBoost(g6, pip, { x: 13.5, z: 4.5 })).toBeNull();
  });

  it("you hop down onto the open tile beside the ledge", () => {
    expect(hopDownSpot(g6, { x: 13, y: 1 })).toEqual({ x: 13.5, z: 2.5 });
  });
});

describe("wires", () => {
  it("Mochi beside a wire can chew it; others are told it's Mochi's; a chewed wire is no target", () => {
    const at = tileCenter({ x: 22, y: 1 });
    const mochi = interactTarget(g6, ALL_CLOSED, [], "mochi", at)!;
    expect(mochi.kind).toBe("wire");
    expect(mochi.action).toBe("chewWire");
    expect(mochi.allowed).toBe(true);
    const kiwi = interactTarget(g6, ALL_CLOSED, [], "kiwi", at)!;
    expect(kiwi.allowed).toBe(false);
    expect(kiwi.canBeDoneBy).toEqual(["mochi"]);
    expect(interactTarget(g6, ALL_CLOSED, [], "mochi", at, { chewed: new Set(["23,1"]) })).toBeNull();
  });
});

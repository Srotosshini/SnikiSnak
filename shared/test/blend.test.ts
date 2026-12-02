// Kiwi's colour and blending, Mochi's pouch, and food as a thing E can act on

import { describe, expect, it } from "vitest";
import {
  ALL_CLOSED, FOOD_COLOR, TUNING, colorFlashing, getLevel, interactTarget, isBlended, kiwiColor, groundFor,
  parseMap, pouchList, tileCenter,
} from "../src/index.js";

const g5 = parseMap(getLevel(5).map);

describe("Kiwi's colour", () => {
  it("each food has its colour, and no food means leaf green", () => {
    expect(FOOD_COLOR).toEqual({ strawberry: "red", cheese: "yellow", blueberry: "blue" });
    expect(kiwiColor("")).toBe("green");
    expect(kiwiColor("blue")).toBe("blue");
    expect(kiwiColor("nonsense")).toBe("green");
  });

  it("matches the Level 5 rugs only when she's the rug's colour", () => {
    const blueRug = tileCenter({ x: 13, y: 6 });
    expect(groundFor(g5, blueRug, "blue")).toBe("match");
    expect(groundFor(g5, blueRug, "red")).toBe("clash");
    expect(groundFor(g5, blueRug, "")).toBe("clash");
    // the button's tile is part of the blue rug
    expect(groundFor(g5, tileCenter({ x: 14, y: 7 }), "blue")).toBe("match");
    expect(groundFor(g5, tileCenter({ x: 6, y: 6 }), "red")).toBe("match");
    expect(groundFor(g5, tileCenter({ x: 10, y: 6 }), "blue")).toBe("plain"); // plain floor
  });

  const k = TUNING.kiwi;
  const still = (stillFor: number, chased = false) => ({ stillFor, sneaking: false, chased });

  it("blends after standing still for a moment, a bit longer on plain floor", () => {
    expect(isBlended("match", still(k.stillToBlend))).toBe(true);
    expect(isBlended("match", still(k.stillToBlend / 2))).toBe(false);
    expect(isBlended("plain", still(k.stillToBlend))).toBe(false);
    expect(isBlended("plain", still(k.stillOnFloor))).toBe(true);
  });

  it("never blends on a rug of the wrong colour", () => {
    expect(isBlended("clash", still(10))).toBe(false);
    expect(isBlended("clash", { stillFor: 10, sneaking: true, chased: false })).toBe(false);
  });

  it("can sneak around unseen on a matching rug, not on plain floor", () => {
    expect(isBlended("match", { stillFor: 0, sneaking: true, chased: false })).toBe(true);
    expect(isBlended("plain", { stillFor: 0, sneaking: true, chased: false })).toBe(false);
  });

  it("only a matching rug helps once he's chasing her", () => {
    expect(isBlended("plain", still(10, true))).toBe(false);
    expect(isBlended("match", still(10, true))).toBe(true);
    expect(isBlended("match", { stillFor: 0, sneaking: true, chased: true })).toBe(false);
  });

  it("flashes only in the last few seconds", () => {
    expect(colorFlashing(TUNING.kiwi.colorTime)).toBe(false);
    expect(colorFlashing(TUNING.kiwi.flashLast)).toBe(true);
    expect(colorFlashing(0)).toBe(false);
  });
});

describe("Mochi's pouch", () => {
  it("reads the synced list, oldest first, and ignores junk", () => {
    expect(pouchList("")).toEqual([]);
    expect(pouchList("blueberry,cheese")).toEqual(["blueberry", "cheese"]);
    expect(pouchList("blueberry,shoe")).toEqual(["blueberry"]);
  });
});

describe("food as an interaction target", () => {
  const berries = { id: "food-1,1", kind: "blueberry", x: 1.5, z: 1.5, ready: true };
  const at = { x: 1.5, z: 2.2 };

  it("Kiwi eats it, Mochi pouches it, Pip is told who can", () => {
    const kiwi = interactTarget(g5, ALL_CLOSED, [], "kiwi", at, { food: [berries] })!;
    expect(kiwi.kind).toBe("food");
    expect(kiwi.action).toBe("eatFood");
    expect(kiwi.allowed).toBe(true);
    expect(kiwi.food).toBe("blueberry");
    const mochi = interactTarget(g5, ALL_CLOSED, [], "mochi", at, { food: [berries] })!;
    expect(mochi.action).toBe("pouchFood");
    expect(mochi.allowed).toBe(true);
    const pip = interactTarget(g5, ALL_CLOSED, [], "pip", at, { food: [berries] })!;
    expect(pip.allowed).toBe(false);
    expect(pip.canBeDoneBy).toEqual(["kiwi", "mochi"]);
  });

  it("in the Level 5 closet, the berries win over the vent unless you're standing on the grate", () => {
    const closet = [
      { id: "food-1,1", kind: "blueberry", x: 1.5, z: 1.5, ready: true },
      { id: "food-2,1", kind: "blueberry", x: 2.5, z: 1.5, ready: true },
    ];
    // between the berries and the vent: the berries
    expect(interactTarget(g5, ALL_CLOSED, [], "mochi", { x: 1.83, z: 2.24 }, { food: closet })!.kind).toBe("food");
    // on the grate: the vent
    expect(interactTarget(g5, ALL_CLOSED, [], "mochi", tileCenter({ x: 2, y: 2 }), { food: closet })!.kind).toBe("vent");
  });

  it("food that's been taken isn't a target until it's back", () => {
    expect(interactTarget(g5, ALL_CLOSED, [], "kiwi", at, { food: [{ ...berries, ready: false }] })).toBeNull();
  });

  it("Mochi next to Kiwi can hand her food, but only with something in her cheeks", () => {
    const kiwi = { id: "k", role: "kiwi", x: 10.5, z: 10.5 };
    const near = { x: 10.5, z: 11.2 };
    expect(interactTarget(g5, ALL_CLOSED, [], "mochi", near, { friends: [kiwi], pouch: 0 })).toBeNull();
    const give = interactTarget(g5, ALL_CLOSED, [], "mochi", near, { friends: [kiwi], pouch: 1 })!;
    expect(give.kind).toBe("friend");
    expect(give.action).toBe("giveFood");
    expect(give.id).toBe("k");
    // nobody else gets a "give" target next to Kiwi
    expect(interactTarget(g5, ALL_CLOSED, [], "pip", near, { friends: [kiwi], pouch: 1 })).toBeNull();
  });
});

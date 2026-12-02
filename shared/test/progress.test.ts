import { describe, expect, it } from "vitest";
import { type Progress, freshProgress, isUnlocked, readProgress, recordWin, unlockAll } from "../src/progress.js";

describe("saved progress: stars and unlocked levels", () => {
  it("starts with only Level 1 open and no stars", () => {
    const p = freshProgress();
    expect(isUnlocked(p, 1)).toBe(true);
    expect(isUnlocked(p, 2)).toBe(false);
    expect(p.best).toEqual({});
  });

  it("a win saves the stars and unlocks the next level", () => {
    const p = recordWin(freshProgress(), 1, 2, 7);
    expect(p.best[1]).toBe(2);
    expect(isUnlocked(p, 2)).toBe(true);
    expect(isUnlocked(p, 3)).toBe(false);
  });

  it("keeps the best stars, never a worse run", () => {
    let p = recordWin(freshProgress(), 1, 3, 7);
    p = recordWin(p, 1, 1, 7);
    expect(p.best[1]).toBe(3);
  });

  it("replaying an early level never locks later ones", () => {
    let p: Progress = { unlocked: 5, best: { 1: 1 } };
    p = recordWin(p, 1, 3, 7);
    expect(p.unlocked).toBe(5);
  });

  it("the last level unlocks nothing past the end", () => {
    const p = recordWin({ unlocked: 7, best: {} }, 7, 3, 7);
    expect(p.unlocked).toBe(7);
  });

  it("ignores levels that don't exist", () => {
    const p = freshProgress();
    expect(recordWin(p, 0, 3, 7)).toBe(p);
    expect(recordWin(p, 8, 3, 7)).toBe(p);
  });

  it("unlock all opens every level and keeps the stars", () => {
    const p = unlockAll({ unlocked: 2, best: { 1: 3 } }, 7);
    expect(p.unlocked).toBe(7);
    expect(p.best[1]).toBe(3);
  });

  it("survives a save round trip (a page refresh)", () => {
    const p = recordWin(recordWin(freshProgress(), 1, 3, 7), 2, 2, 7);
    expect(readProgress(JSON.parse(JSON.stringify(p)), 7)).toEqual(p);
  });

  it("cleans up broken or old saves", () => {
    expect(readProgress(null, 7)).toEqual(freshProgress());
    expect(readProgress("nope", 7)).toEqual(freshProgress());
    expect(readProgress({ unlocked: 99, best: { 1: 5, 2: 0, 9: 3, x: 2 } }, 7)).toEqual({ unlocked: 7, best: { 1: 3 } });
  });
});

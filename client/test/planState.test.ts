import { describe, expect, it } from "vitest";
import { GOALS, type GoalCheck } from "../src/content/goals";
import { planState } from "../src/ui/planState";

const flags = (...on: GoalCheck[]) => (c: GoalCheck): boolean => on.includes(c);

describe("planState", () => {
  it("gives each role its own first job (level 3)", () => {
    const g = GOALS[3];
    expect(planState(g, flags(), "pip").job).toBe(0);
    expect(planState(g, flags(), "kiwi").job).toBe(1);
    expect(planState(g, flags(), "mochi").job).toBe(2);
  });

  it("shows what the team is on before your job", () => {
    const s = planState(GOALS[3], flags(), "mochi");
    expect(s.team).toBe(0);
    expect(s.waitingOn).toBe(-1);
  });

  it("waits for what a step needs (level 5, Kiwi needs blue)", () => {
    const g = GOALS[5];
    const before = planState(g, flags(), "kiwi");
    expect(before.job).toBe(2);
    expect(before.waitingOn).toBe(1);
    const after = planState(g, flags("pouch_food", "kiwi_blue"), "kiwi");
    expect(after.waitingOn).toBe(-1);
  });

  it("skips a step that stopped mattering (level 4, Mochi opened the door)", () => {
    const s = planState(GOALS[4], flags("door_open"), "kiwi");
    expect(s.done[0]).toBe(true);
    expect(s.job).toBe(3);
  });

  it("ticks everything when the item is home, and the job is to get out", () => {
    const g = GOALS[3];
    const s = planState(g, flags("item_carried", "item_home"), "mochi");
    expect(s.done.every(Boolean)).toBe(true);
    expect(s.job).toBe(g.steps.length - 1);
  });

  it("never picks an advice step as the team's next while real ones are left (level 7)", () => {
    const s = planState(GOALS[7], flags("item_carried", "cover_pip_carrying"), "pip");
    expect(s.next).toBe(3);
  });

  it("has no job without a role", () => {
    expect(planState(GOALS[1], flags(), "").job).toBe(-1);
  });
});

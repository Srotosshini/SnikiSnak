import { describe, expect, it } from "vitest";
import { TUNING, lineSeconds } from "../src/index.js";

describe("how long a cutscene line stays up", () => {
  it("short lines still get the minimum", () => {
    expect(lineSeconds("No.")).toBe(TUNING.read.min);
  });

  it("long lines get more time, letter by letter", () => {
    const long = "Bow before Queen Corvina, ruler of this rooftop and keeper of ninety-nine bottle caps!";
    expect(lineSeconds(long)).toBeCloseTo(TUNING.read.base + long.length * TUNING.read.perChar, 9);
    expect(lineSeconds(long)).toBeGreaterThan(lineSeconds("And your queen... is peckish."));
  });

  it("leaves time to read after the typing ends", () => {
    const text = "Tonight the Big House sleeps. The humans are snoring, and the pantry is FULL.";
    const reading = lineSeconds(text) * (1 - TUNING.read.typeShare);
    expect(reading).toBeGreaterThanOrEqual(1.5);
  });
});

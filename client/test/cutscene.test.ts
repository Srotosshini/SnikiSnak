// The opening cutscene (PLAN.md Section 3): every line gets time to be typed
// and read, lines never talk over each other, and the server's clock covers it all.

import { describe, expect, it } from "vitest";
import { TUNING, lineSeconds } from "@snikisnak/shared";
import { ENDING, OPENING, OPENING_LENGTH, type Beat } from "../src/content/cutscenes";
import { line } from "../src/content/script";

type LineBeat = Extract<Beat, { kind: "line" }>;
const lines = OPENING.filter((b): b is LineBeat => b.kind === "line");

describe("the opening cutscene", () => {
  it("every line exists and is in story order", () => {
    expect(lines.length).toBeGreaterThan(20);
    for (const b of lines) expect(line(b.lineId).text.length).toBeGreaterThan(0);
    for (let i = 1; i < OPENING.length; i++) expect(OPENING[i].at).toBeGreaterThanOrEqual(OPENING[i - 1].at);
  });

  it("every line stays up long enough to read it", () => {
    for (const b of lines) expect(b.slot).toBeGreaterThanOrEqual(lineSeconds(line(b.lineId).text));
  });

  it("a line is finished before the next one starts", () => {
    for (let i = 1; i < lines.length; i++) expect(lines[i - 1].at + lines[i - 1].slot).toBeLessThanOrEqual(lines[i].at);
  });

  it("the server's cutscene clock covers the whole thing", () => {
    expect(OPENING_LENGTH).toBeLessThanOrEqual(TUNING.flow.cutscene);
    expect(TUNING.flow.cutscene - OPENING_LENGTH).toBeLessThan(1.5);
    const last = OPENING[OPENING.length - 1];
    expect(last.at).toBeLessThan(TUNING.flow.cutscene);
  });
});

describe("the ending cutscene", () => {
  const endLines = ENDING.filter((b): b is LineBeat => b.kind === "line");

  it("every line stays up long enough to read, and is done before the next", () => {
    for (const b of endLines) expect(b.slot).toBeGreaterThanOrEqual(lineSeconds(line(b.lineId).text));
    for (let i = 1; i < endLines.length; i++) expect(endLines[i - 1].at + endLines[i - 1].slot).toBeLessThanOrEqual(endLines[i].at);
  });

  it("fits in the server's ending clock", () => {
    for (const b of ENDING) expect(b.at).toBeLessThan(TUNING.flow.ending);
  });
});

import { describe, expect, it } from "vitest";
import { TUNING, cleanChat } from "../src/index.js";

describe("cleaning chat messages", () => {
  it("keeps a normal message as it is", () => {
    expect(cleanChat("cat is asleep, go now")).toBe("cat is asleep, go now");
  });

  it("trims and squashes spaces and newlines", () => {
    expect(cleanChat("  wait\n\nfor   me \t ")).toBe("wait for me");
  });

  it("turns control characters into spaces and drops invisible ones", () => {
    const u = (...codes: number[]): string => String.fromCodePoint(...codes);
    expect(cleanChat(`hi${u(0, 7)} there${u(0x200b, 0x202e)}!`)).toBe("hi there!");
  });

  it("cuts long messages to the max length", () => {
    const long = "a".repeat(TUNING.chat.maxLength + 50);
    expect(cleanChat(long)).toHaveLength(TUNING.chat.maxLength);
    expect(cleanChat("abcdef", 3)).toBe("abc");
  });

  it("doesn't split an emoji in half at the cut", () => {
    const cat = String.fromCodePoint(0x1f431);
    expect(cleanChat(`ab${cat}cd`, 3)).toBe(`ab${cat}`);
  });

  it("gives empty for blank or non-text input", () => {
    expect(cleanChat("   ")).toBe("");
    expect(cleanChat(42)).toBe("");
    expect(cleanChat(undefined)).toBe("");
    expect(cleanChat({ text: "hi" })).toBe("");
  });
});

// How long a cutscene line stays up, so everyone can read it to the end
// (PLAN.md Section 3). The blip voice types it out in the first part of that
// time (TUNING.read.typeShare); the rest is for reading the finished line.

import { TUNING } from "./tuning.js";

/** Seconds a line of dialogue needs on screen. */
export function lineSeconds(text: string): number {
  const R = TUNING.read;
  return Math.max(R.min, R.base + text.length * R.perChar);
}

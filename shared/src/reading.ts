// how long a cutscene line stays up, so everyone can read it to the end

import { TUNING } from "./tuning.js";

// seconds a line of dialogue needs on screen
export function lineSeconds(text: string): number {
  const R = TUNING.read;
  return Math.max(R.min, R.base + text.length * R.perChar);
}

// tidying up what someone typed in chat before it goes to everyone

import { TUNING } from "./tuning.js";

// control characters and line breaks (newlines, tabs...) become spaces
const control = (code: number): boolean => code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;
// zero-width characters and the ones that flip text backwards just go
const invisible = (code: number): boolean =>
  (code >= 0x200b && code <= 0x200f) || (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);

// no junk characters, no runs of spaces, no newlines, not too long. "" means don't send it
export function cleanChat(text: unknown, max: number = TUNING.chat.maxLength): string {
  if (typeof text !== "string") return "";
  // by characters, not UTF-16 halves, so an emoji at the cut doesn't break in two
  const chars = [...text].map((c) => {
    const code = c.codePointAt(0) ?? 0;
    return control(code) ? " " : invisible(code) ? "" : c;
  });
  const tidy = chars.join("").replace(/\s+/g, " ").trim();
  return [...tidy].slice(0, max).join("").trim();
}

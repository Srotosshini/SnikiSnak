// Cutscene timelines (PLAN.md Section 3). Each beat starts at `at` seconds.
// The server keeps the clock (state.timer), so every player sees the same beat.
// "shot" moves the rooftop camera, "act" makes someone do something (game/Rooftop.ts),
// "line" puts a speech bubble over the speaker for `slot` seconds.

import type { Role } from "@snikisnak/shared";

export type Shot =
  | "wide" | "open" | "throne" | "line" | "pip" | "roof" | "house" | "list" | "crumbs" | "kiwi"
  | "rules" | "croissant" | "drainpipe" | "yard" | "card-kiwi" | "card-mochi" | "card-pip"
  | "dawn" | "haul" | "bite" | "credits";

export type Act =
  | "lounge" | "flap" | "lineup" | "bow" | "crownSlip" | "pose-kiwi" | "pose-mochi" | "pose-pip"
  | "lightsOut" | "scroll" | "crayon" | "headlights" | "grey" | "ungrey" | "croissant" | "point" | "slide"
  | "dawn" | "haul" | "present" | "bite" | "innocent" | "cheer" | "crumbsWindow" | "bottlecap";

export type Beat =
  | { at: number; kind: "line"; lineId: string; slot: number }
  | { at: number; kind: "shot"; shot: Shot }
  | { at: number; kind: "act"; act: Act }
  | { at: number; kind: "fanfare" }
  | { at: number; kind: "namecard"; role: Role }
  | { at: number; kind: "list" }
  | { at: number; kind: "crayon" }
  | { at: number; kind: "listAway" }
  | { at: number; kind: "title" }
  | { at: number; kind: "endList" }
  | { at: number; kind: "credits" }
  | { at: number; kind: "theEnd" };

const line = (at: number, lineId: string, slot: number): Beat => ({ at, kind: "line", lineId, slot });
const shot = (at: number, s: Shot): Beat => ({ at, kind: "shot", shot: s });
const act = (at: number, a: Act): Beat => ({ at, kind: "act", act: a });

/** "The Royal Errand": about 72 s (TUNING.flow.cutscene), skippable by everyone holding Space. */
export const OPENING: readonly Beat[] = [
  // Cold open: down past the string lights; the smugglers are slacking off.
  shot(0, "open"), act(0, "lounge"),
  { at: 0.3, kind: "fanfare" },
  // "Ahem." Everyone scrambles into a line; two of them bow. Pip doesn't.
  shot(2.5, "throne"), act(2.5, "flap"), line(2.5, "cut_crow_1", 1.6),
  shot(4.1, "line"), act(4.1, "lineup"), line(4.1, "cut_crow_2", 4.0), act(6.0, "bow"),
  shot(8.1, "pip"), line(8.1, "cut_pip_1", 2.4),
  shot(10.5, "throne"), act(10.5, "crownSlip"), line(10.5, "cut_crow_3", 2.6),
  // Name cards, one close-up each.
  shot(13.1, "card-kiwi"), act(13.1, "pose-kiwi"), { at: 13.1, kind: "namecard", role: "kiwi" },
  shot(14.3, "card-mochi"), act(14.3, "pose-mochi"), { at: 14.3, kind: "namecard", role: "mochi" },
  shot(15.5, "card-pip"), act(15.5, "pose-pip"), { at: 15.5, kind: "namecard", role: "pip" },
  // The Big House goes to sleep. She's peckish.
  shot(16.7, "house"), act(16.7, "lightsOut"), line(16.7, "cut_crow_4", 3.8),
  shot(20.5, "throne"), line(20.5, "cut_crow_5", 1.8),
  // The list: a real receipt unrolls over the roof edge, then the readable one.
  shot(22.3, "list"), act(22.3, "scroll"),
  { at: 24.0, kind: "list" },
  shot(24.9, "line"), line(24.9, "cut_kiwi_1", 1.8),
  shot(26.7, "throne"), line(26.7, "cut_crow_6", 1.8),
  shot(28.5, "line"), line(28.5, "cut_mochi_1", 2.0),
  shot(30.5, "throne"), line(30.5, "cut_crow_7", 0.9),
  shot(31.4, "line"), act(31.4, "crayon"), line(31.4, "cut_mochi_2", 1.8), { at: 31.8, kind: "crayon" },
  // Sir Crumbs.
  { at: 33.2, kind: "listAway" }, shot(33.2, "crumbs"), act(33.2, "headlights"),
  line(34.8, "cut_crow_8", 2.8),
  shot(37.6, "throne"), line(37.6, "cut_crow_9", 1.9),
  shot(39.5, "kiwi"), act(39.5, "grey"), line(39.5, "cut_kiwi_2", 1.6),
  shot(41.1, "throne"), line(41.1, "cut_crow_10", 2.8),
  // The rules.
  shot(43.9, "rules"), act(43.9, "ungrey"), line(43.9, "cut_crow_rules_1", 2.6),
  line(46.5, "cut_crow_rules_2", 3.0),
  line(49.5, "cut_crow_rules_3", 3.2),
  shot(52.7, "pip"), line(52.7, "cut_pip_3", 1.7),
  shot(54.4, "throne"), line(54.4, "cut_crow_hire", 1.8),
  // The Golden Croissant, and off they go.
  shot(56.2, "croissant"), act(56.2, "croissant"), line(56.2, "cut_crow_11", 3.6),
  shot(59.8, "throne"), act(59.8, "point"), line(59.8, "cut_crow_13", 3.2),
  shot(63.0, "drainpipe"), act(63.0, "slide"),
  shot(66.6, "yard"),
  { at: 69.0, kind: "title" },
];

/**
 * "The Croissant Ceremony" (PLAN.md Section 3, ending): about 64 s
 * (TUNING.flow.ending), after Level 7. Dawn on the rooftop; then the credits.
 */
export const ENDING: readonly Beat[] = [
  shot(0, "dawn"), act(0, "dawn"), { at: 0.2, kind: "fanfare" },
  act(0.6, "haul"),
  shot(3.6, "haul"),
  // The presentation.
  shot(7.4, "throne"), act(7.4, "present"), line(7.6, "end_crow_1", 3.0),
  shot(10.6, "pip"), line(10.6, "end_pip_1", 2.2),
  shot(12.8, "bite"), line(12.8, "end_crow_2", 1.8), act(14.2, "bite"),
  // Item eight.
  shot(17.0, "throne"), line(17.0, "end_crow_3", 1.6), { at: 18.6, kind: "endList" },
  line(18.6, "end_crow_4", 2.4),
  shot(21.2, "card-mochi"), act(21.2, "innocent"), line(21.6, "end_mochi_1", 3.0),
  shot(25.0, "throne"), line(25.0, "end_crow_5", 3.6),
  // Snacks for everyone!
  shot(28.8, "rules"), act(28.8, "cheer"), { at: 28.8, kind: "fanfare" }, line(29.4, "end_kiwi_1", 2.4),
  // Meanwhile, back at the house.
  shot(34.4, "crumbs"), act(34.4, "crumbsWindow"), line(35.4, "end_crumbs_1", 3.0),
  // The credits roll on a long receipt. Mid-credits: the bottle cap.
  shot(39.0, "credits"), { at: 39.0, kind: "credits" },
  act(45.0, "bottlecap"), line(46.6, "end_pip_2", 2.6), line(49.4, "end_crow_6", 2.8),
  line(53.0, "end_mochi_2", 2.6),
  { at: 59.0, kind: "theEnd" },
];

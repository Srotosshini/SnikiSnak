// Cutscene timelines (PLAN.md Section 3). Each beat starts at `at` seconds.
// The server keeps the clock (state.timer), so every player sees the same beat.
// "shot" moves the rooftop camera, "act" makes someone do something (game/Rooftop.ts),
// "line" puts a speech bubble over the speaker for `slot` seconds.

import { type Role, TUNING, lineSeconds } from "@snikisnak/shared";
import { line as scriptLine } from "./script";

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

/**
 * Builds a timeline in story order. Each line stays up as long as it needs to
 * be read (lineSeconds), then the next beat starts after a short gap, so lines
 * never get cut off however long they are.
 */
class Timeline {
  t = 0;
  private readonly beats: Beat[] = [];
  shot(s: Shot): this { this.beats.push(shot(this.t, s)); return this; }
  /** An action now, or `delay` seconds from now (without moving the clock). */
  act(a: Act, delay = 0): this { this.beats.push(act(this.t + delay, a)); return this; }
  beat(b: DistributiveOmit<Beat, "at">, delay = 0): this { this.beats.push({ ...b, at: this.t + delay } as Beat); return this; }
  say(id: string): this {
    const slot = lineSeconds(scriptLine(id).text);
    this.beats.push(line(this.t, id, slot));
    this.t += slot + TUNING.read.gap;
    return this;
  }
  wait(s: number): this { this.t += s; return this; }
  done(): readonly Beat[] { return [...this.beats].sort((x, y) => x.at - y.at); }
}
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** A line at a fixed time, up for as long as it takes to read (the ending's timing is hand-set around the credits). */
const say = (at: number, lineId: string): Beat => line(at, lineId, lineSeconds(scriptLine(lineId).text));

/** How long a name card stays up. */
const NAME_CARD = 1.8;

function opening(): { beats: readonly Beat[]; length: number } {
  const T = new Timeline();
  // Cold open: down past the string lights; the smugglers are slacking off.
  T.shot("open").act("lounge").beat({ kind: "fanfare" }, 0.3).wait(2.5);
  // "Ahem." Everyone scrambles into a line; two of them bow. Pip doesn't.
  T.shot("throne").act("flap").say("cut_crow_1");
  T.shot("line").act("lineup").act("bow", 2).say("cut_crow_2");
  T.shot("pip").say("cut_pip_1");
  T.shot("throne").act("crownSlip").say("cut_crow_3");
  // "Behold, my royal smugglers": a name card for each.
  T.shot("line").say("cut_crow_crew");
  for (const role of ["kiwi", "mochi", "pip"] as const) {
    T.shot(`card-${role}`).act(`pose-${role}`).beat({ kind: "namecard", role }).wait(NAME_CARD);
  }
  // The job: the Big House goes to sleep, and she's peckish.
  T.shot("house").act("lightsOut").say("cut_crow_4");
  T.shot("throne").say("cut_crow_5").say("cut_crow_list");
  // The list: a real receipt unrolls over the roof edge, then the readable one pops up.
  T.shot("list").act("scroll").wait(1.7).beat({ kind: "list" }).wait(1.2);
  T.shot("line").say("cut_kiwi_1");
  T.shot("throne").say("cut_crow_6");
  T.shot("line").say("cut_mochi_1");
  T.shot("throne").say("cut_crow_7");
  T.shot("line").act("crayon").beat({ kind: "crayon" }, 0.4).say("cut_mochi_2");
  // The guard: Sir Crumbs.
  T.beat({ kind: "listAway" }).shot("crumbs").act("headlights").wait(1.2).say("cut_crow_8").say("cut_crow_9");
  T.shot("kiwi").act("grey").say("cut_kiwi_2");
  T.shot("throne").say("cut_crow_10");
  // The rules.
  T.shot("rules").act("ungrey").say("cut_crow_rules_1").say("cut_crow_rules_2").say("cut_crow_rules_3");
  T.shot("pip").say("cut_pip_3");
  T.shot("throne").say("cut_crow_hire");
  // The Golden Croissant, and off they go.
  T.shot("croissant").act("croissant").say("cut_crow_11").say("cut_crow_12");
  T.shot("throne").act("point").say("cut_crow_13");
  T.shot("drainpipe").act("slide").wait(3.6);
  T.shot("yard").wait(2.4);
  T.beat({ kind: "title" }).wait(3);
  return { beats: T.done(), length: T.t };
}

const OPEN = opening();
/** "The Royal Errand", skippable by everyone holding Space. */
export const OPENING: readonly Beat[] = OPEN.beats;
/** How long the opening runs, in seconds (the server's TUNING.flow.cutscene must cover it). */
export const OPENING_LENGTH = OPEN.length;

/**
 * "The Croissant Ceremony" (PLAN.md Section 3, ending): about 64 s
 * (TUNING.flow.ending), after Level 7. Dawn on the rooftop; then the credits.
 */
export const ENDING: readonly Beat[] = [
  shot(0, "dawn"), act(0, "dawn"), { at: 0.2, kind: "fanfare" },
  act(0.6, "haul"),
  shot(3.6, "haul"),
  // The presentation.
  shot(7.4, "throne"), act(7.4, "present"), say(7.6, "end_crow_1"),
  shot(10.6, "pip"), say(10.7, "end_pip_1"),
  shot(13.0, "bite"), say(13.0, "end_crow_2"), act(14.2, "bite"),
  // Item eight.
  shot(17.0, "throne"), say(17.0, "end_crow_3"), { at: 19.0, kind: "endList" },
  say(19.0, "end_crow_4"),
  shot(21.2, "card-mochi"), act(21.2, "innocent"), say(21.6, "end_mochi_1"),
  shot(25.0, "throne"), say(25.0, "end_crow_5"),
  // Snacks for everyone!
  shot(28.8, "rules"), act(28.8, "cheer"), { at: 28.8, kind: "fanfare" }, say(29.4, "end_kiwi_1"),
  // Meanwhile, back at the house.
  shot(34.4, "crumbs"), act(34.4, "crumbsWindow"), say(35.4, "end_crumbs_1"),
  // The credits roll on a long receipt. Mid-credits: the bottle cap.
  shot(39.0, "credits"), { at: 39.0, kind: "credits" },
  act(45.0, "bottlecap"), say(46.6, "end_pip_2"), say(49.4, "end_crow_6"),
  say(53.0, "end_mochi_2"),
  { at: 59.0, kind: "theEnd" },
];

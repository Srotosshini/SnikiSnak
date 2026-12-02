// The cutscenes' paper layer (the opening and the ending) (PLAN.md Sections 3 and 13): paper-strip
// letterbox bars, speech bubbles over whoever is talking (with their blip
// voice), a name card for each smuggler's close-up, the readable shopping list
// (tonight's item and the Golden Croissant picked out, Mochi's crayon line),
// the title card, and "Hold Space to skip (n/3)".
// The rooftop (game/Rooftop.ts) does the acting and the camera; the server keeps the clock.

import * as THREE from "three";
import { type Role, TUNING } from "@snikisnak/shared";
import { ENDING, OPENING, type Beat } from "../content/cutscenes";
import { SPEAKER_NAMES, line } from "../content/script";
import type { Rooftop } from "../game/Rooftop";
import type { GameAudio } from "../audio";
import { Bubbles } from "./Bubbles";
import { el } from "./dom";
import { portraitImg } from "../render/Portraits";

const LIST_TITLE = ["THE ROYAL SHOPPING LIST", "(by order of Her Most Shiny Majesty)"];
const LIST = [
  "1. Get in. Don't get eaten.",
  "2. One silver thimble (for my crown collection)",
  "3. A jar of honey. The BIG one.",
  "4. The golden pen nib from the study",
  "5. The blue button. Only the blue one.",
  "6. One sparkly sock. Just one. Socks come in ones.",
  "7. THE GOLDEN CROISSANT",
];
/** The credits receipt (PLAN.md Section 13, "Credits"). Each row is [left, right]. */
const CREDITS: Array<[string, string?]> = [
  ["THE CREDITS"], ["(a very long receipt)"], [""],
  ["GAME BY"], ["Maliha Nahiyan Srotosshini"], ["design, writing, art direction"], ["Made for CGDD, Fall 2026"], [""],
  ["STARRING"],
  ["Kiwi", "Professional Worrier"], ["Mochi", "Will Eat That"], ["Pip", "'Professional'"],
  ["Queen Corvina", "Royalty"], ["Sir Crumbs", "Undefeated (mostly)"], ["The Roomba", "Itself"], [""],
  ["BUILT WITH"], ["Three.js", "MIT"], ["Colyseus", "MIT"], ["Vite", "MIT"], [""],
  ["FONTS"], ["Caveat Brush", "Pablo Impallari"], ["Shantell Sans", "Shantell Martin"], ["Courier Prime", "Alan Dague-Greene"], [""],
  ["SOUND"], ["Every beep, blip and kazoo", "made in code"], [""],
  ["No croissants were harmed."], ["One was bitten."], [""],
  ["ITEMS", "7"], ["SNACKS FOR MOCHI", "1"], ["TOTAL", "1 croissant"], [""],
  ["THANK YOU, COME AGAIN"],
];
/** Seconds the credits take to scroll past. */
const CREDITS_SCROLL = 19;
const NAME_CARDS: Record<Role, [string, string]> = {
  kiwi: ["KIWI", "Professional Worrier"],
  mochi: ["MOCHI", "Will Eat That"],
  pip: ["PIP", "'Professional'"],
};

export class CutsceneOverlay {
  private readonly root: HTMLDivElement;
  private readonly stage: HTMLDivElement;
  private readonly skip: HTMLDivElement;
  private readonly bubbles: Bubbles;
  private card: HTMLDivElement | null = null;
  private list: HTMLDivElement | null = null;
  /** The credits receipt and when it started (it scrolls on the cutscene clock, not the wall clock). */
  private roll: { el: HTMLDivElement; at: number } | null = null;
  private elapsed = 0;
  private played = 0;
  private holding = false;
  private readonly onKey = (e: KeyboardEvent, down: boolean): void => {
    if (e.code !== "Space") return;
    e.preventDefault();
    if (e.repeat || down === this.holding) return;
    this.holding = down;
    this.sendSkip(down);
  };
  private readonly keyDown = (e: KeyboardEvent): void => this.onKey(e, true);
  private readonly keyUp = (e: KeyboardEvent): void => this.onKey(e, false);

  private readonly beats: readonly Beat[];
  private readonly total: number;

  constructor(parent: HTMLElement, private readonly rooftop: Rooftop, private readonly sound: GameAudio,
              private readonly sendSkip: (holding: boolean) => void, which: "opening" | "ending" = "opening") {
    this.beats = which === "ending" ? ENDING : OPENING;
    this.total = which === "ending" ? TUNING.flow.ending : TUNING.flow.cutscene;
    this.root = el("div", "cutscene");
    parent.appendChild(this.root);
    el("div", "letterbox top", this.root);
    el("div", "letterbox bottom", this.root);
    this.stage = el("div", "cut-stage", this.root);
    this.bubbles = new Bubbles(this.root, sound.blips);
    this.skip = el("div", "cut-skip", this.root);
    this.rooftop.sfx = (name, volume) => this.sound.sfx.play(name, undefined, volume ?? 0.8, "ui");
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
  }

  /** Called every state patch with the server's timer. */
  update(timer: number, skipping: number, players: number): void {
    const elapsed = this.total - timer;
    this.elapsed = elapsed;
    while (this.played < this.beats.length && this.beats[this.played].at <= elapsed) {
      const beat = this.beats[this.played++];
      // Joining late (or a slow patch): don't replay old lines all at once. Shots and acts still apply.
      if (elapsed - beat.at < 2 || beat.kind === "shot" || beat.kind === "act") this.play(beat);
    }
    if (this.roll) {
      const k = Math.min(1, (elapsed - this.roll.at) / CREDITS_SCROLL);
      this.roll.el.style.transform = `translateY(calc(${-k * 100}% - ${k * 112}vh)) rotate(1deg)`;
    }
    // Night on the rooftop: wind and crickets under everything.
    this.sound.sfx.updateLoop("wind", true);
    this.sound.sfx.updateLoop("crickets", true, undefined, 0.7);
    this.skip.textContent = `Hold Space to skip (${skipping}/${players})`;
    this.skip.classList.toggle("holding", this.holding);
  }

  /** Every frame: keep the bubbles over the speakers' heads. */
  frame(camera: THREE.Camera): void {
    this.bubbles.update(camera);
  }

  private play(beat: Beat): void {
    switch (beat.kind) {
      case "shot": this.rooftop.setShot(beat.shot); break;
      case "act": this.rooftop.act(beat.act); break;
      case "fanfare": this.sound.music.fanfare(); break;
      case "line": this.say(beat.lineId, beat.slot); break;
      case "namecard": this.nameCard(beat.role); break;
      case "list": this.showList(); break;
      case "crayon": this.crayon(); break;
      case "listAway": this.list?.remove(); this.list = null; break;
      case "title": this.title(); break;
      case "endList": this.showList(true); break;
      case "credits": this.credits(); break;
      case "theEnd": this.theEnd(); break;
    }
  }

  /** A line in a bubble over the speaker, typed out with their blip voice. */
  private say(id: string, slot: number): void {
    const l = line(id);
    const anchor = this.rooftop.anchorFor(l.who);
    if (!anchor) return;
    this.bubbles.say(anchor.target, anchor.height, SPEAKER_NAMES[l.who], l.text, l.who, slot);
  }

  /** One name card at a time, stamped on during that smuggler's close-up. */
  private nameCard(role: Role): void {
    this.card?.remove();
    const [name, tag] = NAME_CARDS[role];
    const c = el("div", "card name-card solo", this.stage);
    const photo = el("div", "photo", c);
    const shot = el("div", "photo-shot", photo);
    shot.dataset.shot = role;
    shot.appendChild(portraitImg(role, "full", name));
    el("div", "nc-name boil", c, name);
    el("div", "nc-tag", c, tag);
    this.card = c;
    this.sound.sfx.play("stamp", undefined, 0.6, "ui");
    window.setTimeout(() => { if (this.card === c) { c.remove(); this.card = null; } }, 1300);
  }

  /** The readable list pops up beside the action, line by line. */
  private showList(ending = false): void {
    this.list?.remove();
    const receipt = el("div", "receipt cut-list", this.stage);
    for (const text of LIST_TITLE) el("div", "receipt-line title", receipt, text);
    LIST.forEach((text, i) => {
      const done = ending ? " done" : "";
      const row = el("div", `receipt-line${i === 0 && !ending ? " tonight" : ""}${i === LIST.length - 1 ? " croissant" : ""}${done}`, receipt, text);
      row.style.animationDelay = `${0.2 + i * 0.12}s`;
    });
    this.list = receipt;
    this.sound.sfx.play("cardFlip", undefined, 1, "ui");
    if (ending) {
      // Everything ticked off... and one line circled.
      el("div", "receipt-line crayon circled", receipt, "8. snacks for mochi");
      window.setTimeout(() => { if (this.list === receipt) { receipt.remove(); this.list = null; } }, 5200);
    }
  }

  /** The credits: a long receipt scrolling up the right side. */
  private credits(): void {
    this.list?.remove();
    this.list = null;
    const roll = el("div", "receipt credits-roll", this.stage);
    for (const [left, right] of CREDITS) {
      const row = el("div", right === undefined ? "credit-line" : "credit-line pair", roll);
      el("span", "", row, left);
      if (right !== undefined) el("span", "credit-right", row, right);
    }
    this.roll = { el: roll, at: this.elapsed };
    this.sound.sfx.play("cardFlip", undefined, 1, "ui");
  }

  /** The very end. */
  private theEnd(): void {
    const t = el("div", "cut-title the-end boil", this.stage);
    el("div", "title-big", t, "The End");
    el("div", "title-small", t, "Thanks for playing!");
    this.sound.music.fanfare();
  }

  /** Mochi's addition, in wobbly crayon. */
  private crayon(): void {
    if (!this.list) return;
    el("div", "receipt-line crayon", this.list, "8. snacks for mochi");
    this.sound.sfx.play("scribble", undefined, 1, "ui");
  }

  private title(): void {
    this.card?.remove();
    const t = el("div", "cut-title boil", this.stage);
    el("div", "title-big", t, "SnikiSnak");
    el("div", "title-small", t, "Midnight Sneaky Snack");
    el("div", "title-by", t, line("start_wall_byline").text);
    this.sound.music.fanfare();
  }

  dispose(): void {
    if (this.holding) this.sendSkip(false);
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    this.rooftop.sfx = null;
    this.sound.sfx.stopLoops();
    this.rooftop.resetScene();
    this.rooftop.setShot("orbit");
    this.bubbles.dispose();
    this.root.remove();
  }
}

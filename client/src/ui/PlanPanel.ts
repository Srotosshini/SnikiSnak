// The level's plan (content/goals.ts) on screen, so nobody has to guess what to do:
//   - during play, a small panel on the right: the goal, then each step with the
//     faces of who does it, ticked off as the team gets there. Your own steps
//     stand out, and the first unticked step is marked as "next";
//   - hold Tab for the full plan: steps, tips and the keys;
//   - the briefing shows the same steps, with "your job" picked out.

import type { Role } from "@snikisnak/shared";
import { CONTROLS, GOALS, type GoalCheck, type GoalStep, type LevelGoal } from "../content/goals";
import { CHARACTERS } from "../content/characters";
import { portraitImg } from "../render/Portraits";
import { el } from "./dom";

export type GoalFlags = Partial<Record<GoalCheck, boolean>>;

/** These follow the game as it is right now (a dropped item un-ticks); the rest stay ticked once done. */
const LIVE: ReadonlySet<GoalCheck> = new Set<GoalCheck>(["item_carried", "item_home"]);

const ALL: Role[] = ["kiwi", "mochi", "pip"];

function isMine(step: GoalStep, role: Role | ""): boolean {
  return step.who === "all" || (role !== "" && step.who.includes(role));
}

function faces(who: Role[] | "all", parent: HTMLElement): void {
  const box = el("span", "plan-faces", parent);
  for (const r of who === "all" ? ALL : who) {
    const f = el("span", "plan-face", box);
    f.dataset.role = r;
    f.appendChild(portraitImg(r, "face", CHARACTERS[r].name));
  }
}

/** One list of steps (used by the panel, the Tab overlay and the briefing). */
function stepList(goal: LevelGoal, parent: HTMLElement): HTMLLIElement[] {
  const list = el("ol", "plan-steps", parent);
  return goal.steps.map((s) => {
    const li = el("li", "plan-step", list);
    el("span", "plan-check", li);
    faces(s.who, li);
    el("span", "plan-text", li, s.text);
    return li;
  });
}

export class PlanPanel {
  private readonly goal: LevelGoal | undefined;
  private readonly panel: HTMLDivElement;
  private readonly overlay: HTMLDivElement;
  private readonly rows: HTMLLIElement[] = [];
  private readonly bigRows: HTMLLIElement[] = [];
  private readonly sticky = new Set<GoalCheck>();
  private role: Role | "" = "";
  private playing = false;
  private tab = false;
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code !== "Tab") return;
    e.preventDefault();
    this.tab = e.type === "keydown";
    this.overlay.hidden = !(this.tab && this.playing);
  };

  constructor(parent: HTMLElement, levelId: number, levelTitle: string) {
    this.goal = GOALS[levelId];
    this.panel = el("div", "card plan-panel", parent);
    this.overlay = el("div", "plan-overlay", parent);
    this.overlay.hidden = true;
    this.panel.hidden = true;
    if (this.goal) {
      const head = el("div", "plan-head", this.panel);
      el("span", "plan-title", head, "The plan");
      const hint = el("span", "plan-hint", head);
      hint.append(el("span", "keycap", undefined, "Tab"), " more");
      el("div", "plan-goal", this.panel, this.goal.goal);
      this.rows.push(...stepList(this.goal, this.panel));

      const big = el("div", "card plan-big", this.overlay);
      el("div", "plan-big-title", big, levelTitle);
      el("div", "plan-goal", big, this.goal.goal);
      this.bigRows.push(...stepList(this.goal, big));
      const cols = el("div", "plan-cols", big);
      const tips = el("div", "plan-tips", cols);
      el("div", "plan-sub", tips, "Tips");
      const ul = el("ul", "", tips);
      for (const t of this.goal.tips) el("li", "", ul, t);
      const keys = el("div", "plan-keys", cols);
      el("div", "plan-sub", keys, "Keys");
      const table = el("table", "controls", keys);
      for (const [k, what] of CONTROLS) {
        const tr = el("tr", "", table);
        const td = el("td", "key", tr);
        el("span", "", td, k);
        el("td", "", tr, what);
      }
    }
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKey);
  }

  /** Whose steps to pick out (the character you control). */
  setRole(role: Role | ""): void {
    if (role === this.role || !this.goal) return;
    this.role = role;
    this.goal.steps.forEach((s, i) => {
      const mine = role !== "" && s.who !== "all" && s.who.includes(role);
      this.rows[i].classList.toggle("mine", mine);
      this.bigRows[i].classList.toggle("mine", mine);
    });
  }

  setPlaying(playing: boolean): void {
    this.playing = playing;
    this.panel.hidden = !playing || !this.goal;
    if (!playing) this.overlay.hidden = true;
    else if (this.tab) this.overlay.hidden = false;
  }

  /** Where the panel sits on screen (empty while it's hidden), so edge markers can keep off it. */
  rects(): DOMRect[] {
    return this.panel.hidden ? [] : [this.panel.getBoundingClientRect()];
  }

  /** Tick steps off from what the game says is true now. */
  update(flags: GoalFlags): void {
    if (!this.goal) return;
    for (const [k, v] of Object.entries(flags) as Array<[GoalCheck, boolean]>) if (v && !LIVE.has(k)) this.sticky.add(k);
    let next = -1;
    this.goal.steps.forEach((s, i) => {
      const done = s.check !== "none" && (LIVE.has(s.check) ? !!flags[s.check] : this.sticky.has(s.check));
      if (!done && next < 0 && s.check !== "none") next = i;
      for (const row of [this.rows[i], this.bigRows[i]]) row.classList.toggle("done", done);
    });
    this.goal.steps.forEach((_s, i) => {
      for (const row of [this.rows[i], this.bigRows[i]]) row.classList.toggle("next", i === next);
    });
  }

  /** The plan for the briefing card, with your own job picked out. */
  static briefing(parent: HTMLElement, levelId: number, role: Role | ""): void {
    const goal = GOALS[levelId];
    if (!goal) return;
    el("div", "plan-goal", parent, goal.goal);
    const rows = stepList(goal, parent);
    goal.steps.forEach((s, i) => rows[i].classList.toggle("mine", isMine(s, role) && s.who !== "all"));
    if (role) {
      const mine = goal.abilities[role];
      const you = el("div", "plan-you", parent);
      el("strong", "", you, `You're ${CHARACTERS[role].name}. `);
      you.append(`Your keys here: ${mine.map((a) => `${a.key} ${a.name.toLowerCase()}`).join(", ")}.`);
    }
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKey);
    this.panel.remove();
    this.overlay.remove();
  }
}

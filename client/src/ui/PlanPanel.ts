// the plan: a big "your job" card, a small checklist, and the full plan on Tab

import type { Role } from "@snikisnak/shared";
import { CONTROLS, GOALS, type GoalCheck, type GoalStep, type LevelGoal } from "../content/goals";
import { CHARACTERS } from "../content/characters";
import { portraitImg } from "../render/Portraits";
import type { GameAudio } from "../audio";
import { el } from "./dom";
import { type PlanState, isMine, planState } from "./planState";

export type GoalFlags = Partial<Record<GoalCheck, boolean>>;

// these follow the game as it is right now, the rest stay ticked once done
const LIVE: ReadonlySet<GoalCheck> = new Set<GoalCheck>(["item_carried", "item_home"]);

const ALL: Role[] = ["kiwi", "mochi", "pip"];

function faces(who: Role[] | "all", parent: HTMLElement): void {
  const box = el("span", "plan-faces", parent);
  for (const r of who === "all" ? ALL : who) {
    const f = el("span", "plan-face", box);
    f.dataset.role = r;
    f.appendChild(portraitImg(r, "face", CHARACTERS[r].name));
  }
}

// "Ring the counter bell [E]"
function doLine(step: GoalStep, parent: HTMLElement, cls: string): HTMLElement {
  const d = el("span", cls, parent, step.short);
  if (step.key) d.append(" ", el("span", "keycap", undefined, step.key));
  return d;
}

// one list of steps: short ones for the corner, with the how for Tab
function stepList(goal: LevelGoal, parent: HTMLElement, full: boolean): HTMLLIElement[] {
  const list = el("ol", `plan-steps${full ? " full" : ""}`, parent);
  return goal.steps.map((s) => {
    const li = el("li", "plan-step", list);
    el("span", "plan-check", li);
    faces(s.who, li);
    const words = el("span", "plan-words", li);
    if (full) {
      doLine(s, words, "plan-do");
      el("span", "plan-how", words, s.text);
    } else {
      el("span", "plan-do", words, s.short);
    }
    return li;
  });
}

export interface Job { step: GoalStep; waiting: boolean; }

export class PlanPanel {
  private readonly goal: LevelGoal | undefined;
  private readonly jobCard: HTMLDivElement;
  private readonly panel: HTMLDivElement;
  private readonly overlay: HTMLDivElement;
  private readonly rows: HTMLLIElement[] = [];
  private readonly bigRows: HTMLLIElement[] = [];
  private readonly sticky = new Set<GoalCheck>();
  private state: PlanState | null = null;
  private jobKey = "";
  private role: Role | "" = "";
  private playing = false;
  private tab = false;
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code !== "Tab") return;
    e.preventDefault();
    this.tab = e.type === "keydown";
    this.overlay.hidden = !(this.tab && this.playing);
  };

  constructor(parent: HTMLElement, levelId: number, levelTitle: string, private readonly sound: GameAudio | null = null) {
    this.goal = GOALS[levelId];
    this.jobCard = el("div", "card plan-job", parent);
    this.panel = el("div", "card plan-panel", parent);
    this.overlay = el("div", "plan-overlay", parent);
    this.overlay.hidden = true;
    this.panel.hidden = true;
    this.jobCard.hidden = true;
    if (this.goal) {
      const head = el("div", "plan-head", this.panel);
      el("span", "plan-title", head, "The plan");
      const hint = el("span", "plan-hint", head);
      hint.append("hold ", el("span", "keycap", undefined, "Tab"));
      this.rows.push(...stepList(this.goal, this.panel, false));

      const big = el("div", "card plan-big", this.overlay);
      el("div", "plan-big-title", big, levelTitle);
      el("div", "plan-goal", big, this.goal.goal);
      this.bigRows.push(...stepList(this.goal, big, true));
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

  // whose steps to pick out (the character you control)
  setRole(role: Role | ""): void {
    if (role === this.role || !this.goal) return;
    this.role = role;
    this.goal.steps.forEach((s, i) => {
      const mine = role !== "" && s.who !== "all" && s.who.includes(role);
      this.rows[i].classList.toggle("mine", mine);
      this.bigRows[i].classList.toggle("mine", mine);
    });
    this.jobKey = "";
  }

  setPlaying(playing: boolean): void {
    this.playing = playing;
    this.panel.hidden = !playing || !this.goal;
    this.jobCard.hidden = !playing || !this.goal || this.role === "";
    if (!playing) this.overlay.hidden = true;
    else if (this.tab) this.overlay.hidden = false;
  }

  // where the cards sit on screen, so edge markers can keep off them
  rects(): DOMRect[] {
    return [this.panel, this.jobCard].filter((d) => !d.hidden).map((d) => d.getBoundingClientRect());
  }

  // your job right now, for the marker in the world
  job(): Job | null {
    if (!this.goal || !this.state || this.state.job < 0) return null;
    return { step: this.goal.steps[this.state.job], waiting: this.state.waitingOn >= 0 };
  }

  // tick steps off from what the game says is true now
  update(flags: GoalFlags): void {
    if (!this.goal) return;
    for (const [k, v] of Object.entries(flags) as Array<[GoalCheck, boolean]>) if (v && !LIVE.has(k)) this.sticky.add(k);
    const has = (c: GoalCheck): boolean => (LIVE.has(c) ? !!flags[c] : this.sticky.has(c));
    const st = planState(this.goal, has, this.role);
    this.state = st;
    this.goal.steps.forEach((_s, i) => {
      for (const row of [this.rows[i], this.bigRows[i]]) {
        row.classList.toggle("done", st.done[i]);
        row.classList.toggle("next", i === st.next && i !== st.job);
        row.classList.toggle("job", i === st.job && !st.done[i]);
      }
    });
    this.drawJob(st);
  }

  // the big card: what you do now, how, and what the others are on
  private drawJob(st: PlanState): void {
    const goal = this.goal;
    if (!goal || st.job < 0) return;
    const key = `${this.role}|${st.job}|${st.waitingOn}|${st.team}|${st.done[st.job]}`;
    if (key === this.jobKey) return;
    const first = this.jobKey === "";
    this.jobKey = key;
    const step = goal.steps[st.job];
    const card = this.jobCard;
    card.replaceChildren();
    card.dataset.role = this.role;
    card.classList.toggle("waiting", st.waitingOn >= 0);
    const head = el("div", "job-head", card);
    el("span", "job-tag", head, "Your job");
    el("span", "job-count", head, `Step ${st.job + 1} of ${goal.steps.length}`);
    const main = el("div", "job-main", card);
    if (this.role) {
      const me = el("span", "plan-face job-face", main);
      me.dataset.role = this.role;
      me.appendChild(portraitImg(this.role, "face", CHARACTERS[this.role].name));
    }
    doLine(step, main, "job-do");
    el("div", "job-how", card, step.text);
    const other = st.waitingOn >= 0 ? st.waitingOn : st.team;
    if (other >= 0) {
      const s = goal.steps[other];
      const row = el("div", `job-team${st.waitingOn >= 0 ? " wait" : ""}`, card);
      el("span", "job-team-label", row, st.waitingOn >= 0 ? "Wait for" : "Meanwhile");
      faces(s.who, row);
      el("span", "job-team-do", row, s.short);
    }
    // a little hop when the job changes, so you notice
    if (!first) {
      card.classList.remove("new");
      void card.offsetWidth;
      card.classList.add("new");
      this.sound?.sfx.play("pap", undefined, 0.7, "ui");
    }
  }

  // the plan for the briefing card, with your own job picked out
  static briefing(parent: HTMLElement, levelId: number, role: Role | ""): void {
    const goal = GOALS[levelId];
    if (!goal) return;
    el("div", "plan-goal", parent, goal.goal);
    if (role) {
      const you = el("div", "plan-you", parent);
      const head = el("div", "plan-you-head", you);
      const f = el("span", "plan-face", head);
      f.dataset.role = role;
      f.appendChild(portraitImg(role, "face", CHARACTERS[role].name));
      el("strong", "", head, `You're ${CHARACTERS[role].name}. Your jobs:`);
      const list = el("ol", "plan-you-list", you);
      for (const s of goal.steps) {
        if (!isMine(s, role) || s.who === "all") continue;
        doLine(s, el("li", "", list), "plan-do");
      }
      const out = goal.steps[goal.steps.length - 1];
      doLine(out, el("li", "", list), "plan-do");
    }
    el("div", "plan-sub", parent, "The whole team");
    const rows = stepList(goal, parent, false);
    goal.steps.forEach((s, i) => rows[i].classList.toggle("mine", isMine(s, role) && s.who !== "all"));
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKey);
    this.jobCard.remove();
    this.panel.remove();
    this.overlay.remove();
  }
}

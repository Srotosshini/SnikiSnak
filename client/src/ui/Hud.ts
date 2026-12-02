// HUD basics (PLAN.md Section 13, "HUD during play"):
//   top centre   the Sir Crumbs meter: a cat face whose eyes open as he gets suspicious
//   top right    the level name and the list item, crossed out when it reaches the exit
//   bottom left  three teammate portraits with status (yours bigger, with your detection meter)
//   bottom centre the interaction prompt with its hold progress
//   bottom right your two ability cards for this level, plus Kiwi's colour or Mochi's pouch
//   left         callouts: what the team just did ("Pip picked the lock!")
//   above the prompt  your status: hidden, blended, covered, noticed, chased
// plus toasts, and the results: "Level complete" prints as a receipt line by
// line with the stars stamped on one at a time; "Caught!" is a big ink stamp
// over a sketch of two jars. The Crow's line is spoken with her blip voice.

import { LEVELS, ROLES, type Role } from "@snikisnak/shared";
import { line } from "../content/script";
import { CHARACTERS } from "../content/characters";
import { el } from "./dom";
import { fillLevelOptions } from "../progress";
import { portraitImg } from "../render/Portraits";
import type { GameAudio } from "../audio";

export interface Prompt {
  text: string;
  /** Greyed out: your role can't do it. */
  disabled?: boolean;
  /** Hold progress 0..1, or undefined for no bar. */
  progress?: number;
}

export interface ResultInfo {
  kind: "caught" | "complete";
  stars: number;
  leftBehind: string[];
  home: string[];
  time: number;
  isHost: boolean;
  level: number;
  levelName: string;
  item: string | null;
}

export interface TeamMember {
  role: Role;
  name: string;
  me: boolean;
  seen: number;
  status: string[];
  /** Kiwi's food colour ("" = leaf green) and its seconds left. */
  color?: string;
  colorLeft?: number;
  /** Mochi's pouch, oldest first. */
  pouch?: string[];
}

export interface StatusChip { text: string; kind: "safe" | "warn" | "danger"; }

/** Kiwi's live colour or Mochi's pouch, shown as a third ability card. */
export interface AbilityState { color?: string; colorLeft?: number; pouch?: string[]; }

const FOOD_SHORT: Record<string, string> = { strawberry: "strawberry", cheese: "cheese", blueberry: "blueberry" };

export type CatMood = "asleep" | "calm" | "suspicious" | "angry";

export type HudAction = { type: "retry" } | { type: "next" } | { type: "select"; level: number };

const TOAST_MS = 2000;
const SVG = "http://www.w3.org/2000/svg";

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

function starSvg(filled: boolean): SVGSVGElement {
  const s = svg("svg", { viewBox: "0 0 24 24", class: filled ? "star filled" : "star" });
  svg("polygon", { points: "12,2 15,9 22,9.5 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9.5 9,9" }, s);
  return s;
}

/** The Sir Crumbs face: ears, head, and eyes that change with his mood. */
function catFace(): { root: SVGSVGElement; setMood(m: CatMood): void } {
  const root = svg("svg", { viewBox: "0 0 64 52", class: "cat-face" });
  svg("polygon", { points: "8,22 14,2 26,14", class: "ear" }, root);
  svg("polygon", { points: "56,22 50,2 38,14", class: "ear" }, root);
  svg("ellipse", { cx: 32, cy: 30, rx: 26, ry: 20, class: "head" }, root);
  const eyes = [svg("ellipse", { cx: 22, cy: 28, rx: 5, ry: 1, class: "eye" }, root), svg("ellipse", { cx: 42, cy: 28, rx: 5, ry: 1, class: "eye" }, root)];
  const brows = [svg("line", { x1: 16, y1: 19, x2: 27, y2: 23, class: "brow" }, root), svg("line", { x1: 48, y1: 19, x2: 37, y2: 23, class: "brow" }, root)];
  svg("polygon", { points: "29,36 35,36 32,39", class: "nose" }, root);
  const setMood = (m: CatMood): void => {
    const ry = m === "asleep" ? 0.6 : m === "calm" ? 2 : m === "suspicious" ? 4 : 5;
    for (const e of eyes) e.setAttribute("ry", String(ry));
    for (const b of brows) b.style.display = m === "angry" ? "" : "none";
    root.dataset.mood = m;
  };
  setMood("asleep");
  return { root, setMood };
}

export class Hud {
  private readonly root: HTMLDivElement;
  private readonly prompt: HTMLDivElement;
  private readonly promptText: HTMLSpanElement;
  private readonly promptBar: HTMLDivElement;
  private readonly promptFill: HTMLDivElement;
  private readonly toastBox: HTMLDivElement;
  private readonly label: HTMLDivElement;
  private readonly catBox: HTMLDivElement;
  private readonly cat = catFace();
  private readonly catText: HTMLSpanElement;
  private readonly team: HTMLDivElement;
  private readonly abilities: HTMLDivElement;
  private readonly voice: HTMLDivElement;
  private result: HTMLDivElement | null = null;
  private resultKey = "";
  private resultTimers: number[] = [];
  private teamKey = "";
  private abilityKey = "";
  private readonly callouts: HTMLDivElement;
  private dark: HTMLDivElement | null = null;
  private readonly status: HTMLDivElement;
  private readonly stateCard: HTMLDivElement;
  private stateKey = "";

  constructor(parent: HTMLElement, private readonly onAction: (a: HudAction) => void, private readonly sound: GameAudio | null = null) {
    this.root = el("div", "hud", parent);
    this.label = el("div", "card hud-label", this.root);

    this.catBox = el("div", "card hud-cat", this.root);
    this.catBox.appendChild(this.cat.root);
    this.catText = el("span", "cat-text", this.catBox);

    this.prompt = el("div", "card hud-prompt", this.root);
    this.promptText = el("span", "prompt-text", this.prompt);
    this.promptBar = el("div", "prompt-bar", this.prompt);
    this.promptFill = el("div", "prompt-fill", this.promptBar);

    this.toastBox = el("div", "hud-toasts", this.root);
    this.team = el("div", "hud-team", this.root);
    this.abilities = el("div", "hud-abilities", this.root);
    this.stateCard = el("div", "card ability-card state-card");
    this.voice = el("div", "card hud-voice", this.root);
    this.callouts = el("div", "hud-callouts", this.root);
    this.status = el("div", "card hud-status", this.root);
    this.status.hidden = true;
  }

  /** A line about what the team just did, with the face of whoever did it. Shown for a few seconds. */
  callout(text: string, role: Role | null = null): void {
    const c = el("div", "card hud-callout", this.callouts);
    if (role) {
      const face = el("span", "callout-face", c);
      face.dataset.role = role;
      face.appendChild(portraitImg(role, "face", CHARACTERS[role].name));
    }
    el("span", "callout-text", c, text);
    while (this.callouts.children.length > 3) this.callouts.firstElementChild?.remove();
    window.setTimeout(() => c.classList.add("out"), 4500);
    window.setTimeout(() => c.remove(), 5000);
    this.sound?.sfx.play("pap", undefined, 0.6, "ui");
  }

  private lookHint: HTMLDivElement | null = null;

  /** A small note while the mouse is free: click (or walk) to look around with it. */
  setLookHint(show: boolean): void {
    if (show && !this.lookHint) this.lookHint = el("div", "card hud-look-hint", this.root, "Click to look around with the mouse");
    else if (!show && this.lookHint) { this.lookHint.remove(); this.lookHint = null; }
  }

  /** Lights out (Section 13): a chalk timer at the top and darker screen edges. */
  setLightsOut(left: number): void {
    const on = left > 0;
    this.root.classList.toggle("lights-out", on);
    if (!on) { this.dark?.remove(); this.dark = null; return; }
    if (!this.dark) this.dark = el("div", "card hud-lightsout", this.root);
    const s = Math.ceil(left);
    const text = `Lights out 0:${String(s).padStart(2, "0")}`;
    if (this.dark.textContent !== text) this.dark.textContent = text;
  }

  /** Your own situation in a word or two, just above the prompt. */
  setStatus(s: StatusChip | null): void {
    this.status.hidden = !s;
    if (!s) return;
    if (this.status.textContent !== s.text) this.status.textContent = s.text;
    this.status.dataset.kind = s.kind;
  }

  /** The push-to-talk indicator: "talking", "idle", "muted" or "nomic". */
  setVoice(state: "talking" | "idle" | "muted" | "nomic" | "off", pushToTalk: boolean): void {
    this.voice.hidden = state === "off";
    this.voice.dataset.state = state;
    this.voice.textContent = state === "talking" ? "Talking..."
      : state === "muted" ? "Mic muted (M)"
      : state === "nomic" ? "No mic: pings and barks still work"
      : pushToTalk ? "Hold V to talk" : "Open mic (M mutes)";
  }

  setLevel(name: string, item: string | null): void {
    this.label.replaceChildren();
    el("div", "level-name", this.label, name);
    el("div", "level-item", this.label, item ?? "Get out alive.");
  }

  setItemDone(done: boolean): void {
    this.label.classList.toggle("done", done);
  }

  /** Hide the whole HUD while a cutscene plays (the jar scene). */
  setCutscene(on: boolean): void {
    this.root.classList.toggle("in-cutscene", on);
  }

  /** Show or hide the in-play parts (hidden during the intro, briefing and results). */
  setPlaying(playing: boolean): void {
    this.root.classList.toggle("not-playing", !playing);
  }

  setCat(mood: CatMood, text: string): void {
    this.cat.setMood(mood);
    this.catText.textContent = text;
  }

  setPrompt(p: Prompt | null): void {
    this.prompt.hidden = !p;
    if (!p) return;
    // "Hold E — Pick the lock": the key is drawn as a little keycap.
    const m = /^(.*?)\b([A-Z])( — .*)$/.exec(p.text);
    if (m) {
      this.promptText.replaceChildren(m[1], el("span", "keycap", undefined, m[2]), m[3].replace(/^ — /, ""));
    } else {
      this.promptText.textContent = p.text;
    }
    this.prompt.classList.toggle("disabled", !!p.disabled);
    this.promptBar.hidden = p.progress === undefined;
    if (p.progress !== undefined) this.promptFill.style.width = `${Math.round(p.progress * 100)}%`;
  }

  setTeam(members: TeamMember[]): void {
    const key = members.map((m) => `${m.role}${m.name}${m.me}${m.status.join()}${m.color ?? ""}${(m.pouch ?? []).join()}`).join("|");
    if (key !== this.teamKey) {
      this.teamKey = key;
      this.team.replaceChildren();
      const sorted = [...members].sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role));
      for (const m of sorted) {
        const sheet = CHARACTERS[m.role];
        const card = el("div", `card portrait-card${m.me ? " me" : ""}`, this.team);
        card.dataset.role = m.role;
        const face = el("div", "portrait", card);
        face.dataset.shot = m.role;
        if (m.color) face.dataset.color = m.color;
        face.appendChild(portraitImg(m.role, "face", sheet.name));
        if (m.color) el("span", "color-time", face);
        if (m.pouch?.length) {
          const dots = el("span", "pouch-dots", face);
          for (const f of m.pouch) { const d = el("span", "pouch-dot", dots); d.dataset.food = f; }
        }
        const info = el("div", "portrait-info", card);
        el("div", "portrait-name", info, m.me ? `${m.name} (you)` : m.name);
        const tags = el("div", "portrait-tags", info);
        for (const s of m.status) el("span", `tag tag-${s.replace(/\s+/g, "-")}`, tags, s);
        if (m.me) {
          const bar = el("div", "meter-bar", info);
          el("div", "meter-fill", bar);
        }
      }
    }
    // Kiwi's seconds left tick down without a rebuild.
    for (const m of members) {
      if (!m.color) continue;
      const t = this.team.querySelector<HTMLSpanElement>(`.portrait-card[data-role="${m.role}"] .color-time`);
      const text = `${Math.ceil(m.colorLeft ?? 0)}`;
      if (t && t.textContent !== text) t.textContent = text;
    }
    // The detection meter changes every frame: update it without rebuilding.
    const mine = members.find((m) => m.me);
    const fill = this.team.querySelector<HTMLDivElement>(".portrait-card.me .meter-fill");
    if (mine && fill) {
      fill.style.width = `${Math.round(mine.seen * 100)}%`;
      fill.className = `meter-fill${mine.seen >= 1 ? " alarm" : mine.seen >= 0.35 ? " warn" : ""}`;
    }
  }

  /** Your two ability cards: what your role does in this level (or its usual two). */
  setAbilities(role: Role | "", cards?: ReadonlyArray<{ key: string; name: string }>): void {
    const list = role ? cards ?? CHARACTERS[role].abilities : [];
    const key = role + JSON.stringify(list);
    if (key === this.abilityKey) return;
    this.abilityKey = key;
    this.abilities.replaceChildren();
    for (const a of list) {
      const card = el("div", "card ability-card", this.abilities);
      el("span", "ability-key", card, a.key);
      el("span", "ability-name", card, a.name);
    }
    this.stateKey = "";
  }

  /** A third card for what you're holding on to: Kiwi's colour (and seconds left) or Mochi's pouch. */
  setAbilityState(st: AbilityState | null): void {
    const pouch = st?.pouch ?? [];
    const show = !!st && (!!st.color || pouch.length > 0);
    const key = show ? `${st!.color ?? ""}|${Math.ceil(st!.colorLeft ?? 0)}|${pouch.join()}` : "";
    if (key === this.stateKey) return;
    this.stateKey = key;
    if (!show) { this.stateCard.remove(); return; }
    if (!this.stateCard.parentElement) this.abilities.appendChild(this.stateCard);
    this.stateCard.replaceChildren();
    if (st!.color) {
      this.stateCard.dataset.color = st!.color;
      el("span", "ability-key", this.stateCard, `${Math.ceil(st!.colorLeft ?? 0)}s`);
      el("span", "ability-name", this.stateCard, `You're ${st!.color}`);
    } else {
      delete this.stateCard.dataset.color;
      const dots = el("span", "ability-key pouch-dots big", this.stateCard);
      for (const f of pouch) { const d = el("span", "pouch-dot", dots); d.dataset.food = f; }
      el("span", "ability-name", this.stateCard, `Pouch ${pouch.length}/3: ${FOOD_SHORT[pouch[0]] ?? ""} next`);
    }
  }

  toast(text: string): void {
    const t = el("div", "card hud-toast", this.toastBox, text);
    setTimeout(() => t.remove(), TOAST_MS);
  }

  showResult(info: ResultInfo | null): void {
    const key = info ? `${info.kind}:${info.stars}:${info.isHost}:${info.level}` : "";
    if (key === this.resultKey) return;
    this.resultKey = key;
    for (const t of this.resultTimers) clearTimeout(t);
    this.resultTimers = [];
    this.result?.remove();
    this.result = null;
    if (!info) return;

    const card = el("div", `card hud-result ${info.kind}`, this.root);
    const later = (ms: number, fn: () => void): void => { this.resultTimers.push(window.setTimeout(fn, ms)); };
    const crow = (id: string, parent: HTMLElement, at: number): void => {
      const p = el("p", "crow", parent);
      const text = line(id).text;
      later(at, () => {
        if (this.sound) this.sound.blips.speak("crow", text, (n) => { p.textContent = `"${text.slice(0, n)}"`; });
        else p.textContent = `"${text}"`;
      });
    };

    if (info.kind === "caught") {
      const jars = svg("svg", { viewBox: "0 0 120 60", class: "jar-sketch" }, card);
      for (const x of [30, 82]) {
        svg("path", { d: `M${x - 18},55 Q${x - 20},12 ${x},10 Q${x + 20},12 ${x + 18},55 Z`, class: "jar-line" }, jars);
        svg("line", { x1: x - 20, y1: 55, x2: x + 20, y2: 55, class: "jar-line" }, jars);
        svg("line", { x1: x - 8, y1: 20, x2: x - 11, y2: 38, class: "jar-shine" }, jars);
      }
      const stamp = el("div", "stamp", card, "CAUGHT!");
      later(150, () => { stamp.classList.add("down"); this.sound?.sfx.play("stamp", undefined, 1, "ui"); });
      crow("results_caught", card, 700);
    } else {
      const receipt = el("div", "receipt result-receipt", card);
      const mins = Math.floor(info.time / 60), secs = Math.floor(info.time % 60);
      const rows = [
        "THE ROYAL SHOPPING LIST",
        "--------------------------",
        `LEVEL ${info.level}  ${info.levelName.toUpperCase()}`,
        `TIME         ${mins}:${String(secs).padStart(2, "0")}`,
        `ITEM         ${info.item ?? "Got in. Not eaten."}`,
        `HOME         ${info.home.join(", ") || "-"}`,
        ...(info.leftBehind.length ? [`LEFT BEHIND  ${info.leftBehind.join(", ")}`] : []),
        "--------------------------",
      ];
      rows.forEach((text, i) => {
        const row = el("div", "receipt-line", receipt, text);
        row.style.visibility = "hidden";
        later(i * 180, () => { row.style.visibility = "visible"; });
      });
      const stars = el("div", "stars", card);
      const starAt = rows.length * 180 + 200;
      for (let i = 1; i <= 3; i++) {
        const st = starSvg(i <= info.stars);
        st.style.visibility = "hidden";
        stars.appendChild(st);
        later(starAt + i * 350, () => {
          st.style.visibility = "visible";
          st.classList.add("stamped");
          if (i <= info.stars) this.sound?.sfx.play("stamp", undefined, 0.8, "ui");
        });
      }
      // The last level: the Crow's finale line, and the end.
      const finale = info.level === LEVELS.length;
      crow(finale ? "results_finale" : `results_${Math.max(1, Math.min(3, info.stars))}`, card, starAt + 1400);
      if (finale) el("div", "finale-note", card, "The end! The Golden Croissant is home. Thanks for playing.");
    }

    const buttons = el("div", "buttons", card);
    if (info.isHost) {
      const b = (label: string, a: HudAction, cls = "paper-button"): void => {
        const btn = el("button", cls, buttons, label);
        btn.type = "button";
        btn.onclick = () => { this.sound?.sfx.play("pap", undefined, 1, "ui"); this.onAction(a); };
      };
      b("Retry", { type: "retry" });
      if (info.kind === "complete" && info.level < LEVELS.length) b("Next level", { type: "next" }, "paper-button primary");
      if (info.kind === "complete" && info.level >= LEVELS.length) b("Watch the ending", { type: "next" }, "paper-button primary");
      const pick = el("select", "level-select", buttons);
      el("option", "", pick, "Level select...").value = "";
      fillLevelOptions(pick, null);
      pick.onchange = () => { if (pick.value) this.onAction({ type: "select", level: Number(pick.value) }); };
    } else {
      el("p", "waiting", buttons, "Waiting for the host...");
    }
    this.result = card;
  }

  dispose(): void {
    this.root.remove();
  }
}

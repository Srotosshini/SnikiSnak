// text chat, for when voice doesn't work: T to type, Enter sends, Esc closes.
// lines stack up in the bottom-left corner and fade after a few seconds

import { TUNING, type ServerMessages } from "@snikisnak/shared";
import type { HeistRoom } from "../net/Net";
import { CHARACTERS } from "../content/characters";
import { portraitImg } from "../render/Portraits";
import { el } from "./dom";

// where it sits: the lobby, a level (above the team cards) or a cutscene
export type ChatPlace = "lobby" | "game" | "cutscene";

// lines kept around, so scrolling back while typing still shows a bit of history
const KEEP_LINES = 30;

interface Line { div: HTMLDivElement; at: number; }

export interface ChatOptions {
  // dev mode: which character is talking
  who?: () => string | undefined;
  // a line arrived (bubbles over heads, a little sound)
  onLine?: (m: ServerMessages["chat"], mine: boolean) => void;
}

const typing = (e: KeyboardEvent): boolean =>
  e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;

export class Chat {
  private readonly root: HTMLDivElement;
  private readonly log: HTMLDivElement;
  private readonly box: HTMLDivElement;
  private readonly input: HTMLInputElement;
  private readonly hint: HTMLButtonElement;
  private readonly lines: Line[] = [];
  private readonly timer: number;
  private readonly unlisten: () => void;
  private isOpen = false;

  // T opens the chat (not while the menu or settings are up)
  private readonly onKey = (e: KeyboardEvent): void => {
    if (this.isOpen || e.code !== "KeyT" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if (document.querySelector(".menu-screen, .settings-screen")) return;
    // or the T ends up in the box
    e.preventDefault();
    this.open();
  };

  constructor(parent: HTMLElement, private readonly room: HeistRoom, private readonly opts: ChatOptions = {}) {
    this.root = el("div", "chat", parent);
    this.root.dataset.place = "lobby";
    this.log = el("div", "chat-log", this.root);
    this.box = el("div", "chat-box", this.root);
    this.input = el("input", "chat-input", this.box);
    this.input.type = "text";
    this.input.maxLength = TUNING.chat.maxLength;
    this.input.placeholder = "Say something to your team";
    this.input.autocomplete = "off";
    this.input.spellcheck = false;
    this.input.setAttribute("aria-label", "Chat message");
    const send = el("span", "chat-send", this.box);
    send.append(el("span", "keycap", undefined, "Enter"));
    this.hint = el("button", "chat-hint", this.root);
    this.hint.type = "button";
    this.hint.append(el("span", "keycap", undefined, "T"), " Chat");
    this.hint.onclick = () => this.open();

    // while typing, no key reaches the game (no walking, no Tab plan, no Esc menu)
    this.input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); this.send(); }
      else if (e.key === "Escape") { e.preventDefault(); this.close(); }
      else if (e.key === "Tab") e.preventDefault();
    });
    this.input.addEventListener("keyup", (e) => e.stopPropagation());
    this.input.addEventListener("blur", () => this.close());

    window.addEventListener("keydown", this.onKey);
    this.unlisten = room.onMessage("chat", (m: ServerMessages["chat"]) => this.add(m));
    this.timer = window.setInterval(() => this.fade(), 250);
  }

  setPlace(place: ChatPlace): void {
    if (this.root.dataset.place !== place) this.root.dataset.place = place;
  }

  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    // let go of every held key first (W, Shift, push-to-talk...), the game won't see the key-ups
    window.dispatchEvent(new Event("blur"));
    this.root.classList.add("open");
    this.input.focus();
    this.fade();
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.root.classList.remove("open");
    this.input.blur();
    this.fade();
  }

  private send(): void {
    const text = this.input.value.trim();
    if (text) {
      const who = this.opts.who?.();
      this.room.send("chat", who ? { text, who } : { text });
      this.input.value = "";
    }
    this.close();
  }

  private add(m: ServerMessages["chat"]): void {
    const mine = m.from === this.room.sessionId || m.from.startsWith("solo-");
    const div = el("div", `chat-line${mine ? " mine" : ""}`, this.log);
    if (m.role) {
      const face = el("span", "chat-face", div);
      face.dataset.role = m.role;
      face.appendChild(portraitImg(m.role, "face", CHARACTERS[m.role].name));
    }
    const words = el("span", "chat-words", div);
    el("span", "chat-name", words, m.name);
    // textContent, so nobody can sneak HTML in
    el("span", "chat-text", words, m.text);
    this.lines.push({ div, at: performance.now() });
    while (this.lines.length > KEEP_LINES) this.lines.shift()?.div.remove();
    this.fade();
    this.opts.onLine?.(m, mine);
  }

  // closed: only the newest few lines, and they fade out. open: the last lines that fit
  private fade(): void {
    const now = performance.now();
    const show = TUNING.chat.show * 1000;
    const n = this.lines.length;
    this.lines.forEach((l, i) => {
      const age = now - l.at;
      const recent = n - i <= TUNING.chat.keep && age < show;
      l.div.classList.toggle("gone", !this.isOpen && !recent);
      l.div.classList.toggle("fading", !this.isOpen && recent && age > show - 1000);
    });
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKey);
    window.clearInterval(this.timer);
    this.unlisten();
    this.root.remove();
  }
}

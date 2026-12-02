// The bell pointer (PLAN.md Section 12, Accessibility): when Sir Crumbs is
// close but you can't see him (off-screen, or behind furniture), a little bell
// sits at the edge of the screen and points toward him. GameScene decides when;
// this only draws it.

import { el } from "./dom";

const MARGIN = 46; // px from the screen edge

const BELL_SVG = `
<svg viewBox="-14 -14 76 76" aria-hidden="true">
  <path class="bp-arrow" d="M47 15 L60 24 L47 33 Z"/>
  <circle class="bp-face" cx="24" cy="24" r="22"/>
  <g class="bp-ring">
    <path class="bp-bell" d="M15 31 C15 23 16.5 16 24 15 C31.5 16 33 23 33 31 L35 34 L13 34 Z"/>
    <circle class="bp-bell" cx="24" cy="13" r="2.4"/>
    <circle class="bp-clapper" cx="24" cy="36.5" r="2.6"/>
  </g>
</svg>`;

export class BellPointer {
  private readonly root: HTMLDivElement;
  private shown = false;

  constructor(parent: HTMLElement) {
    this.root = el("div", "bell-pointer", parent);
    this.root.innerHTML = BELL_SVG;
    this.root.setAttribute("role", "img");
    this.root.setAttribute("aria-label", "The cat is close by, this way");
  }

  /**
   * Point toward a spot given in normalised screen coordinates (-1..1, y up,
   * like three.js projection). The bell is pushed out to the screen edge.
   */
  show(nx: number, ny: number): void {
    const w = window.innerWidth, h = window.innerHeight;
    let dx = nx * w / 2, dy = -ny * h / 2;
    if (Math.hypot(dx, dy) < 1) { dx = 0; dy = 1; }
    const k = Math.min((w / 2 - MARGIN) / Math.max(1e-3, Math.abs(dx)), (h / 2 - MARGIN) / Math.max(1e-3, Math.abs(dy)));
    const x = w / 2 + dx * k, y = h / 2 + dy * k;
    const angle = Math.atan2(dy, dx);
    this.root.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    this.root.style.setProperty("--bp-turn", `${angle}rad`);
    if (!this.shown) { this.shown = true; this.root.classList.add("on"); }
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.root.classList.remove("on");
  }

  dispose(): void {
    this.root.remove();
  }
}

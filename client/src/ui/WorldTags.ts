// Little labels over the things you can use (PLAN.md Section 13, "In the world"):
// a vent, a latch, a locked door, the bell, the list item, food and the exit,
// each with the faces of whoever can use it. Tags for your own role are bigger and
// show the key to press; the others are smaller, so everyone can see whose job
// is where. The exit and teammates who are off screen get an arrow at the edge.

import * as THREE from "three";
import type { Role } from "@snikisnak/shared";
import { CHARACTERS } from "../content/characters";
import { portraitImg } from "../render/Portraits";
import { el } from "./dom";

export interface WorldTag {
  id: string;
  /** Where it is in the world (y is the height above the floor). */
  x: number; y: number; z: number;
  /** Who can use it. */
  roles: Role[] | "all";
  label: string;
  /** The key, shown on tags for your own role ("E", "Hold E"). */
  key?: string;
  visible: boolean;
  /** Off screen it waits at the screen edge with an arrow (the exit, teammates). */
  edge?: boolean;
  /** Only shown while off screen (teammates: on screen you can see them). */
  offOnly?: boolean;
  /** Extra style, e.g. "ping ping-2". */
  className?: string;
}

const ALL: Role[] = ["kiwi", "mochi", "pip"];

export class WorldTags {
  private readonly root: HTMLDivElement;
  private readonly divs = new Map<string, HTMLDivElement>();
  private readonly v = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private role: Role | "" = "";
  private shown = true;

  constructor(parent: HTMLElement) {
    this.root = el("div", "world-tags");
    // First in the UI root, so every panel (the plan, the HUD, bubbles) draws on top of the tags.
    parent.prepend(this.root);
  }

  setShown(on: boolean): void {
    this.shown = on;
    this.root.hidden = !on;
  }

  /**
   * Place every tag. `from` is where you are: ordinary tags only show within
   * `range` of it (Infinity in the overview, where everything is in view).
   */
  update(
    tags: readonly WorldTag[], camera: THREE.Camera, role: Role | "", from: { x: number; z: number }, range: number,
    avoid: readonly DOMRect[] = [],
  ): void {
    if (!this.shown) return;
    if (role !== this.role) {
      // Your role changed (dev mode): rebuild, since which tags are "yours" changed.
      this.role = role;
      for (const d of this.divs.values()) d.remove();
      this.divs.clear();
    }
    const seen = new Set<string>();
    const w = window.innerWidth, h = window.innerHeight;
    camera.updateMatrixWorld();
    for (const t of tags) {
      seen.add(t.id);
      let div = this.divs.get(t.id);
      if (!div) { div = this.build(t); this.divs.set(t.id, div); }
      const dist = Math.hypot(t.x - from.x, t.z - from.z);
      if (!t.visible || (!t.edge && dist > range)) { div.hidden = true; continue; }
      // In camera space: in front is -Z. Behind the camera, the projection flips, so use the
      // sideways direction instead (a friend behind you to the left gets an arrow on the left).
      this.c.set(t.x, t.y, t.z).applyMatrix4(camera.matrixWorldInverse);
      const behind = this.c.z > -0.05;
      this.v.set(t.x, t.y, t.z).project(camera);
      let nx = this.v.x, ny = this.v.y;
      if (behind) {
        const len = Math.hypot(this.c.x, this.c.y) || 1;
        nx = this.c.x / len;
        ny = Math.min(0.2, this.c.y / len);
        if (Math.abs(nx) < 0.3) nx = nx < 0 ? -0.3 : 0.3;
      }
      const off = behind || Math.abs(nx) > 0.94 || ny > 0.9 || ny < -0.9;
      if ((off && !t.edge) || (!off && t.offOnly)) { div.hidden = true; continue; }
      div.hidden = false;
      div.classList.toggle("docked", off);
      if (off) {
        // Waits at the edge, clear of the HUD corners, pointing the way.
        const angle = Math.atan2(-ny, nx);
        const m = Math.max(Math.abs(nx) / 0.88, Math.abs(ny) / 0.62, 1e-6);
        nx = Math.min(0.88, Math.max(-0.88, nx / m));
        ny = Math.min(0.62, Math.max(-0.42, ny / m));
        div.style.setProperty("--angle", `${angle}rad`);
      }
      let x = (nx * 0.5 + 0.5) * w;
      const y = (-ny * 0.5 + 0.5) * h;
      // Don't park on top of a panel (the plan): step round it, toward the middle of the screen.
      if (off) {
        for (const r of avoid) {
          if (y < r.top - 16 || y > r.bottom + 16 || x < r.left - 40 || x > r.right + 40) continue;
          x = r.left + r.width / 2 > w / 2 ? r.left - 46 : r.right + 46;
        }
      }
      div.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${off ? "-50%" : "-100%"})`;
      // Fade the far ones a little so the near ones read first.
      div.style.opacity = off || range === Infinity ? "1" : String(Math.min(1, Math.max(0.45, 1.4 - dist / range)));
    }
    for (const [id, div] of this.divs) {
      if (!seen.has(id)) { div.remove(); this.divs.delete(id); }
    }
  }

  private build(t: WorldTag): HTMLDivElement {
    const roles = t.roles === "all" ? ALL : t.roles;
    const mine = t.roles === "all" || (this.role !== "" && roles.includes(this.role));
    const div = el("div", `world-tag${mine ? " mine" : ""}${t.offOnly ? " friend" : ""}${t.className ? ` ${t.className}` : ""}`, this.root);
    const facesBox = el("span", "wt-faces", div);
    if (t.roles !== "all") {
      for (const r of roles) {
        const f = el("span", "wt-face", facesBox);
        f.dataset.role = r;
        f.appendChild(portraitImg(r, "face", CHARACTERS[r].name));
      }
    }
    if (t.label) el("span", "wt-label", div, t.label);
    if (mine && t.key) el("span", "keycap wt-key", div, t.key);
    el("span", "wt-arrow", div);
    return div;
  }

  dispose(): void {
    this.root.remove();
  }
}

// labels over things you can use, with the faces of who can use them

import * as THREE from "three";
import type { Role } from "@snikisnak/shared";
import { CHARACTERS } from "../content/characters";
import { portraitImg } from "../render/Portraits";
import { el } from "./dom";

export interface WorldTag {
  id: string;
  // where it is in the world (y is the height above the floor)
  x: number; y: number; z: number;
  // who can use it
  roles: Role[] | "all";
  label: string;
  // the key, shown on tags for your own role ("E", "Hold E")
  key?: string;
  visible: boolean;
  // off screen it waits at the screen edge with an arrow (the exit, teammates)
  edge?: boolean;
  // only shown while off screen (teammates: on screen you can see them)
  offOnly?: boolean;
  // extra style, e.g. "ping ping-2"
  className?: string;
  // the "your job" marker: never faded, never hidden under a panel
  keepClear?: boolean;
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
    // first in the UI root, so every panel draws on top of the tags
    parent.prepend(this.root);
  }

  setShown(on: boolean): void {
    this.shown = on;
    this.root.hidden = !on;
  }

  // place every tag
  update(
    tags: readonly WorldTag[], camera: THREE.Camera, role: Role | "", from: { x: number; z: number }, range: number,
    avoid: readonly DOMRect[] = [],
  ): void {
    if (!this.shown) return;
    if (role !== this.role) {
      // your role changed (dev mode): rebuild, since which tags are "yours" changed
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
      // in camera space: in front is -Z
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
      let off = behind || Math.abs(nx) > 0.94 || ny > 0.9 || ny < -0.9;
      if ((off && !t.edge) || (!off && t.offOnly)) { div.hidden = true; continue; }
      div.hidden = false;
      if (off) {
        // waits at the edge, clear of the HUD corners, pointing the way
        div.style.setProperty("--angle", `${Math.atan2(-ny, nx)}rad`);
        const m = Math.max(Math.abs(nx) / 0.88, Math.abs(ny) / 0.62, 1e-6);
        nx = Math.min(0.88, Math.max(-0.88, nx / m));
        ny = Math.min(0.62, Math.max(-0.42, ny / m));
      }
      let x = (nx * 0.5 + 0.5) * w;
      let y = (-ny * 0.5 + 0.5) * h;
      // don't park on top of a panel (the plan)
      if (off) {
        for (const r of avoid) {
          if (y < r.top - 16 || y > r.bottom + 16 || x < r.left - 40 || x > r.right + 40) continue;
          x = r.left + r.width / 2 > w / 2 ? r.left - 46 : r.right + 46;
        }
      } else if (t.keepClear) {
        // on screen but under a panel: wait just below it, pointing up at the spot
        for (const r of avoid) {
          if (x < r.left - 30 || x > r.right + 30 || y < r.top || y > r.bottom + 46) continue;
          const tx = x, ty = y;
          x = Math.min(r.right - 40, Math.max(r.left + 40, x));
          y = r.bottom + 44;
          off = true;
          div.style.setProperty("--angle", `${Math.atan2(ty - y, tx - x)}rad`);
        }
      }
      div.classList.toggle("docked", off);
      div.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${off ? "-50%" : "-100%"})`;
      // fade the far ones a little so the near ones read first
      div.style.opacity = off || t.keepClear || range === Infinity ? "1" : String(Math.min(1, Math.max(0.45, 1.4 - dist / range)));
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

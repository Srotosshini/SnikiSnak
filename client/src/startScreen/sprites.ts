// Little hand-drawn sprites for the start screen (Start Screen Brief, Sections
// 4 and 5): sleepy "z"s that float up from Sir Crumbs' nose. Drawn once on a
// canvas with soft round strokes in cream and pink, then reused from a pool.

import * as THREE from "three";
import { COLORS, IDLE } from "./startScreenConfig";

const hex = (c: number): string => `#${c.toString(16).padStart(6, "0")}`;

/** A canvas texture of a soft, outlined letter or shape. */
function drawn(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 128): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (g) { g.lineJoin = "round"; g.lineCap = "round"; draw(g, size); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A soft round "z": a brown outline stroke under a cream stroke. */
function zTexture(): THREE.CanvasTexture {
  return drawn((g, s) => {
    const path = (): void => {
      g.beginPath();
      g.moveTo(s * 0.28, s * 0.3);
      g.quadraticCurveTo(s * 0.5, s * 0.26, s * 0.72, s * 0.3);
      g.lineTo(s * 0.3, s * 0.72);
      g.quadraticCurveTo(s * 0.5, s * 0.76, s * 0.74, s * 0.7);
    };
    path(); g.strokeStyle = hex(COLORS.outline); g.lineWidth = s * 0.16; g.stroke();
    path(); g.strokeStyle = hex(COLORS.sign.paper); g.lineWidth = s * 0.09; g.stroke();
  });
}

interface Floater { sprite: THREE.Sprite; age: number; from: THREE.Vector3; drift: number; size: number }

/** Floating "z"s: spawn one at a point; they rise, drift, grow a little and fade. */
export class Zees {
  readonly root = new THREE.Group();
  private readonly mat: THREE.SpriteMaterial;
  private readonly live: Floater[] = [];
  private readonly spare: THREE.Sprite[] = [];

  constructor() {
    this.mat = new THREE.SpriteMaterial({ map: zTexture(), transparent: true, depthWrite: false });
  }

  spawn(at: THREE.Vector3): void {
    const sprite = this.spare.pop() ?? new THREE.Sprite(this.mat.clone());
    sprite.visible = true;
    this.root.add(sprite);
    const [a, b] = IDLE.zees.size;
    this.live.push({ sprite, age: 0, from: at.clone(), drift: (Math.random() - 0.3) * IDLE.zees.drift, size: a + Math.random() * (b - a) });
  }

  update(dt: number): void {
    const Z = IDLE.zees;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const f = this.live[i];
      f.age += dt;
      const k = f.age / Z.life;
      if (k >= 1) { f.sprite.visible = false; this.spare.push(f.sprite); this.live.splice(i, 1); continue; }
      const ease = 1 - (1 - k) * (1 - k);
      f.sprite.position.set(f.from.x + Math.sin(k * Math.PI * 1.5) * 0.12 + f.drift * ease, f.from.y + Z.rise * ease, f.from.z);
      f.sprite.scale.setScalar(f.size * (0.6 + 0.5 * ease));
      f.sprite.material.rotation = Math.sin(k * Math.PI * 2) * 0.25;
      f.sprite.material.opacity = Math.min(1, k * 5) * (1 - k * k);
    }
  }
}

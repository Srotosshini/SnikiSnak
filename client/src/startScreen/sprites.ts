// Little hand-drawn sprites for the start screen (Start Screen Brief, Sections
// 4 and 5): sleepy "z"s that float up from Sir Crumbs' nose, hearts when he's
// petted, and the tiny paper hints under a hovered sign. All drawn on a canvas
// with soft round strokes in cream, pink and brown.

import * as THREE from "three";
import { COLORS } from "./startScreenConfig";

const hex = (c: number): string => `#${c.toString(16).padStart(6, "0")}`;
const FONT = "'Shantell Sans', sans-serif";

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
export function zTexture(): THREE.CanvasTexture {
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

/** A chubby pink heart with a brown outline and a cream shine. */
export function heartTexture(): THREE.CanvasTexture {
  return drawn((g, s) => {
    const path = (): void => {
      g.beginPath();
      g.moveTo(s * 0.5, s * 0.8);
      g.bezierCurveTo(s * 0.12, s * 0.56, s * 0.12, s * 0.24, s * 0.33, s * 0.22);
      g.bezierCurveTo(s * 0.43, s * 0.21, s * 0.49, s * 0.28, s * 0.5, s * 0.34);
      g.bezierCurveTo(s * 0.51, s * 0.28, s * 0.57, s * 0.21, s * 0.67, s * 0.22);
      g.bezierCurveTo(s * 0.88, s * 0.24, s * 0.88, s * 0.56, s * 0.5, s * 0.8);
      g.closePath();
    };
    path(); g.strokeStyle = hex(COLORS.outline); g.lineWidth = s * 0.1; g.stroke();
    g.fillStyle = hex(COLORS.blush); g.fill();
    g.beginPath(); g.moveTo(s * 0.28, s * 0.38); g.quadraticCurveTo(s * 0.3, s * 0.3, s * 0.37, s * 0.29);
    g.strokeStyle = hex(COLORS.sign.paper); g.lineWidth = s * 0.05; g.stroke();
  });
}

export interface FloaterConfig {
  life: number;
  rise: number;
  drift: number;
  /** 0.5 drifts either way evenly; lower leans right. */
  driftBias: number;
  size: readonly [number, number];
}

interface Floater { sprite: THREE.Sprite; age: number; from: THREE.Vector3; drift: number; size: number }

/** Floating sprites ("z"s, hearts): spawn one at a point; it rises, drifts, sways, grows a little and fades. */
export class Floaters {
  readonly root = new THREE.Group();
  private readonly mat: THREE.SpriteMaterial;
  readonly live: Floater[] = [];
  private readonly spare: THREE.Sprite[] = [];

  constructor(map: THREE.Texture, private readonly cfg: FloaterConfig) {
    this.mat = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false });
  }

  spawn(at: THREE.Vector3): void {
    const sprite = this.spare.pop() ?? new THREE.Sprite(this.mat.clone());
    sprite.visible = true;
    this.root.add(sprite);
    const [a, b] = this.cfg.size;
    this.live.push({ sprite, age: 0, from: at.clone(), drift: (Math.random() - this.cfg.driftBias) * this.cfg.drift, size: a + Math.random() * (b - a) });
  }

  update(dt: number): void {
    const Z = this.cfg;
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

/** A soft round white glint (for Sir Crumbs' eye popping open); additive, so the bloom catches it. */
export function glintSprite(size: number): THREE.Sprite {
  const tex = drawn((g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(255,255,255,0.6)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    // A tiny four-point twinkle across the middle.
    g.strokeStyle = "rgba(255,255,255,0.9)";
    g.lineWidth = s * 0.03;
    g.beginPath(); g.moveTo(s * 0.12, s / 2); g.lineTo(s * 0.88, s / 2); g.moveTo(s / 2, s * 0.12); g.lineTo(s / 2, s * 0.88); g.stroke();
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  sprite.scale.setScalar(size);
  sprite.visible = false;
  return sprite;
}

/**
 * A hand-drawn paper label: handwriting on cream paper with a soft, slightly
 * wobbly brown outline, always drawn on top. With `tail` it's a speech bubble
 * whose tail points down-left. `height` is its height in world units; it starts
 * invisible (opacity 0).
 */
export function paperSprite(text: string, height: number, opts: { tail?: boolean; lower?: boolean; size?: number } = {}): THREE.Sprite {
  const W = 512, H = opts.tail ? 150 : 112;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const font = `${opts.tail ? 700 : 600} ${opts.size ?? 46}px ${FONT}`;
  const words = opts.lower ? text.toLowerCase() : text;
  const draw = (): void => {
    const g = canvas.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, W, H);
    g.font = font;
    const tw = Math.min(W - 40, g.measureText(words).width + 48);
    const x0 = (W - tw) / 2, y0 = 14, h = 84, r = 22;
    // A rounded box (with the bubble's tail) traced point by point with a little wobble, so it looks hand-drawn.
    const pts: Array<[number, number]> = [];
    const corner = (cx: number, cy: number, a0: number): void => {
      for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    };
    corner(x0 + tw - r, y0 + r, -Math.PI / 2);
    corner(x0 + tw - r, y0 + h - r, 0);
    if (opts.tail) pts.push([x0 + tw * 0.42, y0 + h], [x0 + tw * 0.2, H - 6], [x0 + tw * 0.26, y0 + h]);
    corner(x0 + r, y0 + h - r, Math.PI / 2);
    corner(x0 + r, y0 + r, Math.PI);
    g.beginPath();
    pts.forEach(([px, py], i) => {
      const wx = px + Math.sin(i * 2.3) * 1.6, wy = py + Math.cos(i * 1.7) * 1.6;
      if (i === 0) g.moveTo(wx, wy); else g.lineTo(wx, wy);
    });
    g.closePath();
    g.fillStyle = hex(COLORS.sign.paper);
    g.fill();
    g.lineJoin = "round";
    g.strokeStyle = hex(COLORS.outline);
    g.lineWidth = 5;
    g.stroke();
    g.fillStyle = hex(COLORS.sign.ink);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(words, W / 2, y0 + h / 2 + 2);
    tex.needsUpdate = true;
  };
  draw();
  void document.fonts.load(font).then(draw, () => undefined);
  // Slightly below white so the bloom pass doesn't make the paper glow.
  const mat = new THREE.SpriteMaterial({ map: tex, color: 0xe2e2e2, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(height * (W / H), height, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/** The tiny lowercase hint under a hovered smuggler. */
export const hintSprite = (text: string, height: number): THREE.Sprite => paperSprite(text, height, { lower: true });

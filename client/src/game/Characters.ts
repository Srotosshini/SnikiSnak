// the three smugglers, moved in code (no rigs). their shapes are in models/

import * as THREE from "three";
import { type Role, TUNING } from "@snikisnak/shared";
import { PALETTE } from "../render/palette";
import { blobShadowTexture } from "../render/textures";
import { buildKiwi } from "./models/kiwi";
import { buildMochi } from "./models/mochi";
import { type SmugglerModel, buildPip } from "./models/pip";
import { forLevels } from "./models/soft";

interface Model {
  // everything that bounces and squashes
  body: THREE.Group;
  // eye meshes to scale for blinking
  eyes: THREE.Object3D[];
  // optional tail that swishes
  tail?: THREE.Object3D;
  // Mochi's cheeks, which puff up with each food in her pouch
  cheeks?: THREE.Object3D[];
}

// how much bigger than on the start screen, and how bright (Pip's a bit darker, or his brows glow at dawn)
const LOOK: Record<Role, { build: (sign: boolean, outline: number) => SmugglerModel & { cheeks?: THREE.Object3D[] }; scale: number; light: number }> = {
  kiwi: { build: buildKiwi, scale: 1.2, light: 0.9 },
  mochi: { build: buildMochi, scale: 0.95, light: 0.9 },
  pip: { build: buildPip, scale: 1.28, light: 0.8 },
};

function buildModel(role: Role): Model {
  const look = LOOK[role];
  const m = look.build(false, 0.015 / look.scale);
  m.root.scale.setScalar(look.scale);
  forLevels(m.root, look.light);
  const body = new THREE.Group();
  body.add(m.root);
  const eyes = ["eyeL", "eyeR"].map((n) => m.head.getObjectByName(n)).filter((o) => o !== undefined);
  return { body, eyes, tail: m.body.getObjectByName("tail"), cheeks: m.cheeks };
}

// how see-through you get when he can't see you
const GHOST_OPACITY = 0.38;

const SHADOW_SIZE: Record<Role, number> = { kiwi: 0.55, mochi: 0.72, pip: 0.55 };
export const ROLE_COLOR: Record<Role, number> = { kiwi: PALETTE.leaf, mochi: PALETTE.mochi, pip: PALETTE.pip };

// how much bigger the smugglers are drawn than their real sizes
export const CHARACTER_SCALE = 1.1;

export interface AnimInput {
  moving: boolean;
  sneaking: boolean;
  // tiles per second, for the walk cycle speed
  speed: number;
}

// walk-cycle frequency per tile/s of speed
const STRIDE = Math.PI / (TUNING.noise.stepEvery * TUNING.player.walk);
const SQUASH_TIME = 0.06;
// how far they rock from side to side, in degrees. Mochi waddles
const WADDLE: Record<Role, number> = { kiwi: 6, mochi: 11, pip: 6 };
// where the "you" arrow floats
const ARROW_HEIGHT: Record<Role, number> = { kiwi: 0.85, mochi: 0.85, pip: 1.3 };
// how fast a character turns to face where it moves (1/seconds)
const TURN_RATE = 18;

export class Character {
  readonly root = new THREE.Group();
  private readonly model: Model;
  private t = Math.random() * 10;
  private phase = 0;
  private squash = 0;
  private nextBlink = 2 + Math.random() * 3;
  private blink = 0;
  private lowered = 0;
  private lastSin = 0;
  // true for the one frame a foot lands (the scene puffs dust there)
  stepped = false;
  // squash-and-stretch kick for a landing or a happy hop (0–1)
  private pop = 0;
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly arrow: THREE.Mesh;
  private local = false;
  private marker = true;
  private tinted: Map<THREE.MeshLambertMaterial, THREE.Color> | null = null;
  private targetFacing = 0;
  private foodAmount = 0;
  private foodHex = 0;
  private cheekScale = 1;
  private ghost = 0;
  private readonly mats: Array<{ m: THREE.Material; opacity: number; transparent: boolean }> = [];
  private circle: THREE.Group | null = null;
  private circleSize = 0;

  constructor(readonly role: Role) {
    this.model = buildModel(role);
    // everyone gets their own copy of the materials, so one can fade without the others
    const own = new Map<THREE.Material, THREE.Material>();
    this.model.body.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const from = o.material as THREE.Material;
      let m = own.get(from);
      if (!m) {
        own.set(from, m = from.clone());
        this.mats.push({ m, opacity: m.opacity, transparent: m.transparent });
      }
      o.material = m;
    });
    // drawn a bit bigger than their collision circle, so they read on a laptop screen
    const holder = new THREE.Group();
    holder.scale.setScalar(CHARACTER_SCALE);
    holder.add(this.model.body);
    this.root.add(holder);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(SHADOW_SIZE[role] * CHARACTER_SCALE, SHADOW_SIZE[role] * CHARACTER_SCALE),
      new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.008;
    shadow.renderOrder = 1;
    this.root.add(shadow);

    // a ring in the character's colour, so everyone is easy to spot and tell apart
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.36, 40),
      new THREE.MeshBasicMaterial({ color: ROLE_COLOR[role], transparent: true, opacity: 0.8, depthWrite: false }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.012;
    this.ring.renderOrder = 2;
    this.root.add(this.ring);

    // your own character also gets a bobbing gold arrow overhead
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 4), new THREE.MeshBasicMaterial({ color: PALETTE.gold }));
    this.arrow.rotation.x = Math.PI;
    this.arrow.position.y = ARROW_HEIGHT[role];
    this.arrow.visible = false;
    this.root.add(this.arrow);
  }

  setLocal(local: boolean): void {
    this.local = local;
    this.arrow.visible = local && this.marker;
    this.ring.material.opacity = local ? 1 : 0.7;
    this.ring.scale.setScalar(local ? 1.15 : 1);
  }

  // tint her skin toward another colour, 0 to 1 (Kiwi goes grey in the opening)
  setTint(color: number, amount: number): void {
    if (!this.tinted) {
      this.tinted = new Map();
      this.root.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || o.userData.skin !== true) return;
        const m = o.material as THREE.MeshLambertMaterial;
        if (!this.tinted!.has(m)) this.tinted!.set(m, m.color.clone());
      });
    }
    const to = new THREE.Color(color), k = Math.min(1, Math.max(0, amount));
    for (const [m, own] of this.tinted) m.color.copy(own).lerp(to, k);
  }

  // Kiwi's food colour
  setFoodColor(hex: number | null, flashing: boolean, dt: number): void {
    if (hex !== null) this.foodHex = hex;
    const want = hex === null || (flashing && Math.sin(this.t * Math.PI * 8) < 0) ? 0 : 1;
    if (want === 0 && this.foodAmount === 0) return;
    this.foodAmount += (want - this.foodAmount) * Math.min(1, dt * 10);
    if (Math.abs(want - this.foodAmount) < 0.01) this.foodAmount = want;
    this.setTint(this.foodHex, this.foodAmount);
  }

  // see-through = he can't see you
  setGhost(on: boolean, dt: number): void {
    const want = on ? 1 : 0;
    if (this.ghost === want) return;
    const was = this.ghost > 0;
    this.ghost += (want - this.ghost) * Math.min(1, dt * 10);
    if (Math.abs(want - this.ghost) < 0.02) this.ghost = want;
    const now = this.ghost > 0;
    for (const { m, opacity, transparent } of this.mats) {
      m.opacity = opacity * (1 - (1 - GHOST_OPACITY) * this.ghost);
      if (was === now) continue;
      m.transparent = transparent || now;
      m.needsUpdate = true;
    }
  }

  // the circle on the floor where Kiwi hides her friends, while she holds Q
  setCircle(on: boolean, radius: number, dt: number): void {
    if (!on && this.circleSize === 0) return;
    if (!this.circle) {
      this.circle = new THREE.Group();
      const part = (geo: THREE.BufferGeometry, opacity: number): void => {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: ROLE_COLOR[this.role], transparent: true, opacity, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.014;
        m.renderOrder = 2;
        this.circle!.add(m);
      };
      part(new THREE.CircleGeometry(radius, 56), 0.2);
      part(new THREE.RingGeometry(radius - 0.06, radius, 72), 0.9);
      this.root.add(this.circle);
    }
    const want = on ? 1 : 0;
    this.circleSize += (want - this.circleSize) * Math.min(1, dt * 12);
    if (Math.abs(want - this.circleSize) < 0.02) this.circleSize = want;
    this.circle.visible = this.circleSize > 0;
    this.circle.scale.setScalar(Math.max(0.001, this.circleSize));
  }

  // Mochi's cheeks puff up a little with each food in her pouch (1 + 0.15 per item)
  setCheeks(count: number, dt: number): void {
    const cheeks = this.model.cheeks;
    if (!cheeks) return;
    this.cheekScale += (1 + 0.15 * count - this.cheekScale) * Math.min(1, dt * 8);
    for (const c of cheeks) c.scale.setScalar(this.cheekScale);
  }

  // the gold "you" arrow: on in the overview, off behind the third-person camera
  setMarker(on: boolean): void {
    this.marker = on;
    this.arrow.visible = this.local && on;
  }

  // hide the ground ring (the rooftop scenes don't need it)
  setRing(visible: boolean): void {
    this.ring.visible = visible;
  }

  setPose(x: number, z: number, facing: number): void {
    this.root.position.set(x, 0, z);
    this.targetFacing = facing;
  }

  update(dt: number, a: AnimInput): void {
    this.t += dt;
    if (this.local) {
      this.arrow.position.y = ARROW_HEIGHT[this.role] + Math.abs(Math.sin(this.t * 3)) * 0.12;
      this.arrow.rotation.y += dt * 2;
    }
    // turn smoothly toward the facing direction, the short way round
    const diff = Math.atan2(Math.sin(this.targetFacing - this.root.rotation.y), Math.cos(this.targetFacing - this.root.rotation.y));
    this.root.rotation.y += diff * Math.min(1, dt * TURN_RATE);
    const body = this.model.body;

    // sneaking: lower the body and lean forward
    this.lowered += ((a.sneaking ? 1 : 0) - this.lowered) * Math.min(1, dt * 10);
    const lean = THREE.MathUtils.degToRad(10) * this.lowered;
    const low = 1 - 0.15 * this.lowered;

    this.stepped = false;
    let bounce = 0, roll = 0, sy = 1, sxz = 1;
    if (a.moving && a.speed > 0.01) {
      this.phase += dt * a.speed * STRIDE;
      const s = Math.sin(this.phase);
      bounce = Math.abs(s) * 0.06 * low;
      roll = THREE.MathUtils.degToRad(WADDLE[this.role]) * s;
      // a footfall lands each time the bounce touches the ground
      if (Math.sign(s) !== Math.sign(this.lastSin)) { this.squash = SQUASH_TIME; this.stepped = true; }
      this.lastSin = s;
    } else {
      this.phase = 0;
      // idle breathing
      sy = 1 + 0.03 * Math.sin(this.t * Math.PI * 2 * 1.2);
    }
    if (this.squash > 0) {
      this.squash -= dt;
      sy *= 0.92; sxz *= 1.04;
    }
    if (this.pop > 0) {
      // a springy wobble: stretch up, squash down, settle
      const w = Math.sin((1 - this.pop) * Math.PI * 3) * this.pop * 0.25;
      sy *= 1 + w; sxz *= 1 - w * 0.5;
      this.pop = Math.max(0, this.pop - dt * 2.2);
    }
    body.position.y = bounce;
    body.rotation.set(lean, 0, roll);
    body.scale.set(sxz, sy * low, sxz);

    // blink every 3–6 s
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) { this.blink = 0.12; this.nextBlink = 3 + Math.random() * 3; }
    const eyeY = this.blink > 0 ? 0.15 : 1;
    if (this.blink > 0) this.blink -= dt;
    for (const e of this.model.eyes) e.scale.y = eyeY;

    if (this.model.tail) this.model.tail.rotation.y = Math.sin(this.t * (a.moving ? 6 : 2)) * 0.35;
  }

  // play a springy squash-and-stretch (picking something up, landing, cheering)
  boing(strength = 1): void { this.pop = Math.min(1, strength); }

  dispose(): void {
    this.root.removeFromParent();
  }
}

// Visual effects (PLAN.md Section 11, "Effects"): noise rings, plus the juice
// particles (dust puffs, loot sparkles, alarm bursts and win confetti).
//
// Every noise the server broadcasts becomes a hand-drawn ink circle that grows
// to the noise radius and fades out in 0.6 s. Footstep rings smaller than 1
// tile aren't drawn (Section 4.2), so sneaking leaves no rings.

import * as THREE from "three";
import type { NoiseKind } from "@snikisnak/shared";
import { PALETTE } from "./palette";

const RING_LIFE = 0.6;
/** Section 4.2: footstep rings with radius under 1 are not drawn. */
const RING_MIN_RADIUS = 1;
const SEGMENTS = 72;

interface Ring {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  age: number;
  radius: number;
  width: number;
  wobble: [number, number, number];
}

type Shape = "puff" | "star" | "paper";

interface Particle {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  shape: Shape;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  age: number;
  life: number;
  gravity: number;
  drag: number;
  grow: [number, number];
}

const GEOS: Record<Shape, THREE.BufferGeometry> = {
  puff: new THREE.IcosahedronGeometry(1, 0),
  star: new THREE.OctahedronGeometry(1, 0),
  paper: new THREE.PlaneGeometry(1.6, 1),
};
/** Never more than this many particles alive, so a busy moment can't tank the frame rate. */
const MAX_PARTICLES = 220;
const CONFETTI = [PALETTE.jam, PALETTE.cheese, PALETTE.blueberry, PALETTE.leaf, PALETTE.gold, PALETTE.paper];
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

export class Effects {
  readonly root = new THREE.Group();
  private readonly rings: Ring[] = [];
  private readonly pool: Ring[] = [];
  private readonly parts: Particle[] = [];
  private readonly spare: Particle[] = [];

  constructor() {
    this.root.name = "effects";
  }

  noiseRing(x: number, z: number, radius: number, kind: NoiseKind): void {
    if (kind === "step" && radius < RING_MIN_RADIUS) return;
    const ring = this.pool.pop() ?? this.makeRing();
    ring.age = 0;
    ring.radius = radius;
    ring.width = kind === "squeak" ? 0.1 : 0.055;
    ring.wobble = [Math.random() * 6.28, Math.random() * 6.28, 0.03 + Math.random() * 0.03];
    ring.mesh.position.set(x, 0.02, z);
    ring.mesh.visible = true;
    this.rings.push(ring);
    this.shape(ring, 0.05);
  }

  /** A soft dust puff at the feet: footsteps, landings, drops. */
  dust(x: number, z: number, amount = 1, color: number = PALETTE.paper): void {
    const n = Math.round(4 * amount);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(0.3, 0.7) * amount;
      this.spawn("puff", color, x, 0.05, z, Math.cos(a) * sp, rand(0.2, 0.5), Math.sin(a) * sp, rand(0.35, 0.55), 0, 3, [0.05 * amount, 0.12 * amount], 0.7);
    }
  }

  /** Gold stars that pop up and fall: picking up loot, rescues, doors opening. */
  sparkle(x: number, y: number, z: number, color: number = PALETTE.gold, count = 10): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(0.6, 1.4);
      this.spawn("star", color, x, y, z, Math.cos(a) * sp, rand(1.5, 2.6), Math.sin(a) * sp, rand(0.6, 0.9), 5, 1.5, [0.11, 0], 1);
    }
  }

  /** A sharp ring of ink flecks round the cat when it spots someone. */
  alarm(x: number, z: number): void {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.spawn("star", PALETTE.jam, x, 0.9, z, Math.cos(a) * 3, rand(0.5, 1.2), Math.sin(a) * 3, 0.45, 2, 5, [0.09, 0.02], 1);
    }
    this.noiseRing(x, z, 2.2, "squeak");
  }

  /** Confetti raining down around a spot: the level is won. */
  confetti(x: number, z: number, count = 90): void {
    for (let i = 0; i < count; i++) {
      const c = CONFETTI[i % CONFETTI.length];
      this.spawn("paper", c, x + rand(-2, 2), rand(1.6, 3), z + rand(-2, 2), rand(-0.4, 0.4), rand(-0.2, 0.6), rand(-0.4, 0.4), rand(2.5, 4), 1.2, 0.6, [0.12, 0.12], 1);
    }
  }

  private spawn(shape: Shape, color: number, x: number, y: number, z: number, vx: number, vy: number, vz: number,
    life: number, gravity: number, drag: number, grow: [number, number], opacity: number): void {
    if (this.parts.length >= MAX_PARTICLES) return;
    let p = this.spare.findIndex((q) => q.shape === shape) >= 0 ? this.spare.splice(this.spare.findIndex((q) => q.shape === shape), 1)[0] : undefined;
    if (!p) {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(GEOS[shape], mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      this.root.add(mesh);
      p = { mesh, shape, vel: new THREE.Vector3(), spin: new THREE.Vector3(), age: 0, life: 1, gravity: 0, drag: 0, grow: [1, 1] };
    }
    p.mesh.material.color.setHex(color);
    p.mesh.material.opacity = opacity;
    p.mesh.material.userData.opacity = opacity;
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    p.mesh.scale.setScalar(grow[0]);
    p.mesh.visible = true;
    p.vel.set(vx, vy, vz);
    p.spin.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
    p.age = 0; p.life = life; p.gravity = gravity; p.drag = drag; p.grow = grow;
    this.parts.push(p);
  }

  update(dt: number): void {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.mesh.visible = false;
        this.parts.splice(i, 1);
        this.spare.push(p);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.vel.multiplyScalar(Math.exp(-p.drag * dt));
      if (p.shape === "paper") { p.vel.x += Math.sin(p.age * 5 + i) * dt * 1.5; }
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.02) { p.mesh.position.y = 0.02; p.vel.set(0, 0, 0); p.spin.multiplyScalar(0.5); }
      p.mesh.rotation.x += p.spin.x * dt; p.mesh.rotation.y += p.spin.y * dt; p.mesh.rotation.z += p.spin.z * dt;
      p.mesh.scale.setScalar(Math.max(0.001, p.grow[0] + (p.grow[1] - p.grow[0]) * k));
      const fade = p.shape === "paper" ? Math.min(1, (1 - k) * 4) : 1 - k * k;
      p.mesh.material.opacity = (p.mesh.material.userData.opacity as number) * fade;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      const k = r.age / RING_LIFE;
      if (k >= 1) {
        r.mesh.visible = false;
        this.rings.splice(i, 1);
        this.pool.push(r);
        continue;
      }
      // Ease out: grows fast, then slows near full size.
      this.shape(r, 1 - (1 - k) * (1 - k));
      r.mesh.material.opacity = 0.85 * (1 - k);
    }
  }

  private makeRing(): Ring {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 2 * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < SEGMENTS; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({
      color: PALETTE.ink, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    this.root.add(mesh);
    return { mesh, age: 0, radius: 1, width: 0.05, wobble: [0, 0, 0] };
  }

  /** Rebuild the ring at a fraction of its full radius, keeping the line width constant. */
  private shape(r: Ring, frac: number): void {
    const pos = r.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const base = Math.max(0.05, r.radius * frac);
    const [p1, p2, amp] = r.wobble;
    for (let i = 0; i <= SEGMENTS; i++) {
      const th = (i / SEGMENTS) * Math.PI * 2;
      const w = 1 + amp * Math.sin(3 * th + p1) + amp * 0.6 * Math.sin(7 * th + p2);
      const outer = base * w, inner = Math.max(0, outer - r.width);
      const c = Math.cos(th), s = Math.sin(th);
      pos.setXYZ(i * 2, c * outer, 0, s * outer);
      pos.setXYZ(i * 2 + 1, c * inner, 0, s * inner);
    }
    pos.needsUpdate = true;
  }
}

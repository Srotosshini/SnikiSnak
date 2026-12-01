// Furniture builders (PLAN.md Section 11: "each name in a level's props maps to
// a builder function"). Each builder fills its tile rectangle exactly, so what
// you see is what blocks you: big furniture (B) is solid all the way down, and
// hide spots (T) always have visible legs and open, shadowed space underneath.
//
// Level 1 is the bakery's back room: flour sacks (with the boots on top), the
// baker's bench, Sir Crumbs's wicker bed, bread crates, a little table and
// milk churns. Level 2 is the family's front hallway: the staircase, a long
// cluttered sideboard, an umbrella to hide under, the sewing basket, a hall
// chair, a bench, the shoe cabinet and a big potted plant.
// Names without a builder get a wooden crate (B) or table (T).

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  breadMaterial, burlapMaterial, contactShadowMaterial, flat, flourMaterial, ginghamMaterial, metalMaterial,
  plainMaterial, rubberMaterial, wickerMaterial, woodMaterial,
} from "../render/materials";
import { seeded } from "../render/textures";

export interface Rect { x: number; y: number; w: number; h: number; }

type Builder = (r: Rect, rand: () => number) => THREE.Group;

/** Hide spots are tables with this much open space under the top. */
export const HIDE_TOP = 0.78;

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A soft dark patch on the floor under a piece of furniture. */
function contact(w: number, d: number, strength = 1): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), contactShadowMaterial());
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.004;
  m.renderOrder = 1;
  m.scale.setScalar(strength);
  return m;
}

/** Low-poly on purpose: few segments, so flat shading shows the facets. */
function ellipsoid(rx: number, ry: number, rz: number, seg = 8): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.7))).scale(rx, ry, rz);
}

/** A slumped burlap sack lying on its side, with a red printed band. */
function sack(len: number, rand: () => number): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new RoundedBoxGeometry(len, 0.38, 0.56, 2, 0.14), burlapMaterial());
  // Slump: squash the top a little and bulge the sides.
  const pos = body.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), x = pos.getX(i);
    const bulge = 1 + 0.12 * Math.cos((x / len) * Math.PI);
    pos.setZ(i, pos.getZ(i) * bulge);
    if (y > 0) pos.setY(i, y * (0.85 + 0.15 * Math.cos((x / len) * Math.PI)));
  }
  body.geometry.computeVertexNormals();
  body.position.y = 0.19;
  const tie = mesh(new THREE.ConeGeometry(0.12, 0.22, 6), burlapMaterial(), len / 2 + 0.06, 0.2, 0);
  tie.rotation.z = -Math.PI / 2;
  const band = mesh(new RoundedBoxGeometry(0.1, 0.36, 0.6, 1, 0.08), plainMaterial(0xc4504a), len * 0.12, 0.18, 0);
  g.add(body, tie, band);
  g.rotation.y = (rand() - 0.5) * 0.25;
  return g;
}

function boot(color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = rubberMaterial(color);
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.42, 8), mat, 0, 0.21, 0));
  const foot = mesh(new RoundedBoxGeometry(0.2, 0.1, 0.32, 1, 0.04), mat, 0, 0.05, 0.08);
  g.add(foot);
  return g;
}

function loaf(len: number): THREE.Mesh {
  const m = mesh(ellipsoid(len / 2, 0.08, 0.1), breadMaterial());
  m.position.y = 0.07;
  return m;
}

function baguette(len: number): THREE.Mesh {
  return mesh(new THREE.CapsuleGeometry(0.045, len, 2, 6), breadMaterial());
}

/** A table or bench top on four legs, with a cross bar at the back only. */
function tableFrame(r: Rect, top: number, wood: THREE.Material, thick = 0.09): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(r.w - 0.04, thick, r.h - 0.04, 1, 0.03), wood, 0, top, 0));
  const legGeo = new THREE.CylinderGeometry(0.05, 0.04, top, 6);
  const lx = r.w / 2 - 0.13, lz = r.h / 2 - 0.13;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(legGeo, wood, sx * lx, top / 2, sz * lz));
  // Back stretcher only, so the open front clearly says "crawl under here".
  g.add(mesh(new THREE.BoxGeometry(r.w - 0.3, 0.05, 0.05), wood, 0, top * 0.35, -lz));
  return g;
}


// --- Small things for tops of furniture (Level 2's hallway) ---

const PALETTE_GOLD = 0xe8b923;

/** A brass dish with a key in it. */
function keyDish(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.05, 8), plainMaterial(PALETTE_GOLD), 0, 0.025, 0));
  const key = mesh(new THREE.BoxGeometry(0.16, 0.015, 0.03), metalMaterial(), 0.02, 0.06, 0);
  key.rotation.y = 0.5;
  g.add(key, mesh(new THREE.TorusGeometry(0.03, 0.01, 4, 8), metalMaterial(), -0.06, 0.06, -0.05));
  return g;
}

/** A vase of flowers. */
function vase(color: number): THREE.Group {
  const g = new THREE.Group();
  const profile = [[0, 0], [0.08, 0], [0.12, 0.12], [0.07, 0.28], [0.09, 0.34], [0, 0.34]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(profile, 7), plainMaterial(color)));
  const petals = [0xf3e7cf, 0xf2c14e, 0xd9534f];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3, lean = 0.12 + (i % 2) * 0.08;
    const stem = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 3), plainMaterial(0x4f8f50), Math.cos(a) * lean * 0.5, 0.5, Math.sin(a) * lean * 0.5);
    stem.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean);
    g.add(stem, mesh(new THREE.IcosahedronGeometry(0.05, 0), plainMaterial(petals[i % 3]), Math.cos(a) * lean, 0.68, Math.sin(a) * lean));
  }
  return g;
}

let photoTex: THREE.CanvasTexture[] = [];
/** A tiny family photo: the bakers outside their shop (or at the seaside), drawn in a few shapes. */
export function photoTexture(i: number): THREE.CanvasTexture {
  if (!photoTex.length) {
    photoTex = [0, 1, 2].map((n) => {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 48;
      const g = c.getContext("2d")!;
      g.fillStyle = ["#9db4ff", "#f2c14e", "#7cc26b"][n];
      g.fillRect(0, 0, 64, 48);
      g.fillStyle = n === 1 ? "#e8893a" : "#f3e7cf";
      g.fillRect(0, 34, 64, 14);
      const people = n === 2 ? 2 : 3;
      for (let p = 0; p < people; p++) {
        const x = 16 + p * (32 / Math.max(1, people - 1)) * (people > 1 ? 1 : 0);
        g.fillStyle = ["#d9534f", "#4a6fd1", "#6b5b95"][p];
        g.fillRect(x - 5, 22 - p * 2, 10, 18 + p * 2);
        g.fillStyle = "#f2d1a0";
        g.beginPath(); g.arc(x, 17 - p * 2, 5, 0, Math.PI * 2); g.fill();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    });
  }
  return photoTex[i % photoTex.length];
}

/** A standing photo frame. */
function photoFrame(i: number): THREE.Group {
  const g = new THREE.Group();
  const frame = mesh(new THREE.BoxGeometry(0.34, 0.27, 0.03), woodMaterial("walnut"), 0, 0.15, 0);
  frame.rotation.x = -0.15;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.21), new THREE.MeshLambertMaterial({ map: photoTexture(i) }));
  pic.position.set(0, 0, 0.017);
  frame.add(pic);
  g.add(frame);
  g.rotation.y = (i % 2 ? -1 : 1) * 0.3;
  return g;
}

/** A small stack of books. */
function books(): THREE.Group {
  const g = new THREE.Group();
  [[0x4a6fd1, 0.09], [0xd9534f, 0.07], [0x7cc26b, 0.08]].forEach(([c, t], i) => {
    const b = mesh(new THREE.BoxGeometry(0.42 - i * 0.04, t, 0.3), plainMaterial(c), 0, 0.045 + i * 0.08, 0);
    b.rotation.y = (i - 1) * 0.15;
    g.add(b);
  });
  return g;
}

/** A wooden bowl of fruit. */
function fruitBowl(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.1, 8), woodMaterial("oak"), 0, 0.05, 0));
  [[0xd9534f, -0.08, 0.02], [0xf2c14e, 0.08, -0.03], [0x7cc26b, 0, 0.09], [0xe8893a, 0.02, -0.1]].forEach(([c, x, z]) => {
    g.add(mesh(new THREE.IcosahedronGeometry(0.075, 0), plainMaterial(c), x, 0.14, z));
  });
  return g;
}

/** A little bread basket: the bakers can't help themselves. */
function breadBasket(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.14, 9, 1, true), wickerMaterial(), 0, 0.07, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 9), wickerMaterial(), 0, 0.01, 0));
  for (const [x, rot] of [[-0.08, 0.3], [0.1, -0.4]] as const) {
    const l = loaf(0.38);
    l.position.set(x, 0.1, 0);
    l.rotation.y = rot;
    g.add(l);
  }
  return g;
}

// ---------------------------------------------------------------------------

const BUILDERS: Record<string, Builder> = {
  /** Level 1 "boot_pile": flour sacks stacked up, a pair of boots on top. */
  boot_pile: (r, rand) => {
    const g = new THREE.Group();
    const s1 = sack(r.w * 0.85, rand); s1.position.set(0, 0, -r.h * 0.22);
    const s2 = sack(r.w * 0.85, rand); s2.position.set(0, 0, r.h * 0.22);
    const s3 = sack(r.w * 0.7, rand); s3.position.set(0.05, 0.34, 0);
    s3.rotation.y += 0.4;
    g.add(s1, s2, s3);
    const b1 = boot(0x3d4a3a); b1.position.set(-0.2, 0.62, -0.05); b1.rotation.y = 0.3;
    const b2 = boot(0x3d4a3a); b2.position.set(0.12, 0.6, 0.1); b2.rotation.set(0, -0.2, 1.3);
    g.add(b1, b2);
    // Spilt flour.
    const dust = new THREE.Mesh(new THREE.CircleGeometry(r.w * 0.4, 12), new THREE.MeshBasicMaterial({ color: 0xf6f0e4, transparent: true, opacity: 0.16, depthWrite: false }));
    dust.rotation.x = -Math.PI / 2;
    dust.position.set(0.35, 0.006, 0.45);
    g.add(contact(r.w * 1.15, r.h * 1.15), dust);
    return g;
  },

  /** Level 1 "shoe_bench" (hide spot): the baker's bench with bread on top. */
  shoe_bench: (r) => {
    const g = tableFrame(r, HIDE_TOP, woodMaterial("oak"), 0.11);
    const board = mesh(new RoundedBoxGeometry(r.w * 0.45, 0.04, r.h * 0.6, 1, 0.015), woodMaterial("pine"), -r.w * 0.15, HIDE_TOP + 0.08, 0);
    g.add(board);
    for (let i = 0; i < 3; i++) {
      const l = loaf(0.45);
      l.position.set(-r.w * 0.28 + i * 0.22, HIDE_TOP + 0.1, (i - 1) * 0.18);
      l.rotation.y = 0.3 + i * 0.4;
      g.add(l);
    }
    const pin = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 7), woodMaterial("pine"), r.w * 0.22, HIDE_TOP + 0.11, 0);
    pin.rotation.z = Math.PI / 2;
    pin.rotation.y = 0.5;
    g.add(pin);
    g.add(contact(r.w * 1.05, r.h * 1.05, 1));
    return g;
  },

  /** Level 1 "basket_side": one wicker side of Sir Crumbs's bed. */
  basket_side: (r) => {
    const g = new THREE.Group();
    const wall = mesh(new RoundedBoxGeometry(r.w - 0.06, 0.5, r.h - 0.06, 2, 0.2), wickerMaterial(), 0, 0.25, 0);
    const rim = mesh(new THREE.TorusGeometry(0.38, 0.07, 5, 12), wickerMaterial(), 0, 0.5, 0);
    rim.rotation.x = Math.PI / 2;
    g.add(wall, rim, contact(r.w * 1.2, r.h * 1.2));
    return g;
  },

  /** Level 1 "laundry_basket": stacked bread crates with baguettes. */
  laundry_basket: (r) => {
    const g = new THREE.Group();
    const crate = (w: number, d: number, h: number, y: number): THREE.Group => {
      const c = new THREE.Group();
      const wood = woodMaterial("pine");
      for (const sx of [-1, 1]) c.add(mesh(new THREE.BoxGeometry(0.05, h, d), wood, sx * (w / 2 - 0.025), y + h / 2, 0));
      for (const sz of [-1, 1]) {
        for (let k = 0; k < 3; k++) c.add(mesh(new THREE.BoxGeometry(w, h * 0.22, 0.04), wood, 0, y + h * (0.15 + k * 0.33), sz * (d / 2 - 0.02)));
      }
      c.add(mesh(new THREE.BoxGeometry(w - 0.06, 0.04, d - 0.06), wood, 0, y + 0.03, 0));
      return c;
    };
    g.add(crate(r.w - 0.1, r.h - 0.1, 0.5, 0));
    g.add(crate(r.w - 0.3, r.h - 0.4, 0.42, 0.5));
    for (let i = 0; i < 5; i++) {
      const b = baguette(0.7);
      b.position.set(-0.3 + i * 0.15, 1.05, (i % 2 ? 0.1 : -0.1));
      b.rotation.set(0.35 * (i % 2 ? 1 : -1), 0, 0.25 - i * 0.12);
      g.add(b);
    }
    g.add(contact(r.w * 1.1, r.h * 1.1));
    return g;
  },

  /** Level 1 "stool" (hide spot): a little table with a basket of buns. */
  stool: (r) => {
    const g = tableFrame(r, HIDE_TOP, woodMaterial("walnut"));
    const runner = mesh(new THREE.BoxGeometry(r.w * 0.9, 0.012, r.h * 0.35), ginghamMaterial(), 0, HIDE_TOP + 0.05, 0);
    g.add(runner);
    const basket = mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.18, 9, 1, true), wickerMaterial(), 0, HIDE_TOP + 0.14, 0);
    g.add(basket);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.add(mesh(ellipsoid(0.1, 0.08, 0.1, 7), breadMaterial(), Math.cos(a) * 0.15, HIDE_TOP + 0.22, Math.sin(a) * 0.15));
    }
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 1 "watering_can": two metal milk churns. */
  watering_can: (r) => {
    const g = new THREE.Group();
    const profile = [
      [0.0, 0], [0.24, 0], [0.26, 0.04], [0.26, 0.5], [0.2, 0.62], [0.12, 0.7], [0.12, 0.8], [0.15, 0.82], [0.15, 0.86], [0, 0.86],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(profile, 10);
    for (const sx of [-1, 1]) {
      const churn = mesh(geo, metalMaterial(), sx * r.w * 0.24, 0, 0);
      const handle = mesh(new THREE.TorusGeometry(0.1, 0.02, 4, 8, Math.PI), metalMaterial(), sx * r.w * 0.24, 0.62, 0);
      g.add(churn, handle);
    }
    g.add(contact(r.w * 1.1, r.h * 1.3));
    return g;
  },

  // -------------------------------------------------------------------------
  // Level 2: the family's front hallway.
  // -------------------------------------------------------------------------

  /** Level 2 "staircase" (the left block): stairs up to the bedrooms, a red runner, a banister and a cupboard underneath. */
  staircase: (r) => {
    const g = new THREE.Group();
    const steps = 12, top = 2.6, rise = top / steps, run = r.w / steps;
    const mass: THREE.BufferGeometry[] = [], treads: THREE.BufferGeometry[] = [], runner: THREE.BufferGeometry[] = [];
    for (let i = 0; i < steps; i++) {
      // The steps climb toward the west (-x), away from the front door.
      const y = rise * (i + 1);
      const x = r.w / 2 - run * (i + 0.5);
      mass.push(new THREE.BoxGeometry(run, y, r.h - 0.04).translate(x, y / 2, 0));
      treads.push(new THREE.BoxGeometry(run + 0.04, 0.05, r.h).translate(x, y, 0));
      runner.push(new THREE.BoxGeometry(run + 0.05, 0.056, r.h * 0.5).translate(x, y + 0.004, 0));
    }
    const merged = (parts: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => mesh(mergeGeometries(parts), mat);
    g.add(merged(mass, plainMaterial(0xefe6d2)), merged(treads, woodMaterial("oak")), merged(runner, plainMaterial(0xb5463f)));
    // Banister along the side facing the room (south), with a newel post at the bottom.
    const rail = woodMaterial("walnut");
    const z = r.h / 2 - 0.08;
    for (let i = 0; i < steps; i += 2) {
      const y = rise * (i + 1);
      g.add(mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), plainMaterial(0xf3e7cf), r.w / 2 - run * (i + 0.5), y + 0.425, z));
    }
    const x0 = r.w / 2 - run * 0.5, x1 = -r.w / 2 + run * 0.5, y0 = rise + 0.88, y1 = top + 0.88;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const hand = mesh(new THREE.BoxGeometry(len, 0.07, 0.1), rail, (x0 + x1) / 2, (y0 + y1) / 2, z);
    hand.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI;
    g.add(hand);
    g.add(mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), rail, r.w / 2 - 0.1, 0.575, z));
    g.add(mesh(new THREE.SphereGeometry(0.1, 7, 5), rail, r.w / 2 - 0.1, 1.2, z));
    // The cupboard under the stairs, on both long sides.
    for (const side of [-1, 1]) {
      const door = mesh(new THREE.BoxGeometry(0.9, 1.5, 0.04), woodMaterial("painted"), -r.w / 2 + 1.4, 0.75, side * (r.h / 2 - 0.01));
      g.add(door, mesh(new THREE.SphereGeometry(0.035, 6, 4), metalMaterial(), -r.w / 2 + 1.75, 0.8, side * (r.h / 2 + 0.02)));
    }
    g.add(contact(r.w * 1.05, r.h * 1.2));
    return g;
  },

  /** Level 2 "sideboard" (the right block): a long double-sided sideboard covered in hallway clutter. */
  sideboard: (r) => {
    const g = new THREE.Group();
    const h = 0.95;
    g.add(mesh(new THREE.BoxGeometry(r.w - 0.2, 0.1, r.h - 0.3), woodMaterial("walnut"), 0, 0.05, 0));
    g.add(mesh(new THREE.BoxGeometry(r.w - 0.1, h - 0.17, r.h - 0.2), woodMaterial("oak"), 0, 0.1 + (h - 0.17) / 2, 0));
    g.add(mesh(new RoundedBoxGeometry(r.w + 0.04, 0.07, r.h + 0.02, 1, 0.02), woodMaterial("walnut"), 0, h - 0.035, 0));
    // Two rows of drawers on each long side, with brass knobs.
    const cream = plainMaterial(0xefe6d2), brass = plainMaterial(PALETTE_GOLD);
    const cols = Math.round(r.w);
    for (const side of [-1, 1]) {
      for (let c = 0; c < cols; c++) {
        const x = -r.w / 2 + 0.5 + c;
        for (const y of [0.33, 0.68]) {
          g.add(mesh(new THREE.BoxGeometry(0.84, 0.3, 0.03), cream, x, y, side * (r.h / 2 - 0.085)));
          g.add(mesh(new THREE.SphereGeometry(0.03, 6, 4), brass, x, y, side * (r.h / 2 - 0.06)));
        }
      }
    }
    // Clutter on top, from the front door end: a key dish, a vase of flowers, photos, books, fruit, a bread basket.
    const at = (x: number, z: number, o: THREE.Object3D): void => { o.position.set(x, h, z); g.add(o); };
    at(r.w / 2 - 0.6, 0.6, keyDish());
    at(r.w / 2 - 1.3, -0.5, vase(0x4a6fd1));
    at(r.w / 2 - 2.3, 0.2, photoFrame(1));
    at(r.w / 2 - 2.8, -0.7, photoFrame(2));
    at(-0.2, 0.5, books());
    at(-1.3, -0.3, fruitBowl());
    at(-2.4, 0.4, breadBasket());
    at(-3.0, -0.6, vase(0xd9534f));
    g.add(contact(r.w * 1.05, r.h * 1.2));
    return g;
  },

  /** Level 2 "umbrella_stand" (hide spot): a big open umbrella propped on the floor to crouch under, and the stand. */
  umbrella_stand: (r) => {
    const g = new THREE.Group();
    // The stand with two closed umbrellas, at the back by the wall.
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.55, 8), plainMaterial(0x4a6fd1), 0.22, 0.275, -r.h / 2 + 0.2));
    for (const [dx, tilt, color] of [[-0.04, 0.18, 0x7cc26b], [0.06, -0.2, 0xf2c14e]] as const) {
      const closed = new THREE.Group();
      closed.add(mesh(new THREE.ConeGeometry(0.06, 0.75, 6), plainMaterial(color), 0, 0.42, 0));
      closed.add(mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 8, Math.PI), woodMaterial("walnut"), 0.05, 0.83, 0));
      closed.position.set(0.22 + dx, 0.15, -r.h / 2 + 0.2);
      closed.rotation.z = tilt;
      g.add(closed);
    }
    // The open umbrella, propped on its side with the opening facing the room.
    const open = new THREE.Group();
    const canopy = mesh(new THREE.ConeGeometry(0.56, 0.32, 8, 1, true), flat(0xd9534f, { side: THREE.DoubleSide }));
    canopy.position.y = 0.16;
    const stripes = mesh(new THREE.ConeGeometry(0.565, 0.322, 8, 1, true, 0, Math.PI / 4), plainMaterial(0xf3e7cf));
    stripes.position.y = 0.161;
    const shaft = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 4), woodMaterial("walnut"), 0, -0.2, 0);
    const handle = mesh(new THREE.TorusGeometry(0.06, 0.015, 4, 8, Math.PI), woodMaterial("walnut"), 0.06, -0.57, 0);
    handle.rotation.z = Math.PI;
    open.add(canopy, stripes, shaft, handle);
    open.position.set(-0.08, 0.36, 0.1);
    open.rotation.set(-1.15, 0.3, 0);
    g.add(open);
    g.add(contact(r.w * 1.2, r.h * 1.2));
    return g;
  },

  /** Level 2 "sewing_basket": a wicker sewing basket, lid flipped open, yarn spilling out. */
  sewing_basket: (r) => {
    const g = new THREE.Group();
    g.add(mesh(new RoundedBoxGeometry(r.w - 0.2, 0.46, r.h - 0.3, 2, 0.12), wickerMaterial(), 0, 0.23, 0.05));
    const lid = mesh(new RoundedBoxGeometry(r.w - 0.2, 0.06, r.h - 0.3, 1, 0.03), wickerMaterial());
    lid.position.set(0, 0.62, -r.h / 2 + 0.12);
    lid.rotation.x = -1.25;
    g.add(lid);
    const yarn = [0xf2c14e, 0xd9534f, 0x4a6fd1, 0x7cc26b];
    yarn.forEach((c, i) => g.add(mesh(ellipsoid(0.15, 0.14, 0.15, 7), plainMaterial(c), -0.55 + i * 0.36, 0.48, 0.05 + (i % 2) * 0.08)));
    // Knitting needles stuck in one ball, a tomato pincushion and two spools on the rim.
    for (const t of [-0.35, 0.35]) {
      const needle = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 4), metalMaterial(), -0.2, 0.7, 0.1);
      needle.rotation.set(0.3, 0, t);
      g.add(needle);
    }
    g.add(mesh(ellipsoid(0.11, 0.08, 0.11, 7), plainMaterial(0xd9534f), 0.72, 0.52, 0.2));
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.05, 5), plainMaterial(0x7cc26b), 0.72, 0.61, 0.2));
    for (const [x, c] of [[0.55, 0xf3e7cf], [0.4, 0x6b5b95]] as const) {
      g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 6), plainMaterial(c), x, 0.51, -0.12));
    }
    g.add(contact(r.w * 1.1, r.h * 1.3));
    return g;
  },

  /** Level 2 "hall_chair" (hide spot): a tall wooden hall chair with a gingham cushion, open underneath. */
  hall_chair: (r) => {
    const g = new THREE.Group();
    const wood = woodMaterial("walnut");
    const s = HIDE_TOP;
    g.add(mesh(new RoundedBoxGeometry(r.w - 0.12, 0.06, r.h - 0.12, 1, 0.02), wood, 0, s, 0));
    g.add(mesh(new RoundedBoxGeometry(r.w - 0.22, 0.07, r.h - 0.22, 1, 0.03), ginghamMaterial(), 0, s + 0.065, 0.02));
    const lx = r.w / 2 - 0.12, lz = r.h / 2 - 0.12;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const tall = sz < 0;
      const hgt = tall ? 1.75 : s;
      g.add(mesh(new THREE.BoxGeometry(0.07, hgt, 0.07), wood, sx * lx, hgt / 2, sz * lz));
    }
    // Back rails between the two tall posts, and side stretchers (front and back stay open to crawl under).
    for (const y of [1.15, 1.42, 1.68]) g.add(mesh(new THREE.BoxGeometry(r.w - 0.24, 0.07, 0.04), wood, 0, y, -lz));
    for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.04, 0.04, r.h - 0.24), wood, sx * lx, 0.25, 0));
    g.add(contact(r.w * 1.1, r.h * 1.1));
    return g;
  },

  /** Level 2 "bench" (hide spot): a padded hallway bench, a scarf left on it. */
  bench: (r) => {
    const g = tableFrame(r, HIDE_TOP, woodMaterial("walnut"), 0.08);
    const cushion = mesh(new RoundedBoxGeometry(r.w - 0.14, 0.12, r.h * 0.62, 2, 0.05), plainMaterial(0xb5463f), 0, HIDE_TOP + 0.1, 0);
    g.add(cushion);
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.025, 5, 4), plainMaterial(0x7a2f2a), -0.55 + i * 0.55, HIDE_TOP + 0.165, 0));
    const scarf = mesh(new THREE.BoxGeometry(0.22, 0.03, r.h * 0.75), ginghamMaterial(), r.w / 2 - 0.35, HIDE_TOP + 0.17, 0.05);
    scarf.rotation.y = 0.4;
    g.add(scarf);
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 2 "shoe_cabinet": a sage shoe cabinet with slatted doors, boots and trainers on top. */
  shoe_cabinet: (r) => {
    const g = new THREE.Group();
    const h = 1.0;
    g.add(mesh(new THREE.BoxGeometry(r.w - 0.12, h - 0.06, r.h - 0.2), woodMaterial("painted"), 0, (h - 0.06) / 2, 0));
    g.add(mesh(new THREE.BoxGeometry(r.w - 0.02, 0.06, r.h - 0.1), woodMaterial("walnut"), 0, h - 0.03, 0));
    // Slatted doors on both long sides.
    const slat = plainMaterial(0x6f9584);
    for (const side of [-1, 1]) {
      for (const dx of [-0.45, 0.45]) {
        for (let i = 0; i < 6; i++) g.add(mesh(new THREE.BoxGeometry(0.8, 0.05, 0.03), slat, dx, 0.18 + i * 0.12, side * (r.h / 2 - 0.09)));
        g.add(mesh(new THREE.SphereGeometry(0.03, 6, 4), metalMaterial(), dx + (dx < 0 ? 0.33 : -0.33), 0.55, side * (r.h / 2 - 0.06)));
      }
    }
    const b1 = boot(0x6b4430); b1.position.set(-0.5, h, -0.25); b1.rotation.y = 0.3;
    const b2 = boot(0x6b4430); b2.position.set(-0.2, h, -0.2); b2.rotation.y = -0.2;
    g.add(b1, b2);
    for (const [x, c] of [[0.35, 0x4a6fd1], [0.62, 0x4a6fd1]] as const) {
      const shoe = mesh(new RoundedBoxGeometry(0.16, 0.1, 0.34, 1, 0.04), plainMaterial(c), x, h + 0.05, 0.25);
      shoe.rotation.y = x * 0.3;
      g.add(shoe);
    }
    g.add(contact(r.w * 1.1, r.h * 1.1));
    return g;
  },

  /** Level 2 "plant_pot": a big terracotta pot with a leafy fiddle-leaf fig. */
  plant_pot: (r, rand) => {
    const g = new THREE.Group();
    const R = Math.min(r.w, r.h) / 2 - 0.12;
    const profile = [[0, 0], [R * 0.72, 0], [R * 0.95, 0.75], [R, 0.78], [R, 0.9], [R * 0.9, 0.9], [R * 0.9, 0.8], [0, 0.8]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(profile, 9), plainMaterial(0xb5653f)));
    g.add(mesh(new THREE.CylinderGeometry(R * 0.88, R * 0.88, 0.02, 9), plainMaterial(0x3b2a20), 0, 0.82, 0));
    const bark = woodMaterial("walnut");
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.4, 5), bark, 0, 1.5, 0));
    const greens = [0x3f7a45, 0x4f8f50, 0x5f9f58];
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, y = 1.25 + (i / 18) * 1.1, rad = 0.18 + 0.32 * (1 - i / 18);
      const leaf = mesh(ellipsoid(0.13, 0.02, 0.24, 6), plainMaterial(greens[i % 3]), Math.cos(a) * rad, y, Math.sin(a) * rad);
      leaf.rotation.set(0.5 + rand() * 0.4, -a, 0.2);
      g.add(leaf);
    }
    g.add(contact(r.w * 1.0, r.h * 1.0));
    return g;
  },
};

/** Big furniture nobody has drawn yet: a sturdy wooden crate. */
const fallbackSolid: Builder = (r, rand) => {
  const g = new THREE.Group();
  const h = 0.8 + rand() * 0.5;
  g.add(mesh(new RoundedBoxGeometry(r.w - 0.06, h, r.h - 0.06, 1, 0.04), woodMaterial(rand() < 0.5 ? "oak" : "walnut"), 0, h / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(r.w - 0.02, 0.06, r.h - 0.02), woodMaterial("walnut"), 0, h - 0.03, 0));
  g.add(contact(r.w * 1.1, r.h * 1.1));
  return g;
};

/** A hide spot nobody has drawn yet: a plain table. */
const fallbackHide: Builder = (r) => {
  const g = tableFrame(r, HIDE_TOP, woodMaterial("oak"));
  g.add(contact(r.w * 1.05, r.h * 1.05));
  return g;
};

/** Build a piece of furniture centred on its tile rectangle. */
export function buildFurniturePiece(name: string | undefined, r: Rect, hide: boolean): THREE.Group {
  const rand = seeded(r.x * 31 + r.y * 17 + 3);
  const builder = (name && BUILDERS[name]) || (hide ? fallbackHide : fallbackSolid);
  const g = builder(r, rand);
  g.position.set(r.x + r.w / 2, 0, r.y + r.h / 2);
  g.name = name ?? (hide ? "hide-spot" : "furniture");
  return g;
}


// The rooftop's scenery in the low-poly "cute realism" style, to match the
// rooms: a weathered plank deck, a brick parapet and chimney with clay pots,
// a TV aerial, potted plants and a crate, string lights on a real wire, and
// the Big House behind with clapboard walls, a shingled gable roof, framed
// glowing windows and two pine trees. Everything is flat-shaded; bricks,
// planks, boards and shingles are vertex-coloured and merged into one mesh each.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { flat, paint } from "../render/materials";
import { seeded } from "../render/textures";
import { PALETTE } from "../render/palette";

const rand = seeded(20261201);
const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];

const DECK = [0x6e4a33, 0x63412d, 0x765038, 0x5a3b29, 0x6a4631];
const BRICK = [0x9c4f3b, 0x8c4635, 0xa85a43, 0x934b38, 0xb0624a];
const MORTAR = 0x6b5a50;
const SIDING = [0xcdbba6, 0xc6b49f, 0xd3c2ad];
const SHINGLE = [0x4a3a46, 0x433440, 0x52404c, 0x3d2f3a];
const PINE = [0x2f5a3c, 0x376643, 0x2a5036];

function box(w: number, h: number, d: number, x: number, y: number, z: number, color?: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  return color === undefined ? g : paint(g, color);
}

function merged(parts: THREE.BufferGeometry[], mat: THREE.Material, shadows = true): THREE.Mesh {
  const m = new THREE.Mesh(mergeGeometries(parts), mat);
  m.castShadow = shadows;
  m.receiveShadow = true;
  return m;
}

const vc = (): THREE.MeshLambertMaterial => flat(0xffffff, { vertexColors: true });

/** The roof deck: rows of weathered planks over a dark base, size w × d, top at y = 0. */
export function deck(w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), flat(0x2e1f17));
  base.position.y = -0.21;
  g.add(base);
  const parts: THREE.BufferGeometry[] = [];
  const pw = 0.34;
  for (let z = -d / 2; z < d / 2 - 1e-6; z += pw) {
    let x = -w / 2 - rand() * 1.5;
    while (x < w / 2) {
      const len = 1.2 + rand() * 2;
      const a = Math.max(x, -w / 2), b = Math.min(x + len, w / 2);
      if (b - a > 0.1) parts.push(box(b - a - 0.02, 0.05, pw - 0.025, (a + b) / 2, -0.025 + (rand() - 0.5) * 0.01, z + pw / 2, pick(DECK)));
      x += len;
    }
  }
  g.add(merged(parts, vc()));
  return g;
}

/** A brick wall from x0 to x1 along X, `rows` bricks high, standing on y = 0 at depth z, with a stone cap. */
export function brickWall(x0: number, x1: number, rows: number, z: number, thick = 0.26): THREE.Group {
  const g = new THREE.Group();
  const bh = 0.1, bw = 0.26;
  const h = rows * bh;
  const core = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, thick - 0.02), flat(MORTAR));
  core.position.set((x0 + x1) / 2, h / 2, z);
  g.add(core);
  const parts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < rows; r++) {
    for (let x = x0 - (r % 2 ? bw / 2 : 0); x < x1; x += bw) {
      const a = Math.max(x, x0), b = Math.min(x + bw, x1);
      if (b - a < 0.04) continue;
      parts.push(box(b - a - 0.02, bh - 0.02, thick, (a + b) / 2, r * bh + bh / 2, z, pick(BRICK)));
    }
  }
  g.add(merged(parts, vc()));
  const cap = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.08, 0.06, thick + 0.1), flat(PALETTE.plaster));
  cap.position.set((x0 + x1) / 2, h + 0.03, z);
  cap.castShadow = true;
  g.add(cap);
  return g;
}

/** A brick chimney (size × height) with a cap, two clay pots and a little TV aerial. */
export function chimney(size: number, height: number): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.BoxGeometry(size - 0.02, height, size - 0.02), flat(MORTAR));
  core.position.y = height / 2;
  g.add(core);
  const parts: THREE.BufferGeometry[] = [];
  const bh = 0.1, per = 3, bw = size / per;
  for (let r = 0; r < Math.floor(height / bh); r++) {
    const y = r * bh + bh / 2;
    for (let i = 0; i < per; i++) {
      const t = -size / 2 + bw * (i + (r % 2 ? 0.25 : 0.75)) - (r % 2 ? 0 : bw * 0.25);
      parts.push(box(bw - 0.02, bh - 0.02, 0.04, t, y, size / 2, pick(BRICK)));
      parts.push(box(bw - 0.02, bh - 0.02, 0.04, t, y, -size / 2, pick(BRICK)));
      parts.push(box(0.04, bh - 0.02, bw - 0.02, size / 2, y, t, pick(BRICK)));
      parts.push(box(0.04, bh - 0.02, bw - 0.02, -size / 2, y, t, pick(BRICK)));
    }
  }
  g.add(merged(parts, vc()));
  const cap = new THREE.Mesh(new THREE.BoxGeometry(size + 0.16, 0.1, size + 0.16), flat(PALETTE.plaster));
  cap.position.y = height + 0.05;
  g.add(cap);
  for (const [px, ph] of [[-0.17, 0.3], [0.18, 0.24]] as const) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, ph, 7), flat(0xb5653f));
    pot.position.set(px, height + 0.1 + ph / 2, 0);
    pot.castShadow = true;
    g.add(pot);
  }
  // A crooked TV aerial strapped to the side.
  const metal = flat(0x9aa0aa);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 5), metal);
  mast.position.set(size / 2 + 0.05, height + 0.4, size / 4);
  mast.rotation.z = -0.08;
  g.add(mast);
  for (let i = 0; i < 4; i++) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7 - i * 0.12, 4), metal);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(size / 2 + 0.05 + 0.06 * (i * 0.1), height + 0.55 + i * 0.16, size / 4);
    g.add(rod);
  }
  return g;
}

/** String lights: a sagging wire between two poles at x0 and x1, with bulbs. Returns the bulbs for twinkling. */
export function stringLights(x0: number, x1: number, top: number, sag: number, z: number, parent: THREE.Object3D): THREE.Mesh[] {
  const wood = flat(PALETTE.darkWood);
  for (const x of [x0, x1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, top + 0.05, 6), wood);
    pole.position.set(x, (top + 0.05) / 2, z);
    pole.castShadow = true;
    parent.add(pole);
  }
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    points.push(new THREE.Vector3(x0 + (x1 - x0) * k, top - Math.sin(k * Math.PI) * sag, z));
  }
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.012, 4), flat(PALETTE.ink));
  parent.add(wire);
  const bulbs: THREE.Mesh[] = [];
  const geo = new THREE.SphereGeometry(0.055, 6, 5);
  const mats = [new THREE.MeshBasicMaterial({ color: PALETTE.cheese }), new THREE.MeshBasicMaterial({ color: PALETTE.lamp })];
  for (let i = 1; i < 18; i++) {
    const k = i / 18;
    const b = new THREE.Mesh(geo, mats[i % 3 === 0 ? 0 : 1]);
    b.position.set(x0 + (x1 - x0) * k, top - Math.sin(k * Math.PI) * sag - 0.07, z);
    parent.add(b);
    bulbs.push(b);
  }
  return bulbs;
}

/** A terracotta pot with a low-poly bush, and a wooden crate. */
export function rooftopProps(): THREE.Group {
  const g = new THREE.Group();
  const pot = (x: number, z: number, s: number): void => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.16 * s, 0.32 * s, 7), flat(0xb5653f));
    p.position.set(x, 0.16 * s, z);
    p.castShadow = true;
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3 * s, 0), flat(pick(PINE)));
    bush.position.set(x, 0.42 * s, z);
    bush.scale.set(1, 0.85, 1);
    bush.castShadow = true;
    g.add(p, bush);
  };
  pot(3.6, 1.9, 1);
  pot(4.1, 1.5, 0.75);
  pot(-4.2, 2.1, 0.9);
  const crate = new THREE.Group();
  const wood = flat(0x9a6b45);
  for (let i = 0; i < 3; i++) crate.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.62), wood).translateY(0.09 + i * 0.19));
  for (const [x, z] of [[-0.29, -0.29], [0.29, -0.29], [-0.29, 0.29], [0.29, 0.29]]) {
    crate.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), flat(0x7a5234)).translateX(x).translateZ(z).translateY(0.3));
  }
  crate.position.set(-3.3, 0, 0.6);
  crate.rotation.y = 0.35;
  crate.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.add(crate);
  return g;
}

/**
 * The Big House: clapboard front of w × h facing +Z at z = 0 (the group is
 * moved into place), a shingled gable roof, glowing framed windows at the
 * given centres, and pine trees either side.
 */
export function bigHouse(w: number, h: number, depth: number, windows: ReadonlyArray<readonly [number, number]>): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), flat(SIDING[0]));
  body.position.set(0, h / 2, -depth / 2);
  g.add(body);
  // Clapboards across the front.
  const boards: THREE.BufferGeometry[] = [];
  const bh = 0.38;
  for (let y = 0; y < h - 1e-6; y += bh) {
    const b = box(w + 0.04, bh + 0.02, 0.05, 0, y + bh / 2, 0.03, pick(SIDING));
    // Each board leans out at the bottom.
    const pos = b.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < y + bh / 2) pos.setZ(i, pos.getZ(i) + 0.04);
    b.computeVertexNormals();
    boards.push(b);
  }
  g.add(merged(boards, vc(), false));
  // Corner trim.
  const trim = flat(0xe9dcc4);
  for (const sx of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), trim);
    t.position.set(sx * (w / 2), h / 2, 0.02);
    g.add(t);
  }
  // Gable roof: two slopes of shingle rows, ridge along X.
  const rise = h * 0.42, half = depth / 2 + 0.5;
  const slope = Math.hypot(half, rise), angle = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    const roof = new THREE.Group();
    const rows: THREE.BufferGeometry[] = [];
    for (let s = 0; s < slope; s += 0.32) rows.push(box(w + 0.8, 0.07, 0.36, 0, 0.035 + (s / 0.32 % 2) * 0.012, s + 0.16, pick(SHINGLE)));
    roof.add(merged(rows, vc()));
    // Rows run along local +Z from the ridge; tilting by `angle` points them down the slope.
    roof.position.set(0, h + rise, -depth / 2);
    roof.rotation.order = "YXZ";
    roof.rotation.set(angle, side > 0 ? 0 : Math.PI, 0);
    g.add(roof);
  }
  // Gable ends (triangles) to close the attic.
  const tri = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]);
  for (const sx of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.ShapeGeometry(tri), flat(SIDING[1], { side: THREE.DoubleSide }));
    end.rotation.y = Math.PI / 2;
    end.position.set(sx * (w / 2), h, -depth / 2);
    g.add(end);
  }
  // Windows: a warm glow, a wooden frame with a cross, and a sill.
  const glow = new THREE.MeshBasicMaterial({ color: PALETTE.lamp });
  const frame = flat(0x4a3324);
  for (const [x, y] of windows) {
    const ww = 1.6, wh = 1.4;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), glow);
    pane.position.set(x, y, 0.11); // in front of the leaning clapboards
    g.add(pane);
    const parts = [
      box(ww + 0.2, 0.12, 0.1, x, y + wh / 2, 0.12), box(ww + 0.2, 0.12, 0.1, x, y - wh / 2, 0.12),
      box(0.12, wh, 0.1, x - ww / 2, y, 0.12), box(0.12, wh, 0.1, x + ww / 2, y, 0.12),
      box(0.07, wh, 0.06, x, y, 0.16), box(ww, 0.07, 0.06, x, y, 0.16),
    ];
    g.add(merged(parts, frame, false));
    const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.4, 0.1, 0.3), trim);
    sill.position.set(x, y - wh / 2 - 0.08, 0.2);
    g.add(sill);
  }
  // Two pines.
  for (const [x, s] of [[-w / 2 - 2.2, 1.2], [w / 2 + 1.8, 1]] as const) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 1.6 * s, 6), flat(0x4a3324));
    trunk.position.y = 0.8 * s;
    tree.add(trunk);
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry((2 - i * 0.5) * s, 2.4 * s, 7), flat(PINE[i % PINE.length]));
      cone.position.y = (2.2 + i * 1.3) * s;
      cone.rotation.y = i * 0.4;
      tree.add(cone);
    }
    tree.position.set(x, 0, -depth * 0.3);
    g.add(tree);
  }
  return g;
}

// Furniture builders (PLAN.md Section 11: "each name in a level's props maps to
// a builder function"). Each builder fills its tile rectangle exactly, so what
// you see is what blocks you: big furniture (B) is solid all the way down, and
// hide spots (T) always have visible legs and open, shadowed space underneath.
//
// Level 1 is the bakery's back room: flour sacks (with the boots on top), the
// baker's bench, Sir Crumbs's wicker bed, bread crates, a little table and
// milk churns. Level 2 is the family's front hallway: the staircase, a long
// cluttered sideboard, an umbrella to hide under, the sewing basket, a hall
// chair, a bench, the shoe cabinet and a big potted plant. Level 3 is the
// bakery shop: the bread rack, the pastel display counter full of cakes, flour
// sacks, a tower of cake boxes, a café table, a dessert trolley, the window
// table and a chalk A-frame sign. Level 4 is the bakers' study: a hat stand
// ringed by hat boxes, a coat rack to hide among the coats, boxes of old
// recipes, the writing desk with its typewriter, a leather desk chair and
// footstool, and a plum wingback armchair. Level 5 is the family's living room:
// the long teal couch, the old TV on its cabinet with the toy chest in front, a
// side table with the telephone, a magazine rack, and two coffee tables (a
// half-done jigsaw on one, snakes and ladders on the other). Level 6 is the
// laundry room: rows of dryers and washers, a utility sink, a detergent shelf,
// laundry-basket tables to hide under and a wicker hamper.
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


// --- Bakery goodies (Level 3's shop) ---

const STRAWBERRY = 0xf2a0a8, CHOCOLATE = 0x6b4430, LEMON = 0xf6dc7a, CREAM = 0xf7efe2, MINT = 0x9fd8c4, CHERRY = 0xc4314b;
const PASTRY = 0xd9963f, SPONGE = 0xf0d39a;

/** A layer cake: sponge, a frosting band and cap, a cherry on top. */
export function layerCake(frosting: number, r = 0.15, h = 0.17): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r, r, h, 10), plainMaterial(SPONGE), 0, h / 2, 0));
  g.add(mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, h * 0.3, 10), plainMaterial(frosting), 0, h * 0.5, 0));
  g.add(mesh(new THREE.CylinderGeometry(r * 1.03, r * 1.03, h * 0.22, 10), plainMaterial(frosting), 0, h * 0.92, 0));
  g.add(mesh(new THREE.SphereGeometry(r * 0.2, 6, 4), plainMaterial(CHERRY), 0, h * 1.12, 0));
  return g;
}

/** A cupcake: paper case, a swirl of frosting, a cherry. */
export function cupcake(frosting: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.06, 8), plainMaterial(CREAM), 0, 0.03, 0));
  g.add(mesh(new THREE.ConeGeometry(0.065, 0.09, 8), plainMaterial(frosting), 0, 0.105, 0));
  g.add(mesh(new THREE.SphereGeometry(0.018, 5, 4), plainMaterial(CHERRY), 0, 0.155, 0));
  return g;
}

/** A macaron: two pastel shells and a cream filling. */
function macaron(color: number): THREE.Group {
  const g = new THREE.Group();
  for (const y of [0.012, 0.042]) g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 8), plainMaterial(color), 0, y, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 8), plainMaterial(CREAM), 0, 0.027, 0));
  return g;
}

/** A ring doughnut with icing. */
function doughnut(icing: number): THREE.Group {
  const g = new THREE.Group();
  const dough = mesh(new THREE.TorusGeometry(0.06, 0.032, 5, 9), plainMaterial(PASTRY), 0, 0.032, 0);
  dough.rotation.x = Math.PI / 2;
  const top = mesh(new THREE.TorusGeometry(0.06, 0.028, 5, 9), plainMaterial(icing), 0, 0.045, 0);
  top.rotation.x = Math.PI / 2;
  g.add(dough, top);
  return g;
}

/** A plump croissant. */
function croissant(): THREE.Mesh {
  const c = mesh(new THREE.TorusGeometry(0.07, 0.036, 5, 7, Math.PI * 1.15), plainMaterial(PASTRY), 0, 0.035, 0);
  c.rotation.set(Math.PI / 2, 0, Math.PI * 0.92);
  return c;
}

/** A slice of cake on a little plate (a wedge of sponge with a frosting top). */
function cakeSlice(frosting: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.015, 9), plainMaterial(CREAM), 0, 0.008, 0));
  const wedge = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 8, 1, false, 0, Math.PI / 3), plainMaterial(SPONGE), -0.03, 0.05, -0.03);
  const icing = mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.018, 8, 1, false, 0, Math.PI / 3), plainMaterial(frosting), -0.03, 0.09, -0.03);
  g.add(wedge, icing);
  return g;
}

/** A cake box tied with a ribbon (and a bow if it's on top). */
function cakeBox(w: number, h: number, d: number, color: number, ribbon: number, bow: boolean): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, h, d), plainMaterial(color), 0, h / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(w + 0.012, h + 0.012, 0.05), plainMaterial(ribbon), 0, h / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(0.05, h + 0.012, d + 0.012), plainMaterial(ribbon), 0, h / 2, 0));
  if (bow) {
    for (const s of [-1, 1]) {
      const loop = mesh(new THREE.TorusGeometry(0.06, 0.02, 4, 8), plainMaterial(ribbon), s * 0.06, h + 0.05, 0);
      loop.rotation.y = s * 0.5;
      g.add(loop);
    }
  }
  return g;
}

/** A satin bow: two loops, a knot and two tails (facing +Z), `s` scales it. */
export function bow(color: number, x: number, y: number, z: number, s = 1): THREE.Group {
  const g = new THREE.Group();
  const m = plainMaterial(color);
  for (const side of [-1, 1]) {
    const loop = mesh(new THREE.TorusGeometry(0.07, 0.025, 5, 10), m, side * 0.08, 0, 0);
    loop.scale.set(1.3, 0.9, 0.6);
    const tail = mesh(new THREE.BoxGeometry(0.035, 0.14, 0.02), m, side * 0.04, -0.09, 0);
    tail.rotation.z = side * 0.35;
    g.add(loop, tail);
  }
  g.add(mesh(new THREE.SphereGeometry(0.035, 6, 4), m, 0, 0, 0.01));
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  return g;
}

/** A little heart cushion (facing +Z). */
export function heart(color: number, x: number, y: number, z: number, s = 1): THREE.Group {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.12);
  shape.bezierCurveTo(-0.2, 0.02, -0.12, 0.16, 0, 0.07);
  shape.bezierCurveTo(0.12, 0.16, 0.2, 0.02, 0, -0.12);
  const g = new THREE.Group();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
  g.add(mesh(geo, plainMaterial(color), 0, 0, 0));
  g.position.set(x, y, z);
  g.scale.setScalar(s * 1.6);
  return g;
}

/** Part of the bed's frame: a white skirt to the floor with a pink ruffle round the bottom (solid, like B). */
function bedSkirt(r: Rect): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(r.w - 0.02, 0.8, r.h - 0.02, 1, 0.03), plainMaterial(0xfbf6ef), 0, 0.4, 0));
  g.add(mesh(new THREE.BoxGeometry(r.w + 0.03, 0.12, r.h + 0.03), plainMaterial(0xf2b8c0), 0, 0.08, 0));
  return g;
}

/**
 * A row of front-loading machines filling the block (Level 6): dryers with
 * clothes tumbling behind the glass, or washers full of blue suds. Fronts face
 * into the room (south), with a control strip of knobs along the top.
 */
function machineRow(r: Rect, kind: "dryer" | "washer"): THREE.Group {
  const g = new THREE.Group();
  const body = plainMaterial(0xf3f1ea), trim = plainMaterial(0xc9d2d4), dark = plainMaterial(0x2b1d16);
  const n = Math.max(1, Math.round(r.w / 2)), each = r.w / n, h = 1.2, d = r.h - 0.06;
  for (let i = 0; i < n; i++) {
    const x = -r.w / 2 + each * (i + 0.5);
    g.add(mesh(new RoundedBoxGeometry(each - 0.08, h, d, 2, 0.05), body, x, h / 2, 0));
    // Control strip with a little display and knobs.
    g.add(mesh(new THREE.BoxGeometry(each - 0.14, 0.18, 0.04), trim, x, h - 0.13, d / 2));
    g.add(mesh(new THREE.BoxGeometry(0.26, 0.09, 0.01), plainMaterial(kind === "dryer" ? 0x7cc26b : 0x9db4ff), x - 0.35, h - 0.13, d / 2 + 0.025));
    for (const dx of [0.2, 0.42]) {
      const knob = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8), dark, x + dx, h - 0.13, d / 2 + 0.03);
      knob.rotation.x = Math.PI / 2;
      g.add(knob);
    }
    // The big round door: a chrome ring, glass, and what's inside.
    const doorY = 0.5, rad = Math.min(0.38, each * 0.22);
    const ring = mesh(new THREE.TorusGeometry(rad, 0.06, 6, 20), metalMaterial(), x, doorY, d / 2 + 0.02);
    g.add(ring);
    g.add(mesh(new THREE.CircleGeometry(rad - 0.02, 20), plainMaterial(kind === "dryer" ? 0x3d3540 : 0x4a6fd1), x, doorY, d / 2 + 0.012));
    if (kind === "dryer") {
      for (const [dx, dy, c] of [[-0.1, -0.08, 0xe8826e], [0.1, -0.12, 0xf2c14e], [0.02, 0.06, 0x9fd8c4]] as const) {
        g.add(mesh(ellipsoid(rad * 0.38, rad * 0.22, 0.02, 6), plainMaterial(c), x + dx * rad * 2.4, doorY + dy * rad * 2.4, d / 2 + 0.018));
      }
    } else {
      for (let k = 0; k < 6; k++) {
        const a = k * 1.1;
        g.add(mesh(new THREE.SphereGeometry(0.035 + (k % 3) * 0.012, 6, 4), plainMaterial(0xf3f1ea), x + Math.cos(a) * rad * 0.5, doorY + rad * 0.35 + Math.sin(a) * rad * 0.2, d / 2 + 0.02));
      }
    }
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.18, 0.05), trim, x + rad + 0.08, doorY, d / 2 + 0.03)); // handle
  }
  // On top: folded towels on the dryers, a detergent bottle and a cup on the washers.
  if (kind === "dryer") {
    [0xe9ac9c, 0xf3e7cf, 0x9fd8c4].forEach((c, i) => g.add(mesh(new THREE.BoxGeometry(0.55, 0.07, 0.4), plainMaterial(c), -r.w / 2 + 0.6, h + 0.035 + i * 0.07, 0)));
  } else {
    g.add(mesh(new RoundedBoxGeometry(0.24, 0.36, 0.16, 1, 0.05), plainMaterial(0x4a6fd1), r.w / 2 - 0.5, h + 0.18, -0.1));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 6), plainMaterial(0xf3f1ea), r.w / 2 - 0.46, h + 0.39, -0.1));
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.08, 7), plainMaterial(0xf2c14e), r.w / 2 - 0.85, h + 0.04, 0.1));
  }
  g.add(contact(r.w * 1.02, r.h * 1.1));
  return g;
}

/** A half-done jigsaw of a ginger kitten in a garden: the empty spots show the box lid underneath. */
function jigsawTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 200; c.height = 150;
  const g = c.getContext("2d")!;
  g.fillStyle = "#9db4ff"; g.fillRect(0, 0, 200, 150);
  g.fillStyle = "#7cc26b"; g.fillRect(0, 95, 200, 55);
  g.fillStyle = "#f2c14e"; g.beginPath(); g.arc(160, 32, 16, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e8893a";
  g.beginPath(); g.ellipse(95, 100, 34, 24, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(95, 66, 22, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(76, 56); g.lineTo(80, 36); g.lineTo(92, 50); g.fill();
  g.beginPath(); g.moveTo(114, 56); g.lineTo(110, 36); g.lineTo(98, 50); g.fill();
  g.fillStyle = "#2b1d16"; g.fillRect(85, 62, 4, 6); g.fillRect(101, 62, 4, 6);
  // The grid of pieces, and the gaps still to fill.
  g.strokeStyle = "rgba(43,29,22,0.35)"; g.lineWidth = 1;
  for (let x = 25; x < 200; x += 25) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 150); g.stroke(); }
  for (let y = 25; y < 150; y += 25) { g.beginPath(); g.moveTo(0, y); g.lineTo(200, y); g.stroke(); }
  g.fillStyle = "#c9a074";
  for (const [x, y] of [[150, 0], [175, 0], [175, 25], [0, 125], [25, 125], [175, 100], [150, 125], [175, 125], [0, 50]]) g.fillRect(x, y, 25, 25);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A snakes-and-ladders board: cream and coral squares, two ladders and a green snake. */
function snakesTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 160;
  const g = c.getContext("2d")!;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#f3e7cf" : "#e8a598"; g.fillRect(x * 20, y * 20, 20, 20); }
  g.strokeStyle = "#8a5a3b"; g.lineWidth = 3;
  for (const [x0, y0, x1, y1] of [[30, 140, 50, 70], [110, 120, 130, 30]]) {
    for (const o of [-6, 6]) { g.beginPath(); g.moveTo(x0 + o, y0); g.lineTo(x1 + o, y1); g.stroke(); }
    for (let k = 1; k < 5; k++) { const f = k / 5; g.beginPath(); g.moveTo(x0 - 6 + (x1 - x0) * f, y0 + (y1 - y0) * f); g.lineTo(x0 + 6 + (x1 - x0) * f, y0 + (y1 - y0) * f); g.stroke(); }
  }
  g.strokeStyle = "#4f8f50"; g.lineWidth = 7; g.lineCap = "round";
  g.beginPath(); g.moveTo(70, 20); g.bezierCurveTo(110, 50, 40, 80, 90, 110); g.bezierCurveTo(110, 125, 80, 140, 70, 150); g.stroke();
  g.fillStyle = "#4f8f50"; g.beginPath(); g.arc(70, 20, 7, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let recipeTex: THREE.CanvasTexture | null = null;
/** The label on the recipe archive boxes. */
function recipeLabel(): THREE.CanvasTexture {
  if (!recipeTex) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 52;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f3e7cf";
    g.fillRect(0, 0, 128, 52);
    g.fillStyle = "#6b4430";
    g.textAlign = "center";
    g.font = "26px 'Caveat Brush', cursive";
    g.fillText("RECIPES", 64, 26);
    g.font = "15px 'Caveat Brush', cursive";
    g.fillText("do not throw away!", 64, 45);
    recipeTex = new THREE.CanvasTexture(c);
    recipeTex.colorSpace = THREE.SRGBColorSpace;
  }
  return recipeTex;
}

/** A chalkboard texture with a few handwritten lines (signs in the shop). */
function chalkTexture(lines: Array<[string, number]>, w = 256, h = 192): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = "#2f3a33";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(243,231,207,0.92)";
  g.textAlign = "center";
  let y = 0;
  for (const [text, size] of lines) {
    y += size * 1.15;
    g.font = `${size}px 'Caveat Brush', cursive`;
    g.fillText(text, w / 2, y);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Bake a built piece of furniture into a few meshes: parts that share a plain
 * material are merged into one, so a counter full of cakes costs a handful of
 * draw calls instead of hundreds. Textured and see-through parts stay separate.
 */
function mergeByMaterial(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const keep: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const mat = o.material as THREE.Material & { map?: THREE.Texture | null };
    if (mat.map || mat.transparent) { keep.push(o); return; }
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
    for (const name of Object.keys(geo.attributes)) if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const list = buckets.get(mat) ?? [];
    list.push(geo);
    buckets.set(mat, list);
  });
  const out = new THREE.Group();
  for (const [mat, geos] of buckets) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    out.add(m);
  }
  for (const o of keep) {
    const m = o.clone(false);
    new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld).decompose(m.position, m.quaternion, m.scale);
    out.add(m);
  }
  return out;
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
  // Level 7: the coquette bedroom (the finale).
  // -------------------------------------------------------------------------

  /** Level 7 "bed_head": the bed's frame at the head, with a tall tufted blush headboard. */
  bed_head: (r) => {
    const g = bedSkirt(r);
    const pink = plainMaterial(0xf2b8c0);
    g.add(mesh(new RoundedBoxGeometry(r.w - 0.1, 1.5, 0.24, 2, 0.1), pink, 0, 1.1, -r.h / 2 + 0.12));
    // Tufting buttons in rows.
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 7; i++) {
        g.add(mesh(new THREE.SphereGeometry(0.035, 6, 4), plainMaterial(0xd9809a), -r.w / 2 + 0.6 + i * ((r.w - 1.2) / 6), 1.25 + row * 0.35, -r.h / 2 + 0.25));
      }
    }
    // A big satin bow in the middle of the headboard.
    g.add(bow(0xd9809a, 0, 1.75, -r.h / 2 + 0.27, 1.6));
    return g;
  },
  /** The bedposts beside the headboard. */
  bed_head_extra: (r) => bedSkirt(r),

  /** Level 7 "bed_side": the bed's sides and foot, a white skirt with a pink ruffle. */
  bed_side: (r) => bedSkirt(r),
  bed_side_extra: (r) => bedSkirt(r),

  /** Level 7 "under_bed" (hide spot): the dark space under the bed, with a lost sock and a dust bunny. */
  under_bed: (r) => {
    const g = new THREE.Group();
    g.add(contact(r.w * 1.05, r.h * 1.05, 1.4));
    g.add(mesh(new THREE.CapsuleGeometry(0.04, 0.16, 3, 6).rotateZ(Math.PI / 2), plainMaterial(0xf2b8c0), -r.w / 2 + 0.6, 0.05, 0.2));
    g.add(mesh(new THREE.IcosahedronGeometry(0.09, 0), plainMaterial(0xcfc4c8), r.w / 2 - 0.6, 0.07, -0.2));
    return g;
  },
  under_bed_extra: (r) => {
    const g = new THREE.Group();
    g.add(contact(r.w * 1.05, r.h * 1.05, 1.4));
    return g;
  },

  /** Level 7 "lace_table" (hide spot): a round side table under a scalloped lace cloth, with a teacup and roses. */
  lace_table: (r) => {
    const g = new THREE.Group();
    const s = HIDE_TOP;
    g.add(mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 18), plainMaterial(0xfbf6ef), 0, s, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, s, 7), woodMaterial("painted"), 0, s / 2, 0));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = mesh(new THREE.BoxGeometry(0.5, 0.04, 0.06), woodMaterial("painted"), Math.cos(a) * 0.22, 0.03, Math.sin(a) * 0.22);
      leg.rotation.y = -a;
      g.add(leg);
    }
    // The lace cloth hangs a little way down, scalloped, so there's room underneath.
    g.add(mesh(new THREE.CylinderGeometry(0.92, 0.95, 0.22, 18, 1, true), plainMaterial(0xf7dbe0), 0, s - 0.09, 0));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      g.add(mesh(new THREE.SphereGeometry(0.07, 6, 4), plainMaterial(0xf7dbe0), Math.cos(a) * 0.94, s - 0.21, Math.sin(a) * 0.94));
    }
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.08, 9), plainMaterial(0xfbf6ef), -0.2, s + 0.07, 0.1));
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 10), plainMaterial(0xf2b8c0), -0.2, s + 0.035, 0.1));
    g.add(vase(0xf7dbe0).translateX(0.25).translateY(s + 0.03));
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 7 "toy_chest": a pastel toy chest with a big bow, a plush bunny and a heart cushion on top. */
  toy_chest: (r) => {
    const g = new THREE.Group();
    const w = r.w - 0.08, d = r.h - 0.08;
    g.add(mesh(new RoundedBoxGeometry(w, 0.8, d, 2, 0.06), plainMaterial(0xcfe3f0), 0, 0.4, 0));
    g.add(mesh(new RoundedBoxGeometry(w + 0.06, 0.1, d + 0.06, 2, 0.04), plainMaterial(0xfbf6ef), 0, 0.85, 0));
    g.add(mesh(new THREE.BoxGeometry(0.16, 0.82, d + 0.02), plainMaterial(0xf2b8c0), 0, 0.42, 0));
    g.add(bow(0xd9809a, 0, 0.62, d / 2 + 0.03, 1.2));
    // The bunny: body, head, long ears, a cotton tail.
    const fur = plainMaterial(0xfbf6ef);
    g.add(mesh(ellipsoid(0.2, 0.22, 0.18), fur, -0.4, 1.12, 0));
    g.add(mesh(ellipsoid(0.15, 0.14, 0.14), fur, -0.4, 1.42, 0.03));
    for (const s of [-1, 1]) {
      const ear = mesh(ellipsoid(0.04, 0.16, 0.03, 6), fur, -0.4 + s * 0.06, 1.62, 0.02);
      ear.rotation.z = s * 0.2;
      g.add(ear, mesh(ellipsoid(0.02, 0.1, 0.01, 5), plainMaterial(0xf2b8c0), -0.4 + s * 0.06, 1.62, 0.05));
    }
    g.add(mesh(new THREE.SphereGeometry(0.02, 5, 4), plainMaterial(0x2b1d16), -0.45, 1.45, 0.16));
    g.add(mesh(new THREE.SphereGeometry(0.02, 5, 4), plainMaterial(0x2b1d16), -0.35, 1.45, 0.16));
    g.add(heart(0xf2b8c0, 0.4, 1.05, 0.1, 0.5));
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 7 "vanity" (hide spot): a white vanity table with an oval mirror, perfume bottles and a ribbon, open underneath. */
  vanity: (r) => {
    const g = tableFrame(r, HIDE_TOP, woodMaterial("painted"));
    const t = HIDE_TOP + 0.045;
    const mirror = new THREE.Group();
    mirror.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16).rotateX(Math.PI / 2).scale(1, 1.3, 1), plainMaterial(0xe8b923), 0, 0, 0));
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.36, 16), new THREE.MeshBasicMaterial({ color: 0xd6e4ee }));
    glass.scale.set(1, 1.3, 1);
    glass.position.z = -0.03;
    glass.rotation.y = Math.PI;
    mirror.add(glass);
    mirror.position.set(r.w / 2 - 0.25, t + 0.65, 0);
    mirror.rotation.y = -Math.PI / 2;
    g.add(mirror);
    [[0.1, 0.3, 0xf2b8c0], [-0.15, 0.1, 0xcfe3f0], [0.05, -0.35, 0xe9d3f2]].forEach(([x, z, c]) => {
      g.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), plainMaterial(c), x, t + 0.07, z));
      g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 6), plainMaterial(0xe8b923), x, t + 0.16, z));
    });
    g.add(bow(0xd9809a, -r.w / 2 + 0.2, t + 0.05, 0.4, 0.8));
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  // -------------------------------------------------------------------------
  // Level 6: the laundry room.
  // -------------------------------------------------------------------------

  /** Level 6 "dryer": two front-loading dryers against the back wall, clothes tumbling behind the glass. */
  dryer: (r) => machineRow(r, "dryer"),

  /** Level 6 "washer": two washing machines, blue suds behind the glass, detergent on top. */
  washer: (r) => machineRow(r, "washer"),

  /** Level 6 "sink_cabinet": a deep utility sink on a cabinet, with a tall tap, sponges and a bucket. */
  sink_cabinet: (r) => {
    const g = new THREE.Group();
    const cab = plainMaterial(0x7fb0ac), white = plainMaterial(0xf3f1ea);
    const w = r.w - 0.06, d = r.h - 0.06, h = 0.85;
    g.add(mesh(new RoundedBoxGeometry(w, h, d, 1, 0.04), cab, 0, h / 2, 0));
    // Cupboard doors and knobs on the front (south).
    for (let i = 0; i < 4; i++) {
      const x = -w / 2 + (w / 4) * (i + 0.5);
      g.add(mesh(new THREE.BoxGeometry(w / 4 - 0.1, h - 0.2, 0.02), plainMaterial(0xb3d3d0), x, h / 2, d / 2 + 0.005));
      g.add(mesh(new THREE.SphereGeometry(0.03, 6, 4), plainMaterial(PALETTE_GOLD), x + (i % 2 ? -0.3 : 0.3), h / 2 + 0.1, d / 2 + 0.03));
    }
    // The worktop and a deep basin with a tall tap.
    g.add(mesh(new RoundedBoxGeometry(w + 0.04, 0.06, d + 0.04, 1, 0.02), white, 0, h + 0.03, 0));
    const basin = new THREE.Group();
    basin.add(mesh(new RoundedBoxGeometry(1.5, 0.3, 1.0, 2, 0.06), white, 0, 0.15, 0));
    basin.add(mesh(new THREE.BoxGeometry(1.32, 0.04, 0.82), plainMaterial(0x7fa6c4), 0, 0.27, 0));
    basin.position.set(-0.6, h + 0.06, 0);
    g.add(basin);
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 6), metalMaterial(), -0.6, h + 0.36, -d / 2 + 0.25));
    const spout = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), metalMaterial(), -0.6, h + 0.66, -d / 2 + 0.42);
    spout.rotation.x = Math.PI / 2;
    g.add(spout);
    // Sponges, a scrubbing brush, a stack of folded cloths.
    g.add(mesh(new RoundedBoxGeometry(0.22, 0.08, 0.14, 1, 0.03), plainMaterial(0xf2c14e), 0.55, h + 0.1, 0.2));
    g.add(mesh(new RoundedBoxGeometry(0.22, 0.04, 0.14, 1, 0.02), plainMaterial(0x7cc26b), 0.55, h + 0.16, 0.2));
    g.add(mesh(new RoundedBoxGeometry(0.3, 0.07, 0.12, 1, 0.03), woodMaterial("oak"), 1.0, h + 0.1, -0.2));
    [0xe8826e, 0xf3e7cf, 0x9fd8c4].forEach((c, i) => g.add(mesh(new THREE.BoxGeometry(0.4, 0.06, 0.32), plainMaterial(c), 1.4, h + 0.09 + i * 0.06, 0.3)));
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 6 "detergent_shelf": a shelving unit of detergent bottles, powder boxes, folded towels and a peg basket. */
  detergent_shelf: (r, rand) => {
    const g = new THREE.Group();
    const wood = woodMaterial("pine");
    const w = r.w - 0.08, d = r.h - 0.1, h = 1.6;
    // Solid sides and back, so it blocks like the B tiles it stands on.
    for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.06, h, d), wood, sx * (w / 2 - 0.03), h / 2, 0));
    g.add(mesh(new THREE.BoxGeometry(w, h, 0.04), wood, 0, h / 2, -d / 2 + 0.02));
    g.add(mesh(new THREE.BoxGeometry(w, 0.2, d), wood, 0, 0.1, 0));
    const shelves = [0.2, 0.7, 1.15, 1.58];
    for (const y of shelves) g.add(mesh(new THREE.BoxGeometry(w, 0.04, d), wood, 0, y, 0));
    const bottle = (x: number, y: number, z: number, c: number, tall: number): void => {
      g.add(mesh(new RoundedBoxGeometry(0.2, tall, 0.14, 1, 0.04), plainMaterial(c), x, y + tall / 2, z));
      g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 6), plainMaterial(0xf3f1ea), x + 0.04, y + tall + 0.03, z));
    };
    const colors = [0x4a6fd1, 0xe8826e, 0x7cc26b, 0xf2c14e, 0x6b5b95, 0x9fd8c4];
    // Bottom shelf: big powder boxes. Middle: bottles. Top: folded towels and the peg basket.
    for (let i = 0; i < 4; i++) {
      const box = mesh(new THREE.BoxGeometry(0.5, 0.36, 0.4), plainMaterial(colors[(i + 2) % colors.length]), -w / 2 + 0.45 + i * 0.95, 0.4, 0.1);
      box.rotation.y = (rand() - 0.5) * 0.2;
      g.add(box);
    }
    for (let i = 0; i < 7; i++) bottle(-w / 2 + 0.35 + i * 0.53, 0.72, 0.05 + (i % 2) * 0.25, colors[i % colors.length], 0.3 + (i % 3) * 0.06);
    [0xf3e7cf, 0xe9ac9c, 0x9fd8c4, 0xf3e7cf].forEach((c, i) => {
      for (let k = 0; k < 3; k++) g.add(mesh(new THREE.BoxGeometry(0.55, 0.07, 0.4), plainMaterial(k % 2 ? 0xf3e7cf : c), -w / 2 + 0.5 + i * 0.95, 1.21 + k * 0.07, 0.1));
    });
    // On top: a peg basket, a stack of powder boxes and a little plant, so it reads from above too.
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.16, 9, 1, true), wickerMaterial(), -w / 2 + 0.5, 1.68, 0));
    for (let i = 0; i < 6; i++) g.add(mesh(new THREE.BoxGeometry(0.03, 0.12, 0.04), woodMaterial("oak"), -w / 2 + 0.42 + i * 0.03, 1.74, (i % 2) * 0.06));
    [0xe8826e, 0x4a6fd1].forEach((c, i) => g.add(mesh(new THREE.BoxGeometry(0.5, 0.3, 0.38), plainMaterial(c), 0.1 + i * 0.05, 1.75 + i * 0.3, -0.1)));
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.16, 7), plainMaterial(0xb5653f), w / 2 - 0.4, 1.68, 0.1));
    for (let i = 0; i < 6; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.07, 0), plainMaterial(i % 2 ? 0x5f9a5a : 0x4f8a4c), w / 2 - 0.4 + Math.cos(i) * 0.09, 1.82 + (i % 2) * 0.04, 0.1 + Math.sin(i) * 0.07));
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 6 "basket_table" (hide spot): a folding table with an overflowing laundry basket and a sheet hanging down. */
  basket_table: (r) => {
    const g = tableFrame(r, HIDE_TOP, woodMaterial("pine"));
    const t = HIDE_TOP + 0.045;
    const basket = new THREE.Group();
    basket.add(mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.42, 10, 1, true), wickerMaterial(), 0, 0.21, 0));
    basket.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.03, 10), wickerMaterial(), 0, 0.015, 0));
    // A heap of clothes poking out of the top.
    const heap: Array<[number, number, number, number]> = [[-0.18, 0.42, 0.05, 0xe8826e], [0.15, 0.45, -0.1, 0x4a6fd1], [0.05, 0.5, 0.18, 0xf3e7cf], [-0.1, 0.52, -0.15, 0x7cc26b], [0.2, 0.4, 0.2, 0xf2c14e]];
    for (const [x, y, z, c] of heap) basket.add(mesh(ellipsoid(0.22, 0.12, 0.2, 6), plainMaterial(c), x, y, z));
    basket.position.set(-0.2, t, -0.1);
    g.add(basket);
    // A sock flopped over the rim, and a sheet hanging off one side (still open underneath).
    const sock = mesh(new THREE.CapsuleGeometry(0.05, 0.22, 3, 6), plainMaterial(0xe9ac9c), 0.38, t + 0.38, 0.32);
    sock.rotation.z = 1.1;
    g.add(sock);
    g.add(mesh(new THREE.BoxGeometry(0.03, 0.45, r.h * 0.7), plainMaterial(0xf7efe2), r.w / 2 - 0.02, HIDE_TOP - 0.2, 0));
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 6 "hamper" (hide spot): a wicker hamper with its lid ajar on a stand, a sleeve hanging out. */
  hamper: (r) => {
    const g = tableFrame(r, HIDE_TOP, woodMaterial("walnut"));
    const t = HIDE_TOP + 0.045;
    g.add(mesh(new RoundedBoxGeometry(r.w - 0.2, 0.6, r.h - 0.3, 2, 0.06), wickerMaterial(), 0, t + 0.3, 0));
    const lid = mesh(new RoundedBoxGeometry(r.w - 0.14, 0.06, r.h - 0.24, 1, 0.03), woodMaterial("oak"), 0, t + 0.64, -0.05);
    lid.rotation.x = -0.25;
    g.add(lid);
    const sleeve = mesh(new THREE.CapsuleGeometry(0.05, 0.3, 3, 6), plainMaterial(0x4a6fd1), r.w / 2 - 0.08, t + 0.45, 0.3);
    sleeve.rotation.z = 0.5;
    g.add(sleeve);
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  // -------------------------------------------------------------------------
  // Level 5: the family's living room.
  // -------------------------------------------------------------------------

  /** Level 5 "couch": the long family sofa in teal velvet, with cushions, a knitted throw, the remote and a book. */
  couch: (r) => {
    const g = new THREE.Group();
    const velvet = plainMaterial(0x3f7f7d), deep = plainMaterial(0x356c6a), wood = woodMaterial("walnut");
    const w = r.w - 0.1, d = r.h - 0.12, armW = 0.34, seatW = w - armW * 2;
    // A skirted base, solid to the floor, on little feet.
    for (const sx of [-1, -0.5, 0, 0.5, 1]) {
      for (const sz of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.08, 6), wood, sx * (w / 2 - 0.15), 0.04, sz * (d / 2 - 0.12)));
    }
    g.add(mesh(new RoundedBoxGeometry(w, 0.34, d, 1, 0.06), deep, 0, 0.25, 0));
    // The back along the north side, and the two arms.
    g.add(mesh(new RoundedBoxGeometry(w, 0.62, 0.3, 2, 0.1), velvet, 0, 0.7, -d / 2 + 0.15));
    for (const sx of [-1, 1]) g.add(mesh(new RoundedBoxGeometry(armW, 0.36, d, 2, 0.1), velvet, sx * (w / 2 - armW / 2), 0.58, 0));
    // Four seat cushions, and four back cushions leaning back a little.
    const n = 4, cw = seatW / n;
    for (let i = 0; i < n; i++) {
      const x = -seatW / 2 + cw * (i + 0.5);
      g.add(mesh(new RoundedBoxGeometry(cw - 0.04, 0.16, d - 0.4, 2, 0.06), velvet, x, 0.5, 0.12));
      const back = mesh(new RoundedBoxGeometry(cw - 0.06, 0.5, 0.22, 2, 0.08), velvet, x, 0.82, -d / 2 + 0.38);
      back.rotation.x = -0.18;
      g.add(back);
    }
    // Throw pillows: mustard, cream and coral.
    const pillows: Array<[number, number, number]> = [
      [-seatW / 2 + 0.35, 0xe0a33e, 0.35], [-seatW / 2 + 0.85, 0xf3e7cf, -0.2], [0.5, 0xf3e7cf, 0.15], [seatW / 2 - 0.4, 0xe8826e, -0.3],
    ];
    for (const [x, c, rot] of pillows) {
      const p = mesh(new RoundedBoxGeometry(0.46, 0.44, 0.14, 2, 0.06), plainMaterial(c), x, 0.8, -d / 2 + 0.58);
      p.rotation.set(-0.3, rot, rot * 0.3);
      g.add(p);
    }
    // A chunky knitted throw over the east arm.
    g.add(mesh(new THREE.BoxGeometry(0.4, 0.05, d - 0.1), plainMaterial(0xe9d8bd), w / 2 - armW / 2, 0.79, 0.02));
    g.add(mesh(new THREE.BoxGeometry(0.05, 0.3, d * 0.6), plainMaterial(0xe9d8bd), w / 2 + 0.01, 0.62, 0.1));
    // The TV remote and an open book, face down, left on the seats.
    const remote = mesh(new THREE.BoxGeometry(0.08, 0.03, 0.22), plainMaterial(0x2b1d16), -1.2, 0.6, 0.3);
    remote.rotation.y = 0.5;
    g.add(remote);
    const book = new THREE.Group();
    for (const s of [-1, 1]) {
      const half = mesh(new THREE.BoxGeometry(0.17, 0.025, 0.24), plainMaterial(0x6b5b95), s * 0.083, 0, 0);
      half.rotation.z = -s * 0.22;
      book.add(half);
    }
    book.position.set(-3.1, 0.61, 0.25);
    book.rotation.y = -0.4;
    g.add(book);
    g.add(contact(r.w * 1.02, r.h * 1.1));
    return g;
  },

  /** Level 5 "tv_cabinet": a walnut TV cabinet with a chunky old TV (rabbit ears and all) facing the couch,
   *  and the kids' toy chest, a basket of toys and a stack of board games in front of it. */
  tv_cabinet: (r) => {
    const g = new THREE.Group();
    const wood = woodMaterial("walnut"), panel = woodMaterial("oak");
    const w = r.w - 0.1, cz = r.h / 4, cd = r.h / 2 - 0.08, ch = 0.6;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.add(mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.1, 6), wood, sx * (w / 2 - 0.1), 0.05, cz + sz * (cd / 2 - 0.08)));
    }
    g.add(mesh(new RoundedBoxGeometry(w, ch, cd, 1, 0.03), wood, 0, 0.1 + ch / 2, cz));
    // Two sliding doors and their knobs, on the side facing the couch (north).
    for (const sx of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(w / 2 - 0.12, ch - 0.14, 0.02), panel, sx * (w / 4), 0.1 + ch / 2, cz - cd / 2 - 0.005));
      g.add(mesh(new THREE.SphereGeometry(0.025, 5, 4), plainMaterial(PALETTE_GOLD), sx * 0.12, 0.1 + ch / 2, cz - cd / 2 - 0.025));
    }
    const top = 0.1 + ch;
    // The TV: a chunky wooden box with a dark, rounded screen facing north, two knobs, a grille and rabbit ears.
    const tv = new THREE.Group();
    tv.add(mesh(new RoundedBoxGeometry(0.95, 0.68, 0.62, 2, 0.08), plainMaterial(0x8a6a4a), 0, 0.34, 0));
    tv.add(mesh(new RoundedBoxGeometry(0.66, 0.5, 0.05, 2, 0.07), plainMaterial(0x2f3a3a), -0.1, 0.36, -0.3));
    const shine = mesh(new THREE.BoxGeometry(0.05, 0.28, 0.005), plainMaterial(0x5f7371), -0.26, 0.4, -0.328);
    shine.rotation.z = -0.5;
    tv.add(shine);
    for (const y of [0.5, 0.38]) {
      const knob = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8), plainMaterial(0xe9d8bd), 0.34, y, -0.31);
      knob.rotation.x = Math.PI / 2;
      tv.add(knob);
    }
    tv.add(mesh(new THREE.BoxGeometry(0.14, 0.14, 0.01), plainMaterial(0x4a3828), 0.34, 0.18, -0.312));
    for (let i = 0; i < 4; i++) tv.add(mesh(new THREE.BoxGeometry(0.5, 0.025, 0.01), plainMaterial(0x4a3828), 0, 0.26 + i * 0.09, 0.312));
    tv.add(mesh(new THREE.SphereGeometry(0.06, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), plainMaterial(0x2b1d16), 0, 0.68, 0.05));
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.55, 4), metalMaterial(), s * 0.13, 0.92, 0.05);
      ear.rotation.z = -s * 0.5;
      tv.add(ear, mesh(new THREE.SphereGeometry(0.015, 4, 3), metalMaterial(), s * 0.265, 1.165, 0.05));
    }
    tv.position.set(-0.3, top, cz + 0.02);
    g.add(tv);
    // A little plant and a photo beside the TV.
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 7), plainMaterial(0xb5653f), 0.62, top + 0.07, cz + 0.2));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      g.add(mesh(new THREE.IcosahedronGeometry(0.07, 0), plainMaterial(i % 2 ? 0x5f9a5a : 0x4f8a4c), 0.62 + Math.cos(a) * 0.07, top + 0.2 + (i % 3) * 0.04, cz + 0.2 + Math.sin(a) * 0.07));
    }
    const photo = photoFrame(2);
    photo.position.set(0.6, top, cz - 0.2);
    photo.rotation.y = Math.PI - 0.3;
    g.add(photo);
    // In front: the toy chest with a teddy sitting on it, a basket of toys and a stack of board games.
    const chest = new THREE.Group();
    chest.add(mesh(new RoundedBoxGeometry(0.86, 0.44, 0.72, 1, 0.04), plainMaterial(0x9fd8c4), 0, 0.22, 0));
    chest.add(mesh(new RoundedBoxGeometry(0.9, 0.07, 0.76, 1, 0.03), plainMaterial(0xf3e7cf), 0, 0.47, 0));
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 0.05 : 0.12;
      if (i === 0) star.moveTo(Math.cos(a) * rr, -Math.sin(a) * rr); else star.lineTo(Math.cos(a) * rr, -Math.sin(a) * rr);
    }
    const starMesh = mesh(new THREE.ShapeGeometry(star), plainMaterial(0xf2c14e), 0, 0.24, 0.365);
    chest.add(starMesh);
    const fur = plainMaterial(0xa8774c);
    chest.add(mesh(ellipsoid(0.13, 0.15, 0.11), fur, 0, 0.64, 0));
    chest.add(mesh(ellipsoid(0.11, 0.1, 0.1), fur, 0, 0.86, 0.01));
    for (const s of [-1, 1]) {
      chest.add(mesh(new THREE.SphereGeometry(0.04, 5, 4), fur, s * 0.08, 0.95, 0));
      chest.add(mesh(ellipsoid(0.04, 0.09, 0.04, 5), fur, s * 0.15, 0.66, 0.03));
      chest.add(mesh(ellipsoid(0.05, 0.04, 0.08, 5), fur, s * 0.07, 0.53, 0.09));
    }
    chest.add(mesh(new THREE.SphereGeometry(0.035, 5, 4), plainMaterial(0xe9d8bd), 0, 0.84, 0.1));
    chest.position.set(-0.5, 0, -r.h / 4 - 0.02);
    chest.rotation.y = Math.PI + 0.08; // the teddy faces the couch
    g.add(chest);
    const basket = new THREE.Group();
    basket.add(mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.36, 9, 1, true), wickerMaterial(), 0, 0.18, 0));
    basket.add(mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 9), wickerMaterial(), 0, 0.01, 0));
    basket.add(mesh(new THREE.SphereGeometry(0.11, 7, 5), plainMaterial(0xe8826e), -0.07, 0.38, 0.03));
    basket.add(mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), plainMaterial(0xf2c14e), 0.1, 0.36, -0.06));
    basket.add(mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), plainMaterial(0x7cc26b), 0.04, 0.34, 0.12));
    basket.position.set(0.62, 0, -0.68);
    g.add(basket);
    [0xe8826e, 0x7cc26b, 0xf3e7cf, 0x6b5b95].forEach((c, i) => {
      const box = mesh(new THREE.BoxGeometry(0.56, 0.07, 0.4), plainMaterial(c), 0.42, 0.035 + i * 0.07, -0.2);
      box.rotation.y = (i % 2 ? -1 : 1) * 0.08 + i * 0.03;
      g.add(box);
    });
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 5 "side_table" (hide spot): a long walnut side table with the telephone, a trailing plant, books and tea. */
  side_table: (r) => {
    const g = tableFrame(r, HIDE_TOP, woodMaterial("walnut"));
    const t = HIDE_TOP + 0.045;
    const red = plainMaterial(0xc4504a);
    const phone = new THREE.Group();
    phone.add(mesh(new RoundedBoxGeometry(0.3, 0.12, 0.26, 2, 0.04), red, 0, 0.06, 0));
    phone.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 10), plainMaterial(0xf3e7cf), 0, 0.125, 0.03));
    phone.add(mesh(new RoundedBoxGeometry(0.34, 0.06, 0.08, 1, 0.03), red, 0, 0.16, -0.07));
    phone.position.set(-0.05, t, -0.6);
    phone.rotation.y = 0.3;
    g.add(phone);
    const pile = books();
    pile.scale.setScalar(0.75);
    pile.position.set(-0.05, t, -0.05);
    g.add(pile);
    // A cup of tea on its saucer.
    g.add(mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 9), plainMaterial(0xf3e7cf), -0.18, t + 0.006, 0.35));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.07, 8), plainMaterial(0xf3e7cf), -0.18, t + 0.047, 0.35));
    g.add(mesh(new THREE.TorusGeometry(0.025, 0.008, 4, 6), plainMaterial(0xf3e7cf), -0.12, t + 0.05, 0.35));
    // A trailing plant spilling over the edge.
    const potX = 0.25, potZ = 0.62;
    g.add(mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 8), plainMaterial(0xe9d8bd), potX, t + 0.08, potZ));
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      g.add(mesh(new THREE.IcosahedronGeometry(0.06, 0), plainMaterial(i % 2 ? 0x5f9a5a : 0x4f8a4c), potX + Math.cos(a) * 0.08, t + 0.19 + (i % 2) * 0.03, potZ + Math.sin(a) * 0.08));
    }
    for (let i = 0; i < 6; i++) {
      g.add(mesh(new THREE.IcosahedronGeometry(0.045, 0), plainMaterial(i % 2 ? 0x5f9a5a : 0x4f8a4c), r.w / 2 - 0.01, t + 0.05 - i * 0.08, potZ + Math.sin(i * 1.7) * 0.06));
    }
    g.add(contact(r.w * 1.1, r.h * 1.05));
    return g;
  },

  /** Level 5 "magazine_rack" (hide spot): a tall oak magazine stand by the wall, full of magazines, with room to crouch underneath. */
  magazine_rack: (r) => {
    const g = new THREE.Group();
    const wood = woodMaterial("oak"), s = HIDE_TOP;
    const w = r.w - 0.12, d = r.h - 0.12;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.add(mesh(new THREE.BoxGeometry(0.06, s + 0.32, 0.06), wood, sx * (w / 2 - 0.04), (s + 0.32) / 2, sz * (d / 2 - 0.04)));
    }
    g.add(mesh(new THREE.BoxGeometry(w, 0.05, d), wood, 0, s, 0));
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++) g.add(mesh(new THREE.BoxGeometry(0.02, 0.05, d - 0.08), wood, sx * (w / 2 - 0.04), s + 0.08 + k * 0.09, 0));
    }
    for (const sz of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(w, 0.3, 0.03), wood, 0, s + 0.17, sz * (d / 2 - 0.04)));
    // Magazines standing in it, and the newspaper folded over one end.
    const covers = [0xd9534f, 0xf2c14e, 0x7cc26b, 0xe8826e, 0x6b5b95, 0xf3e7cf, 0x9fd8c4];
    for (let i = 0; i < 9; i++) {
      const m = mesh(new THREE.BoxGeometry(w - 0.18, 0.34, 0.02), plainMaterial(covers[i % covers.length]), 0, s + 0.2, -d / 2 + 0.16 + i * ((d - 0.32) / 8));
      m.rotation.x = ((i % 3) - 1) * 0.12;
      g.add(m);
    }
    g.add(mesh(new THREE.BoxGeometry(w - 0.06, 0.012, 0.42), plainMaterial(0xece4d4), 0, s + 0.33, d / 2 - 0.12));
    g.add(mesh(new THREE.BoxGeometry(w - 0.06, 0.2, 0.012), plainMaterial(0xece4d4), 0, s + 0.24, d / 2 + 0.06));
    // One magazine dropped on the floor underneath.
    const dropped = mesh(new THREE.BoxGeometry(0.3, 0.01, 0.4), plainMaterial(0xe0a33e), 0.08, 0.008, -0.3);
    dropped.rotation.y = 0.5;
    g.add(dropped);
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 5 "coffee_table" (hide spot): a chunky oak coffee table. The one by the spawn has a half-done jigsaw
   *  and the popcorn; the one by the exit has a game of snakes and ladders and two mugs. */
  coffee_table: (r) => {
    const g = new THREE.Group();
    const oak = woodMaterial("oak"), s = HIDE_TOP;
    g.add(mesh(new RoundedBoxGeometry(r.w - 0.06, 0.1, r.h - 0.06, 2, 0.04), oak, 0, s, 0));
    const lx = r.w / 2 - 0.16, lz = r.h / 2 - 0.16;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.add(mesh(new THREE.CylinderGeometry(0.06, 0.045, s - 0.05, 7), oak, sx * lx, (s - 0.05) / 2, sz * lz));
      g.add(mesh(new THREE.SphereGeometry(0.075, 7, 5), oak, sx * lx, s * 0.55, sz * lz));
    }
    const t = s + 0.05;
    if (r.x < 10) {
      g.add(mesh(new THREE.PlaneGeometry(1.0, 0.75).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: jigsawTexture() }), -0.15, t + 0.004, -0.15));
      const pieces = [0x7cc26b, 0x9db4ff, 0xe8826e, 0xf2c14e, 0x9db4ff, 0x7cc26b];
      pieces.forEach((c, i) => {
        const p = mesh(new THREE.BoxGeometry(0.11, 0.012, 0.11), plainMaterial(c), 0.45 + (i % 3) * 0.13, t + 0.006, 0.2 + Math.floor(i / 3) * 0.16);
        p.rotation.y = i * 0.7;
        g.add(p);
      });
      // The popcorn bowl.
      g.add(mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.12, 9), plainMaterial(0xd9534f), -0.5, t + 0.06, 0.55));
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, rr = 0.05 + (i % 3) * 0.04;
        g.add(mesh(new THREE.IcosahedronGeometry(0.045, 0), plainMaterial(0xf7efe2), -0.5 + Math.cos(a) * rr, t + 0.13 + (i % 2) * 0.03, 0.55 + Math.sin(a) * rr));
      }
    } else {
      g.add(mesh(new THREE.PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: snakesTexture() }), 0.1, t + 0.004, -0.1));
      for (const [x, z, c] of [[0.0, -0.3, 0xd9534f], [0.3, 0.1, 0xf2c14e]] as const) {
        g.add(mesh(new THREE.ConeGeometry(0.035, 0.1, 6), plainMaterial(c), x, t + 0.05, z));
        g.add(mesh(new THREE.SphereGeometry(0.03, 6, 4), plainMaterial(c), x, t + 0.11, z));
      }
      const die = mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), plainMaterial(0xf7efe2), -0.4, t + 0.03, 0.45);
      die.rotation.y = 0.6;
      g.add(die);
      for (const [x, z, c] of [[-0.6, -0.55, 0x9fd8c4], [0.6, 0.6, 0xe0a33e]] as const) {
        g.add(mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.12, 8), plainMaterial(c), x, t + 0.06, z));
        g.add(mesh(new THREE.TorusGeometry(0.035, 0.012, 4, 6), plainMaterial(c), x + 0.065, t + 0.06, z));
      }
    }
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  // -------------------------------------------------------------------------
  // Level 4: the bakers' study (and the little hall outside it).
  // -------------------------------------------------------------------------

  /** Level 4 "hat_stand": a coat tree with hats and a scarf, ringed by a stack of round hat boxes. */
  hat_stand: (r) => {
    const g = new THREE.Group();
    const wood = woodMaterial("walnut");
    const px = -0.15, pz = -0.2;
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.08, 9), wood, px, 0.04, pz));
    g.add(mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.95, 7), wood, px, 1.0, pz));
    g.add(mesh(new THREE.SphereGeometry(0.07, 7, 5), wood, px, 2.0, pz));
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.4;
      const arm = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 5), wood, px + Math.cos(a) * 0.12, 1.78, pz + Math.sin(a) * 0.12);
      arm.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      g.add(arm);
    }
    // A bowler hat on top, a straw hat on an arm, a scarf hanging down.
    g.add(mesh(new THREE.SphereGeometry(0.15, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), plainMaterial(0x2b1d16), px, 2.04, pz));
    g.add(mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 10), plainMaterial(0x2b1d16), px, 2.04, pz));
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 10), plainMaterial(0xe6c98a), px + 0.27, 1.7, pz + 0.1));
    g.add(mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.12, 9), plainMaterial(0xe6c98a), px + 0.27, 1.77, pz + 0.1));
    g.add(mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.035, 9), plainMaterial(0xd9534f), px + 0.27, 1.74, pz + 0.1));
    const scarf = mesh(new THREE.BoxGeometry(0.15, 0.85, 0.03), plainMaterial(0x7cc26b), px - 0.2, 1.38, pz + 0.05);
    scarf.rotation.z = 0.08;
    g.add(scarf);
    // Hat boxes: round, striped, tied with ribbon.
    const boxes: Array<[number, number, number, number, number, number]> = [
      // x, z, radius, height, colour, band
      [-0.48, 0.42, 0.42, 0.36, 0x6b5b95, 0xf3e7cf],
      [-0.45, 0.42, 0.32, 0.28, 0x9fd8c4, 0xe9ac9c],
      [0.48, 0.38, 0.38, 0.34, 0xf2c14e, 0x6b4430],
      [0.5, -0.45, 0.3, 0.3, 0xe9ac9c, 0xf3e7cf],
    ];
    let lastTop = 0;
    boxes.forEach(([x, z, rad, h, c, band], i) => {
      const y = i === 1 ? lastTop : 0;
      g.add(mesh(new THREE.CylinderGeometry(rad, rad, h, 10), plainMaterial(c), x, y + h / 2, z));
      g.add(mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, 0.06, 10), plainMaterial(c), x, y + h - 0.02, z));
      g.add(mesh(new THREE.CylinderGeometry(rad * 1.01, rad * 1.01, 0.05, 10), plainMaterial(band), x, y + h * 0.45, z));
      if (i === 0) lastTop = h;
    });
    g.add(contact(r.w * 1.1, r.h * 1.1));
    return g;
  },

  /** Level 4 "coat_rack" (hide spot): long coats on a rack, with room underneath to crouch among them. */
  coat_rack: (r) => {
    const g = new THREE.Group();
    const wood = woodMaterial("walnut");
    const zEnd = r.h / 2 - 0.1;
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(0.06, 1.95, 0.06), wood, 0, 0.975, s * zEnd));
      g.add(mesh(new THREE.BoxGeometry(0.5, 0.05, 0.06), wood, 0, 0.03, s * zEnd));
    }
    g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, r.h - 0.2, 6), metalMaterial(), 0, 1.9, 0));
    (g.children.at(-1) as THREE.Mesh).rotation.x = Math.PI / 2;
    // Long coats, hanging well clear of the floor so you can see who's hiding.
    const coats: Array<[number, number, number]> = [[-0.62, 0xb9895a, 1.25], [-0.18, 0x6b5b95, 1.3], [0.28, 0x4a6fd1, 1.2], [0.72, 0xc4504a, 1.15]];
    for (const [z, c, len] of coats) {
      const coat = mesh(new THREE.CylinderGeometry(0.12, 0.28, len, 6), plainMaterial(c), 0, 1.86 - len / 2, z);
      coat.scale.z = 0.5;
      coat.rotation.y = Math.PI / 2;
      g.add(coat, mesh(new THREE.SphereGeometry(0.1, 6, 4), plainMaterial(c), 0, 1.83, z));
      g.add(mesh(new THREE.TorusGeometry(0.04, 0.008, 3, 6, Math.PI), metalMaterial(), 0, 1.93, z));
    }
    g.add(contact(r.w * 1.0, r.h * 1.05));
    return g;
  },

  /** Level 4 "filing_boxes": cardboard archive boxes of old recipes, stacked and bulging. */
  filing_boxes: (r) => {
    const g = new THREE.Group();
    const kraft = [0xc9a074, 0xbf9566, 0xd1aa7e];
    const label = new THREE.MeshLambertMaterial({ map: recipeLabel() });
    const stack: Array<[number, number, number, number]> = [
      // x, y, z, rotation
      [-0.45, 0, -0.42, 0.05], [0.45, 0, -0.45, -0.04], [-0.45, 0, 0.45, -0.06], [0.42, 0, 0.42, 0.08],
      [-0.4, 0.42, -0.4, 0.15], [0.45, 0.42, 0.05, -0.1], [-0.2, 0.84, -0.3, 0.3],
    ];
    stack.forEach(([x, y, z, rot], i) => {
      const box = new THREE.Group();
      box.add(mesh(new THREE.BoxGeometry(0.8, 0.4, 0.62), plainMaterial(kraft[i % 3]), 0, 0.2, 0));
      box.add(mesh(new THREE.BoxGeometry(0.84, 0.08, 0.66), plainMaterial(kraft[(i + 1) % 3]), 0, 0.39, 0));
      box.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 0.01), plainMaterial(0x4a3324), 0, 0.27, 0.315));
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.14), label);
      tag.position.set(0, 0.16, 0.312);
      box.add(tag);
      // Papers poking out of the lid.
      if (i % 3 === 0) box.add(mesh(new THREE.BoxGeometry(0.4, 0.01, 0.3), plainMaterial(0xf3e7cf), 0.1, 0.44, 0.12));
      box.position.set(x, y, z);
      box.rotation.y = rot;
      g.add(box);
    });
    g.add(contact(r.w * 1.1, r.h * 1.1));
    return g;
  },

  /** Level 4 "desk": the baker's writing desk, with a typewriter, a green banker's lamp and a recipe book. */
  desk: (r) => {
    const g = new THREE.Group();
    const wood = woodMaterial("walnut"), top = 0.8;
    g.add(mesh(new RoundedBoxGeometry(r.w + 0.04, 0.06, r.h - 0.04, 1, 0.02), wood, 0, top, 0));
    // Two drawer pedestals and a modesty panel, so it's solid all the way down.
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(0.62, top - 0.03, r.h - 0.2), woodMaterial("oak"), s * (r.w / 2 - 0.36), (top - 0.03) / 2, 0));
      for (const face of [-1, 1]) {
        for (const y of [0.18, 0.43, 0.66]) {
          g.add(mesh(new THREE.BoxGeometry(0.5, 0.2, 0.03), wood, s * (r.w / 2 - 0.36), y, face * (r.h / 2 - 0.095)));
          g.add(mesh(new THREE.SphereGeometry(0.025, 6, 4), plainMaterial(PALETTE_GOLD), s * (r.w / 2 - 0.36), y, face * (r.h / 2 - 0.07)));
        }
      }
    }
    g.add(mesh(new THREE.BoxGeometry(r.w - 1.3, top - 0.25, 0.05), woodMaterial("oak"), 0, (top - 0.25) / 2 + 0.2, 0));
    const t = top + 0.03;
    // The typewriter, a sheet of paper in it.
    const tw = new THREE.Group();
    tw.add(mesh(new RoundedBoxGeometry(0.46, 0.14, 0.36, 1, 0.04), plainMaterial(0x9fd8c4), 0, 0.07, 0));
    const keys = mesh(new THREE.BoxGeometry(0.42, 0.05, 0.16), plainMaterial(0x7fbfab), 0, 0.12, 0.1);
    keys.rotation.x = 0.35;
    tw.add(keys);
    for (let i = 0; i < 12; i++) tw.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 5), plainMaterial(CREAM), -0.16 + (i % 6) * 0.065, 0.16 - Math.floor(i / 6) * 0.03, 0.08 + Math.floor(i / 6) * 0.06));
    const roller = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), plainMaterial(0x2b1d16), 0, 0.16, -0.12);
    roller.rotation.z = Math.PI / 2;
    tw.add(roller, mesh(new THREE.BoxGeometry(0.26, 0.24, 0.005), plainMaterial(CREAM), 0, 0.3, -0.13));
    tw.position.set(-0.25, t, 0.1);
    tw.rotation.y = 0.15;
    g.add(tw);
    // A green banker's lamp.
    const lamp = new THREE.Group();
    lamp.add(mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.03, 8), plainMaterial(PALETTE_GOLD), 0, 0.015, 0));
    lamp.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 5), plainMaterial(PALETTE_GOLD), 0, 0.17, 0));
    const shade = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.32, 8, 1, false, 0, Math.PI), plainMaterial(0x3f7a45), 0, 0.34, 0);
    shade.rotation.set(0, 0, Math.PI / 2);
    lamp.add(shade, mesh(new THREE.BoxGeometry(0.28, 0.02, 0.1), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), 0, 0.31, 0));
    lamp.position.set(0.55, t, -0.4);
    g.add(lamp);
    // An open recipe book, a stack of recipe cards, an inkwell with a quill, a mug of pencils.
    for (const s of [-1, 1]) {
      const page = mesh(new THREE.BoxGeometry(0.22, 0.02, 0.3), plainMaterial(CREAM), 0.45 + s * 0.11, t + 0.01, 0.35);
      page.rotation.z = s * 0.08;
      g.add(page);
    }
    g.add(mesh(new THREE.BoxGeometry(0.46, 0.015, 0.32), plainMaterial(0x8e3b46), 0.45, t, 0.35));
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(0.2, 0.012, 0.13), plainMaterial(i % 2 ? CREAM : 0xf2b8c0), -0.62 + i * 0.01, t + 0.006 + i * 0.012, -0.45 + i * 0.01));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.06, 7), plainMaterial(0x2b1d16), -0.05, t + 0.03, -0.42));
    const quill = mesh(new THREE.SphereGeometry(1, 6, 4).scale(0.02, 0.16, 0.05), plainMaterial(CREAM), -0.02, t + 0.17, -0.42);
    quill.rotation.z = -0.4;
    g.add(quill);
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.1, 8), plainMaterial(0xe9ac9c), 0.15, t + 0.05, -0.45));
    for (let i = 0; i < 3; i++) {
      const pencil = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 4), plainMaterial([0xf2c14e, 0x4a6fd1, 0xd9534f][i]), 0.15 + (i - 1) * 0.015, t + 0.15, -0.45);
      pencil.rotation.z = (i - 1) * 0.2;
      g.add(pencil);
    }
    g.add(contact(r.w * 1.15, r.h * 1.15));
    return g;
  },

  /** Level 4 "desk_chair" (hide spot): a leather wingback desk chair and its footstool, both with room underneath. */
  desk_chair: (r) => {
    const g = new THREE.Group();
    const leather = plainMaterial(0x7a3b2e), wood = woodMaterial("walnut"), s = HIDE_TOP;
    const zc = -r.h / 4; // the chair on the north tile, the footstool on the south one
    g.add(mesh(new RoundedBoxGeometry(r.w - 0.18, 0.12, 0.8, 1, 0.04), leather, 0, s + 0.03, zc));
    const back = mesh(new RoundedBoxGeometry(r.w - 0.18, 0.95, 0.14, 1, 0.05), leather, 0, s + 0.5, zc - 0.36);
    back.rotation.x = -0.12;
    g.add(back);
    for (const sx of [-1, 1]) {
      g.add(mesh(new RoundedBoxGeometry(0.12, 0.28, 0.7, 1, 0.04), leather, sx * (r.w / 2 - 0.15), s + 0.18, zc));
      g.add(mesh(new RoundedBoxGeometry(0.1, 0.4, 0.22, 1, 0.04), leather, sx * (r.w / 2 - 0.16), s + 0.85, zc - 0.3));
    }
    // A swivel post on a five-point base.
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, s - 0.05, 6), metalMaterial(), 0, s / 2, zc));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leg = mesh(new THREE.BoxGeometry(0.34, 0.04, 0.05), wood, Math.cos(a) * 0.17, 0.06, zc + Math.sin(a) * 0.17);
      leg.rotation.y = -a;
      g.add(leg, mesh(new THREE.SphereGeometry(0.03, 5, 4), plainMaterial(0x2b1d16), Math.cos(a) * 0.33, 0.03, zc + Math.sin(a) * 0.33));
    }
    // The footstool.
    const fz = r.h / 4 + 0.05;
    g.add(mesh(new RoundedBoxGeometry(r.w - 0.3, 0.16, 0.6, 1, 0.05), leather, 0, s, fz));
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.add(mesh(new THREE.CylinderGeometry(0.025, 0.02, s - 0.08, 5), wood, sx * (r.w / 2 - 0.22), (s - 0.08) / 2, fz + sz * 0.22));
    }
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.02, 5, 4), plainMaterial(0x4f241c), -0.2 + i * 0.2, s + 0.085, fz));
    g.add(contact(r.w * 1.0, r.h * 1.0));
    return g;
  },

  /** Level 4 "armchair": a big plum wingback armchair with a knitted throw and a cushion. */
  armchair: (r) => {
    const g = new THREE.Group();
    const cloth = plainMaterial(0x8e3b46), wood = woodMaterial("walnut");
    const w = r.w - 0.14, d = r.h - 0.14;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 6), wood, sx * (w / 2 - 0.12), 0.07, sz * (d / 2 - 0.12)));
    g.add(mesh(new RoundedBoxGeometry(w, 0.42, d, 2, 0.1), cloth, 0, 0.35, 0));
    g.add(mesh(new RoundedBoxGeometry(w - 0.5, 0.18, d - 0.45, 2, 0.08), plainMaterial(0xa34a56), 0, 0.62, 0.12));
    // The tall back (on the south side, so the chair faces the desk) with wings.
    g.add(mesh(new RoundedBoxGeometry(w, 1.25, 0.32, 2, 0.12), cloth, 0, 0.98, d / 2 - 0.16));
    for (const sx of [-1, 1]) {
      g.add(mesh(new RoundedBoxGeometry(0.28, 0.5, d - 0.3, 2, 0.1), cloth, sx * (w / 2 - 0.14), 0.75, 0.05));
      g.add(mesh(new RoundedBoxGeometry(0.22, 0.55, 0.45, 2, 0.08), cloth, sx * (w / 2 - 0.12), 1.3, d / 2 - 0.4));
    }
    // A knitted throw over one arm, and a round cushion.
    const throwBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, d - 0.2), ginghamMaterial());
    throwBlanket.position.set(w / 2 - 0.14, 1.02, 0.05);
    g.add(throwBlanket);
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), plainMaterial(0xf2c14e), -0.1, 0.92, d / 2 - 0.42));
    (g.children.at(-1) as THREE.Mesh).rotation.x = 1.2;
    g.add(contact(r.w * 1.1, r.h * 1.1));
    return g;
  },

  // -------------------------------------------------------------------------
  // Level 3: the bakery shop, closed for the night.
  // -------------------------------------------------------------------------

  /** Level 3 "bread_rack": tall bread shelves against the back wall, full of loaves, baguettes and croissants. */
  bread_rack: (r) => {
    const g = new THREE.Group();
    // Painted cream with a mint back, so the golden bread stands out.
    const wood = plainMaterial(CREAM), h = 2.3;
    const back = -r.h / 2 + 0.05;
    g.add(mesh(new THREE.BoxGeometry(r.w - 0.06, h, 0.06), plainMaterial(MINT), 0, h / 2, back));
    for (const x of [-r.w / 2 + 0.05, -1, 1, r.w / 2 - 0.05]) g.add(mesh(new THREE.BoxGeometry(0.08, h, r.h - 0.12), wood, x, h / 2, 0));
    const shelves = [0.06, 0.62, 1.17, 1.72];
    for (const y of shelves) g.add(mesh(new THREE.BoxGeometry(r.w - 0.08, 0.05, r.h - 0.14), wood, 0, y, 0));
    // Little cream price tags along the shelf fronts.
    for (const y of shelves.slice(1)) {
      for (const x of [-2.2, -0.5, 1.3, 2.4]) g.add(mesh(new THREE.BoxGeometry(0.16, 0.08, 0.01), plainMaterial(CREAM), x, y - 0.06, r.h / 2 - 0.06));
    }
    // Bottom: wicker baskets of round loaves.
    for (const x of [-2.0, 0, 2.0]) {
      g.add(mesh(new THREE.CylinderGeometry(0.45, 0.38, 0.3, 9, 1, true), wickerMaterial(), x, 0.24, 0.02));
      for (const dx of [-0.18, 0.12]) g.add(mesh(ellipsoid(0.17, 0.1, 0.15, 8), breadMaterial(), x + dx, 0.38, 0.02 + dx * 0.3));
    }
    // Second shelf: croissants in rows.
    for (let x = -2.6; x <= 2.6; x += 0.32) { const c = croissant(); c.position.set(x, 0.66, -0.05 + (Math.round(x * 3) % 2) * 0.12); g.add(c); }
    // Third shelf: loaves lying side by side.
    for (let x = -2.6; x <= 2.6; x += 0.42) g.add(mesh(ellipsoid(0.18, 0.09, 0.11, 8), breadMaterial(), x, 1.27, 0));
    // Top shelf: baguettes standing in baskets.
    for (const x of [-2.0, 0, 2.0]) {
      g.add(mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.24, 8, 1, true), wickerMaterial(), x, 1.86, 0));
      for (let i = 0; i < 4; i++) {
        const b = mesh(new THREE.CapsuleGeometry(0.04, 0.55, 2, 6), breadMaterial(), x - 0.09 + i * 0.06, 2.0, (i % 2) * 0.06 - 0.03);
        b.rotation.z = (i - 1.5) * 0.12;
        g.add(b);
      }
    }
    // A sign on top.
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), new THREE.MeshLambertMaterial({ map: chalkTexture([["fresh bread", 54]], 256, 80) }));
    sign.position.set(0, h - 0.18, back + 0.07);
    g.add(sign, mesh(new THREE.BoxGeometry(1.2, 0.42, 0.04), woodMaterial("walnut"), 0, h - 0.18, back + 0.04));
    return g;
  },

  /** Level 3 "display_counter": the big pastel counter, a glass case full of cakes, the till and a cake under a dome. */
  display_counter: (r) => {
    const g = new THREE.Group();
    const pink = plainMaterial(0xe9ac9c), cream = plainMaterial(CREAM), top = 0.95;
    g.add(mesh(new THREE.BoxGeometry(r.w - 0.2, 0.1, r.h - 0.2), cream, 0, 0.05, 0));
    g.add(mesh(new THREE.BoxGeometry(r.w - 0.1, top - 0.15, r.h - 0.1), pink, 0, 0.1 + (top - 0.15) / 2, 0));
    // Cream panels on the long sides and ends.
    for (const side of [-1, 1]) {
      for (let x = -r.w / 2 + 0.6; x < r.w / 2 - 0.3; x += 1) g.add(mesh(new THREE.BoxGeometry(0.8, 0.5, 0.03), cream, x + 0.0, 0.5, side * (r.h / 2 - 0.035)));
      for (let z = -r.h / 2 + 0.6; z < r.h / 2 - 0.3; z += 1) g.add(mesh(new THREE.BoxGeometry(0.03, 0.5, 0.8), cream, side * (r.w / 2 - 0.035), 0.5, z));
    }
    g.add(mesh(new RoundedBoxGeometry(r.w + 0.04, 0.07, r.h + 0.04, 1, 0.02), plainMaterial(0xe6ddd0), 0, top + 0.035, 0));
    const t = top + 0.07;
    // The glass case along the room side (south), with a shelf: cakes below, little treats above.
    const cw = r.w - 0.8, cd = 1.5, ch = 0.6, cz = r.h / 2 - 0.95;
    const glass = new THREE.MeshLambertMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    const box = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), glass);
    box.position.set(0, t + ch / 2, cz);
    box.renderOrder = 3;
    g.add(box);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(new THREE.BoxGeometry(0.05, ch, 0.05), cream, sx * cw / 2, t + ch / 2, cz + sz * cd / 2));
    g.add(mesh(new THREE.BoxGeometry(cw, 0.03, cd - 0.1), new THREE.MeshLambertMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.35 }), 0, t + 0.3, cz));
    const cakes = [STRAWBERRY, CHOCOLATE, LEMON, MINT, STRAWBERRY, CHOCOLATE];
    cakes.forEach((c, i) => {
      const x = -cw / 2 + 0.5 + i * ((cw - 1.0) / 5);
      const k = layerCake(c, 0.19, 0.2);
      k.position.set(x, t, cz + 0.12);
      g.add(k);
      // A little price card in front of each cake.
      const card = mesh(new THREE.BoxGeometry(0.14, 0.09, 0.01), plainMaterial(CREAM), x, t + 0.05, cz + 0.42);
      card.rotation.x = -0.4;
      g.add(card);
    });
    // The case lights were left on: a warm glowing strip along the top of the glass.
    const glow = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
    g.add(mesh(new THREE.BoxGeometry(cw - 0.1, 0.025, 0.04), glow, 0, t + ch - 0.03, cz + cd / 2 - 0.06));
    g.add(mesh(new THREE.BoxGeometry(cw - 0.1, 0.025, 0.04), glow, 0, t + ch - 0.03, cz - cd / 2 + 0.06));
    const treats: Array<() => THREE.Object3D> = [
      () => cupcake(STRAWBERRY), () => doughnut(STRAWBERRY), () => croissant(), () => cupcake(MINT), () => doughnut(CHOCOLATE),
      () => cupcake(LEMON), () => croissant(), () => doughnut(MINT), () => cupcake(CHOCOLATE), () => croissant(),
    ];
    treats.forEach((make, i) => { const o = make(); o.position.set(-cw / 2 + 0.3 + i * ((cw - 0.6) / 9), t + 0.315, cz + 0.25); g.add(o); });
    [STRAWBERRY, MINT, LEMON, 0xc9b3e6, STRAWBERRY, MINT, LEMON, 0xc9b3e6, STRAWBERRY, MINT, LEMON, 0xc9b3e6].forEach((c, i) => {
      const m = macaron(c);
      m.position.set(-cw / 2 + 0.3 + i * ((cw - 0.6) / 11), t + 0.315, cz - 0.35);
      g.add(m);
    });
    // The back half of the top: the till, a bell, a tip jar, a cake under a glass dome, paper bags and flowers.
    const bz = -r.h / 2 + 0.85;
    const till = new THREE.Group();
    till.add(mesh(new THREE.BoxGeometry(0.62, 0.22, 0.5), plainMaterial(MINT), 0, 0.11, 0));
    const keys = mesh(new THREE.BoxGeometry(0.6, 0.06, 0.3), plainMaterial(0x7fbfab), 0, 0.27, 0.06);
    keys.rotation.x = 0.45;
    till.add(keys);
    for (let i = 0; i < 8; i++) till.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 6), cream, -0.21 + (i % 4) * 0.14, 0.31 - Math.floor(i / 4) * 0.05, 0.02 + Math.floor(i / 4) * 0.1));
    till.add(mesh(new THREE.BoxGeometry(0.3, 0.16, 0.06), plainMaterial(0xf2c14e), 0, 0.42, -0.15));
    till.add(mesh(new THREE.BoxGeometry(0.56, 0.08, 0.04), plainMaterial(0xe9ac9c), 0, 0.06, 0.26));
    till.position.set(r.w / 2 - 1.1, t, bz);
    till.rotation.y = Math.PI;
    g.add(till);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8, 1, true), glass);
    tip.position.set(r.w / 2 - 2.5, t + 0.11, bz - 0.15);
    g.add(tip);
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 6), plainMaterial(0xe8b923), r.w / 2 - 2.5 + (i - 2) * 0.03, t + 0.01 + i * 0.013, bz - 0.15));
    // The cake of the day on a stand, under a glass dome.
    const sx = -1.2;
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.2, 8), cream, sx, t + 0.1, bz));
    g.add(mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.03, 10), cream, sx, t + 0.21, bz));
    const big = layerCake(STRAWBERRY, 0.22, 0.24);
    big.position.set(sx, t + 0.225, bz);
    g.add(big);
    const top2 = layerCake(CREAM, 0.14, 0.14);
    top2.position.set(sx, t + 0.475, bz);
    g.add(top2);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.6, 1), glass);
    dome.position.set(sx, t + 0.22, bz);
    dome.renderOrder = 3;
    g.add(dome, mesh(new THREE.SphereGeometry(0.04, 6, 4), cream, sx, t + 0.78, bz));
    // Paper bags and a little jug of flowers.
    for (const [x, rot] of [[-2.9, 0.2], [-2.6, -0.3]] as const) {
      const bag = mesh(new THREE.BoxGeometry(0.22, 0.3, 0.14), plainMaterial(0xd6c09a), x, t + 0.15, bz + 0.1);
      bag.rotation.y = rot;
      g.add(bag);
    }
    const jug = vase(0xf3e7cf);
    jug.position.set(0.4, t, bz - 0.1);
    g.add(jug);
    g.add(contact(r.w * 1.05, r.h * 1.15));
    return g;
  },

  /** Level 3 "display_counter_extra" (the 2x2 touching the counter): flour sacks for tomorrow's baking. */
  display_counter_extra: (r, rand) => {
    const g = new THREE.Group();
    const s1 = sack(r.w * 0.85, rand); s1.position.set(0, 0, -r.h * 0.22);
    const s2 = sack(r.w * 0.85, rand); s2.position.set(0, 0, r.h * 0.22);
    const s3 = sack(r.w * 0.7, rand); s3.position.set(0.05, 0.34, 0);
    s3.rotation.y += 0.5;
    g.add(s1, s2, s3);
    const scoop = mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.12, 7, 1, true), metalMaterial(), 0.3, 0.75, 0.1);
    scoop.rotation.z = 1.2;
    g.add(scoop, contact(r.w * 1.15, r.h * 1.15));
    return g;
  },

  /** Level 3 "cake_boxes": a wobbly tower of cake boxes tied with ribbons, a bow on top. */
  cake_boxes: (r) => {
    const g = new THREE.Group();
    const stack: Array<[number, number, number, number, number, number]> = [
      // w, h, d, colour, ribbon, rotation
      [1.35, 0.42, 1.25, 0xf2b8c0, CREAM, 0.05],
      [1.05, 0.38, 1.0, MINT, 0xe9ac9c, -0.12],
      [0.85, 0.34, 0.8, CREAM, 0xd9534f, 0.15],
      [0.55, 0.3, 0.55, 0xf2b8c0, 0x4a6fd1, -0.08],
    ];
    let y = 0;
    stack.forEach(([w, h, d, c, rib, rot], i) => {
      const b = cakeBox(w, h, d, c, rib, i === stack.length - 1);
      b.position.set((i % 2 ? 0.05 : -0.04), y, (i % 2 ? -0.03 : 0.04));
      b.rotation.y = rot;
      g.add(b);
      y += h;
    });
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 3 "cafe_table" (hide spot): a round café table with a gingham cloth, tea for two and a slice of cake. */
  cafe_table: (r) => {
    const g = new THREE.Group();
    const R = Math.min(r.w, r.h) / 2 - 0.12, s = HIDE_TOP;
    g.add(mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.05, 10), woodMaterial("walnut"), 0, 0.025, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, s, 7), woodMaterial("walnut"), 0, s / 2, 0));
    g.add(mesh(new THREE.CylinderGeometry(R, R, 0.04, 14), woodMaterial("oak"), 0, s, 0));
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.07, 0.16, 14, 1, true), ginghamMaterial(THREE.DoubleSide));
    cloth.position.y = s - 0.06;
    const clothTop = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.01, 14), ginghamMaterial());
    clothTop.position.y = s + 0.025;
    g.add(cloth, clothTop);
    const t = s + 0.03;
    // A teapot.
    const pot = new THREE.Group();
    pot.add(mesh(ellipsoid(0.13, 0.11, 0.13, 8), plainMaterial(MINT), 0, 0.11, 0));
    const spout = mesh(new THREE.ConeGeometry(0.03, 0.14, 5), plainMaterial(MINT), 0.15, 0.14, 0);
    spout.rotation.z = -0.9;
    const handle = mesh(new THREE.TorusGeometry(0.06, 0.015, 4, 8, Math.PI * 1.3), plainMaterial(MINT), -0.13, 0.12, 0);
    handle.rotation.z = Math.PI * 0.35;
    pot.add(spout, handle, mesh(new THREE.SphereGeometry(0.025, 5, 4), plainMaterial(CREAM), 0, 0.225, 0));
    pot.position.set(-0.15, t, -0.1);
    g.add(pot);
    for (const [x, z] of [[0.25, -0.25], [0.2, 0.3]] as const) {
      g.add(mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.01, 9), plainMaterial(CREAM), x, t + 0.005, z));
      g.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.07, 8), plainMaterial(0xf2b8c0), x, t + 0.045, z));
    }
    const slice = cakeSlice(STRAWBERRY);
    slice.position.set(-0.25, t, 0.3);
    g.add(slice);
    const bud = vase(0xe9ac9c);
    bud.scale.setScalar(0.6);
    bud.position.set(0.05, t, 0.05);
    g.add(bud, contact(r.w * 0.95, r.h * 0.95));
    return g;
  },

  /** Level 3 "dessert_trolley" (hide spot): a little cake trolley on wheels, with a tiered cake stand on top. */
  dessert_trolley: (r) => {
    const g = new THREE.Group();
    const s = HIDE_TOP, legs = plainMaterial(MINT);
    g.add(mesh(new RoundedBoxGeometry(r.w - 0.16, 0.05, r.h - 0.16, 1, 0.02), woodMaterial("oak"), 0, s, 0));
    for (const side of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(r.w - 0.16, 0.06, 0.03), legs, 0, s + 0.05, side * (r.h / 2 - 0.09)));
      g.add(mesh(new THREE.BoxGeometry(0.03, 0.06, r.h - 0.16), legs, side * (r.w / 2 - 0.09), s + 0.05, 0));
    }
    const lx = r.w / 2 - 0.12, lz = r.h / 2 - 0.12;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, s - 0.06, 5), legs, sx * lx, s / 2 + 0.03, sz * lz));
      const wheel = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8), plainMaterial(0x2b1d16), sx * lx, 0.05, sz * lz);
      wheel.rotation.z = Math.PI / 2;
      g.add(wheel);
    }
    // Push handle at the north end.
    const bar = mesh(new THREE.TorusGeometry(r.w / 2 - 0.12, 0.02, 4, 10, Math.PI), legs, 0, s + 0.05, -lz - 0.03);
    g.add(bar);
    // A three-tier cake stand with cupcakes and macarons, and a lemon tart.
    const t = s + 0.03;
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 5), plainMaterial(0xe8b923), 0, t + 0.31, 0.25));
    [[0.3, 0.02, 4, true], [0.22, 0.24, 3, false], [0.15, 0.44, 2, true]].forEach(([rad, y, n, cups]) => {
      g.add(mesh(new THREE.CylinderGeometry(rad as number, (rad as number) - 0.02, 0.015, 10), plainMaterial(CREAM), 0, t + (y as number), 0.25));
      for (let i = 0; i < (n as number); i++) {
        const a = (i / (n as number)) * Math.PI * 2;
        const o = cups ? cupcake([STRAWBERRY, MINT, LEMON, CHOCOLATE][i % 4]) : macaron([STRAWBERRY, MINT, 0xc9b3e6][i % 3]);
        o.position.set(Math.cos(a) * (rad as number) * 0.6, t + (y as number) + 0.01, 0.25 + Math.sin(a) * (rad as number) * 0.6);
        g.add(o);
      }
    });
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.05, 10), plainMaterial(PASTRY), 0, t + 0.025, -0.45));
    g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 10), plainMaterial(LEMON), 0, t + 0.05, -0.45));
    g.add(contact(r.w * 1.1, r.h * 1.05));
    return g;
  },

  /** Level 3 "window_table" (hide spot): the long table by the shop window, cake plates and flowers on a striped cloth. */
  window_table: (r) => {
    const g = tableFrame(r, HIDE_TOP, woodMaterial("oak"));
    const t = HIDE_TOP + 0.045;
    // A striped runner: pink and cream stripes across the table.
    for (let x = -r.w / 2 + 0.25; x < r.w / 2 - 0.1; x += 0.2) {
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.01, r.h * 0.5), plainMaterial(Math.round((x + 5) * 5) % 2 ? 0xf2b8c0 : CREAM), x, t, 0));
    }
    for (const [x, c] of [[-0.9, STRAWBERRY], [0.0, CHOCOLATE], [0.9, LEMON]] as const) {
      const sl = cakeSlice(c);
      sl.position.set(x, t + 0.005, (x === 0 ? -0.2 : 0.25));
      g.add(sl);
    }
    const jug = vase(0x9fd8c4);
    jug.position.set(0.45, t, 0.2);
    g.add(jug);
    g.add(contact(r.w * 1.05, r.h * 1.05));
    return g;
  },

  /** Level 3 "a_frame_sign": a chalk A-frame board ("HONEY BUNS!") by the door. */
  a_frame_sign: () => {
    const g = new THREE.Group();
    const board = chalkTexture([["HONEY", 46], ["BUNS!", 46], ["today only", 28], ["(sorry cat)", 24]]);
    for (const side of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.add(mesh(new THREE.BoxGeometry(0.68, 1.05, 0.04), woodMaterial("walnut"), 0, -0.52, 0));
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.92), new THREE.MeshLambertMaterial({ map: board }));
      // Each leaf's chalk face looks outward (the back leaf's bottom swings to -z).
      face.position.set(0, -0.52, -side * 0.022);
      if (side > 0) face.rotation.y = Math.PI;
      leaf.add(face);
      leaf.position.set(0, 1.05, 0);
      leaf.rotation.x = side * 0.28;
      g.add(leaf);
    }
    g.add(contact(0.9, 0.9));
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
  const g = mergeByMaterial(builder(r, rand));
  g.position.set(r.x + r.w / 2, 0, r.y + r.h / 2);
  g.name = name ?? (hide ? "hide-spot" : "furniture");
  return g;
}


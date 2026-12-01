// Set dressing that doesn't affect play: things on the walls (shelves, a
// window, a chalkboard, aprons on hooks) and small touches on the floor (Sir
// Crumbs's cushion). It never covers a walkable tile with anything that looks
// solid, so what you see still matches where you can walk.
// Things hung on a wall carry userData.wall (a WallFace), so they hide when the
// third-person camera cuts that wall away.

import * as THREE from "three";
import type { WallFace } from "../render/ThirdPersonCamera";
import { photoTexture } from "./Furniture";
import type { Grid, LevelDef } from "@snikisnak/shared";
import {
  breadMaterial, flat, ginghamMaterial, glowMaterial, metalMaterial, plainMaterial, woodMaterial,
} from "../render/materials";

/** Mark an object as hung on a wall face. */
function onWall<T extends THREE.Object3D>(o: T, wall: WallFace): T {
  o.userData.wall = wall;
  return o;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/** See-through glass for jars (cheap: just transparent, no refraction). */
const glass = (color: number): THREE.MeshLambertMaterial =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, transparent: true, opacity: 0.45 });

/** A wall shelf along the north wall's inside face, with things on it. */
function shelf(x0: number, x1: number, y: number, z: number, items: (x: number) => THREE.Object3D | null): THREE.Group {
  const g = new THREE.Group();
  const w = x1 - x0;
  g.add(mesh(new THREE.BoxGeometry(w, 0.06, 0.32), woodMaterial("walnut"), x0 + w / 2, y, z + 0.16));
  for (const bx of [x0 + 0.2, x1 - 0.2]) {
    const bracket = mesh(new THREE.BoxGeometry(0.05, 0.22, 0.05), metalMaterial(), bx, y - 0.13, z + 0.1);
    g.add(bracket);
  }
  for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.42) {
    const item = items(x);
    if (item) { item.position.x = x; item.position.y += y + 0.03; item.position.z += z + 0.16; g.add(item); }
  }
  return g;
}

function jar(color: number, h: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, h, 8), glass(color), 0, h / 2, 0, false));
  g.add(mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 8), plainMaterial(0xc8843f, 0.5), 0, h + 0.02, 0));
  // Something inside: jam, honey, sugar.
  g.add(mesh(new THREE.CylinderGeometry(0.095, 0.095, h * 0.7, 8), plainMaterial(color, 0.6), 0, h * 0.36, 0, false));
  return g;
}

function canister(label: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 8), plainMaterial(0xefe6d2, 0.45), 0, 0.17, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.04, 8), metalMaterial(), 0, 0.36, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.133, 0.133, 0.08, 8, 1, true), plainMaterial(label, 0.6), 0, 0.17, 0, false));
  return g;
}

function loaf(): THREE.Mesh {
  const m = mesh(new THREE.SphereGeometry(1, 8, 5).scale(0.18, 0.09, 0.11), breadMaterial());
  m.position.y = 0.08;
  return m;
}

/** A moonlit window in the north wall, with gingham curtains. */
function windowOnNorth(cx: number, width: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const y0 = 1.35, h = 1.3;
  const pane = mesh(new THREE.PlaneGeometry(width, h), glowMaterial(0x6f86c9), cx, y0 + h / 2, z + 0.005, false);
  g.add(pane);
  // Stars and a slice of moon behind the glass.
  const moon = mesh(new THREE.CircleGeometry(0.16, 10), glowMaterial(0xf3e7cf), cx + width * 0.25, y0 + h * 0.72, z + 0.01, false);
  g.add(moon);
  const frame = woodMaterial("painted");
  const bar = (w: number, hh: number, x: number, y: number): void => { g.add(mesh(new THREE.BoxGeometry(w, hh, 0.08), frame, x, y, z + 0.04)); };
  bar(width + 0.16, 0.08, cx, y0);
  bar(width + 0.16, 0.08, cx, y0 + h);
  bar(0.08, h, cx - width / 2, y0 + h / 2);
  bar(0.08, h, cx + width / 2, y0 + h / 2);
  bar(0.05, h, cx, y0 + h / 2);
  bar(width, 0.05, cx, y0 + h / 2);
  g.add(mesh(new THREE.BoxGeometry(width + 0.3, 0.06, 0.22), frame, cx, y0 - 0.04, z + 0.1)); // sill
  for (const side of [-1, 1]) {
    const curtain = mesh(new THREE.PlaneGeometry(0.42, h + 0.25, 6, 1), ginghamMaterial(THREE.DoubleSide), cx + side * (width / 2 + 0.12), y0 + h / 2 + 0.05, z + 0.12, false);
    // Gentle folds.
    const pos = curtain.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 22) * 0.025);
    curtain.geometry.computeVertexNormals();
    g.add(curtain);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, width + 1.2, 5), metalMaterial(), cx, y0 + h + 0.2, z + 0.13));
  (g.children.at(-1) as THREE.Mesh).rotation.z = Math.PI / 2;
  return g;
}

/** A chalkboard menu on the wall. */
function chalkboard(cx: number, z: number): THREE.Group {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 192;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#26302a";
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = "rgba(243,231,207,0.9)";
  ctx.textAlign = "center";
  ctx.font = "34px 'Caveat Brush', cursive";
  ctx.fillText("Today's bakes", 128, 44);
  ctx.font = "24px 'Caveat Brush', cursive";
  ctx.fillText("croissants .... sold out", 128, 92);
  ctx.fillText("honey buns ....... 2c", 128, 126);
  ctx.fillText("NO CATS IN THE FLOUR", 128, 168);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.5, 1.1, 0.06), woodMaterial("walnut"), cx, 1.95, z + 0.03));
  g.add(mesh(new THREE.PlaneGeometry(1.36, 0.96), new THREE.MeshLambertMaterial({ map: tex }), cx, 1.95, z + 0.065, false));
  return g;
}

/** Aprons hanging on hooks on the west wall. */
function apronHooks(x: number, z0: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.08, 1.4), woodMaterial("walnut"), x + 0.03, 1.95, z0 + 0.7));
  for (const [dz, color] of [[0.35, 0xf3e7cf], [0.95, 0xd9534f]] as const) {
    const m = flat(color, { side: THREE.DoubleSide });
    const a = mesh(new THREE.PlaneGeometry(0.4, 0.7), m, x + 0.05, 1.55, z0 + dz);
    a.rotation.y = Math.PI / 2;
    g.add(a);
  }
  return g;
}

/** The bakery's back room (Level 1). */
function mudroom(grid: Grid): THREE.Group {
  const g = new THREE.Group();
  const north = 1; // inside face of the north wall
  const northWall: WallFace = { axis: "z", face: north };
  g.add(onWall(shelf(2, 8, 1.55, north, (x) => {
    const k = Math.round(x * 10) % 4;
    return k === 0 ? jar(0xd9534f, 0.24) : k === 1 ? canister(0xd9534f) : k === 2 ? jar(0xf2c14e, 0.3) : canister(0x4a6fd1);
  }), northWall));
  g.add(onWall(shelf(2, 8, 2.25, north, (x) => (Math.round(x * 10) % 3 === 0 ? null : loaf())), northWall));
  g.add(onWall(chalkboard(10.2, north), northWall));
  g.add(onWall(windowOnNorth(14.5, 1.9, north), northWall));
  g.add(onWall(apronHooks(1, 4), { axis: "x", face: 1 }));
  // Sir Crumbs's gingham cushion, between the wicker sides of his bed.
  if (grid.catStart) {
    const cushion = mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.1, 12), ginghamMaterial(), grid.catStart.x + 0.6, 0.05, grid.catStart.y + 0.5);
    cushion.scale.set(1, 1, 1.55);
    g.add(cushion);
  }
  return g;
}

// --- Level 2: the front hallway ---

/** Coat hooks on the north wall: two coats, a scarf and a hat. */
function coatRack(x0: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.2, 0.12, 0.05), woodMaterial("walnut"), x0 + 1.1, 2.05, z + 0.03));
  const hooks = [0.3, 0.85, 1.4, 1.95];
  for (const hx of hooks) g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 5), plainMaterial(0xe8b923), x0 + hx, 2.0, z + 0.1));
  // Coats: long and a bit lumpy, hanging off the first two hooks.
  for (const [hx, c, len] of [[0.3, 0x4a6fd1, 1.0], [0.85, 0xc4504a, 0.85]] as const) {
    const coat = mesh(new THREE.CylinderGeometry(0.12, 0.26, len, 6), plainMaterial(c), x0 + hx, 2.0 - len / 2, z + 0.2);
    coat.scale.z = 0.55;
    g.add(coat, mesh(new THREE.SphereGeometry(0.12, 6, 4), plainMaterial(c), x0 + hx, 1.97, z + 0.15));
  }
  const scarf = mesh(new THREE.BoxGeometry(0.16, 0.9, 0.03), ginghamMaterial(THREE.DoubleSide), x0 + 1.4, 1.55, z + 0.12);
  scarf.rotation.z = 0.05;
  g.add(scarf);
  // A hat on the last hook.
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 8), plainMaterial(0x6b5b95), x0 + 1.95, 2.08, z + 0.16));
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 8), plainMaterial(0x6b5b95), x0 + 1.95, 2.0, z + 0.16));
  return g;
}

/** An oval hall mirror in a walnut frame. */
function hallMirror(cx: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const frame = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 12), woodMaterial("walnut"), cx, 1.75, z + 0.03);
  frame.rotation.x = Math.PI / 2;
  frame.scale.set(1, 1, 1.45);
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xb9c7d6 });
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.43, 12), glassMat);
  glass.scale.set(1, 1.45, 1);
  glass.position.set(cx, 1.75, z + 0.058);
  g.add(frame, glass);
  // Two shine streaks.
  const shine = new THREE.MeshBasicMaterial({ color: 0xf3e7cf });
  for (const [dx, h] of [[-0.12, 0.5], [0.02, 0.3]] as const) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.05, h), shine);
    s.position.set(cx + dx, 1.85, z + 0.06);
    s.rotation.z = -0.5;
    g.add(s);
  }
  return g;
}

/** A cluster of family photos hung on a wall (built facing +Z at z). */
function wallPhotos(cx: number, z: number): THREE.Group {
  const g = new THREE.Group();
  [[-0.5, 1.75, 0.5, 0.4], [0.15, 1.95, 0.42, 0.55], [0.7, 1.6, 0.36, 0.3], [0.05, 1.45, 0.3, 0.24]].forEach(([dx, y, w, h], i) => {
    g.add(mesh(new THREE.BoxGeometry(w, h, 0.04), woodMaterial(i % 2 ? "oak" : "walnut"), cx + dx, y, z + 0.02));
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), new THREE.MeshLambertMaterial({ map: photoTexture(i) }));
    pic.position.set(cx + dx, y, z + 0.045);
    g.add(pic);
  });
  return g;
}

/** A round wall clock (it says ten to midnight, of course). */
function wallClock(cx: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const rim = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 12), woodMaterial("walnut"), cx, y, z + 0.04);
  rim.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.27, 12), plainMaterial(0xf3e7cf));
  face.position.set(cx, y, z + 0.078);
  g.add(rim, face);
  const ink = plainMaterial(0x2b1d16);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(mesh(new THREE.BoxGeometry(0.02, i % 3 ? 0.03 : 0.06, 0.01), ink, cx + Math.sin(a) * 0.22, y + Math.cos(a) * 0.22, z + 0.085, false));
    (g.children.at(-1) as THREE.Mesh).rotation.z = -a;
  }
  const hand = (len: number, a: number, wdt: number): void => {
    const m = mesh(new THREE.BoxGeometry(wdt, len, 0.01), ink, cx + Math.sin(a) * len / 2, y + Math.cos(a) * len / 2, z + 0.09, false);
    m.rotation.z = -a;
    g.add(m);
  };
  hand(0.15, -0.17, 0.03); // hour: just before twelve
  hand(0.22, -1.05, 0.02); // minute: ten to
  return g;
}

/** Key hooks by the front door, with a couple of keys hanging. */
function keyHooks(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.18, 0.04), woodMaterial("painted"), 0, 1.6, 0.02));
  for (const dx of [-0.2, 0, 0.2]) g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 4), plainMaterial(0xe8b923), dx, 1.55, 0.07));
  for (const dx of [-0.2, 0.2]) g.add(mesh(new THREE.BoxGeometry(0.03, 0.12, 0.01), metalMaterial(), dx, 1.46, 0.08));
  return g;
}

/** The family's front hallway (Level 2). */
function hallway(_grid: Grid): THREE.Group {
  const g = new THREE.Group();
  const north: WallFace = { axis: "z", face: 1 };
  g.add(onWall(coatRack(2.0, 1), north));
  g.add(onWall(hallMirror(9.5, 1), north));
  g.add(onWall(wallClock(11.5, 2.4, 1), north));
  g.add(onWall(wallPhotos(16.5, 1), north));
  // On the west wall: more photos, and the moonlit window (the moonlight in the level file is here).
  const westPhotos = wallPhotos(0, 0);
  westPhotos.rotation.y = Math.PI / 2;
  westPhotos.position.set(1, 0, 3.4);
  g.add(onWall(westPhotos, { axis: "x", face: 1 }));
  const win = windowOnNorth(0, 1.9, 0);
  win.rotation.y = Math.PI / 2;
  win.position.set(1, 0, 8.5);
  g.add(onWall(win, { axis: "x", face: 1 }));
  // Key hooks on the east wall, by the front door.
  const keys = keyHooks();
  keys.rotation.y = -Math.PI / 2;
  keys.position.set(21, 0, 5.5);
  g.add(onWall(keys, { axis: "x", face: 21 }));
  return g;
}

const DECOR: Record<string, (grid: Grid) => THREE.Group> = { mudroom, hallway };

export function buildDecor(level: LevelDef, grid: Grid): THREE.Group {
  const g = DECOR[level.key]?.(grid) ?? new THREE.Group();
  g.name = "decor";
  return g;
}

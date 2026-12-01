// Set dressing that doesn't affect play: things on the walls (shelves, a
// window, a chalkboard, aprons on hooks) and small touches on the floor (Sir
// Crumbs's cushion). It never covers a walkable tile with anything that looks
// solid, so what you see still matches where you can walk.
// Things hung on a wall carry userData.wall (a WallFace), so they hide when the
// third-person camera cuts that wall away. Things on the south wall carry
// userData.closeOnly: that wall is only full height in the close-up view.

import * as THREE from "three";
import type { WallFace } from "../render/ThirdPersonCamera";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { bow, cupcake, heart, layerCake, photoTexture } from "./Furniture";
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

// --- Level 3: the bakery shop ---

/** A garland of little paper flags strung along a wall (built along +X at depth z, facing +Z). */
function bunting(x0: number, x1: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const colors = [0xf2a0a8, 0x9fd8c4, 0xf2c14e, 0x8fb0e6, 0xf3e7cf];
  const sagAt = (x: number): number => {
    const span = 3, k = ((x - x0) % span) / span;
    return y - Math.sin(k * Math.PI) * 0.22;
  };
  const pts: THREE.Vector3[] = [];
  for (let x = x0; x <= x1 + 1e-6; x += 0.25) pts.push(new THREE.Vector3(x, sagAt(x), z + 0.06));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.008, 3), plainMaterial(0x2b1d16)));
  // Flags merged by colour, and a warm fairy light between each pair (one mesh for all the bulbs).
  const tri = new THREE.Shape([new THREE.Vector2(-0.11, 0), new THREE.Vector2(0.11, 0), new THREE.Vector2(0, -0.26)]);
  const flags: THREE.BufferGeometry[][] = colors.map(() => []);
  const bulbs: THREE.BufferGeometry[] = [];
  let i = 0;
  for (let x = x0 + 0.2; x < x1; x += 0.36) {
    const geo = new THREE.ShapeGeometry(tri).rotateX(0.12).translate(x, sagAt(x), z + 0.065);
    flags[i++ % colors.length].push(geo);
    if (x + 0.18 < x1) bulbs.push(new THREE.SphereGeometry(0.028, 6, 4).translate(x + 0.18, sagAt(x + 0.18) - 0.04, z + 0.07));
  }
  flags.forEach((list, c) => { if (list.length) g.add(new THREE.Mesh(mergeGeometries(list), flat(colors[c], { side: THREE.DoubleSide }))); });
  if (bulbs.length) g.add(new THREE.Mesh(mergeGeometries(bulbs), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })));
  return g;
}

/** The menu chalkboard. */
function menuBoard(cx: number, z: number): THREE.Group {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 220;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#2f3a33";
  ctx.fillRect(0, 0, 256, 220);
  ctx.fillStyle = "rgba(243,231,207,0.92)";
  ctx.textAlign = "center";
  ctx.font = "40px 'Caveat Brush', cursive";
  ctx.fillText("~ Menu ~", 128, 44);
  ctx.textAlign = "left";
  ctx.font = "24px 'Caveat Brush', cursive";
  const rows: Array<[string, string]> = [["croissant", "2"], ["honey bun", "3"], ["lemon tart", "4"], ["cake slice", "4"], ["cat treats", "NO"]];
  rows.forEach(([item, price], i) => {
    ctx.fillText(item, 24, 86 + i * 28);
    ctx.textAlign = "right";
    ctx.fillText(price, 232, 86 + i * 28);
    ctx.textAlign = "left";
  });
  // A doodled croissant in the corner.
  ctx.strokeStyle = "rgba(242,193,78,0.9)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(214, 30, 14, Math.PI * 0.1, Math.PI * 1.1); ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.5, 1.3, 0.06), woodMaterial("walnut"), cx, 1.95, z + 0.03));
  g.add(mesh(new THREE.PlaneGeometry(1.36, 1.16), new THREE.MeshLambertMaterial({ map: tex }), cx, 1.95, z + 0.065, false));
  return g;
}

/** The shop window in the south wall, seen from inside: the street at night, gold letters back to front, cakes on the sill. */
function shopWindow(cx: number, width: number, zWall: number): THREE.Group {
  const g = new THREE.Group();
  const y0 = 0.95, h = 1.65, z = zWall - 0.005;
  // The street outside: night sky, a lamppost, the moon.
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(width, h), glowMaterial(0x34497a));
  pane.position.set(cx, y0 + h / 2, z);
  pane.rotation.y = Math.PI;
  g.add(pane);
  const post = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 1.2), glowMaterial(0x1d2340));
  post.position.set(cx - width * 0.3, y0 + 0.6, z - 0.002);
  post.rotation.y = Math.PI;
  const lampGlow = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), glowMaterial(0xffd27a));
  lampGlow.position.set(cx - width * 0.3, y0 + 1.25, z - 0.002);
  lampGlow.rotation.y = Math.PI;
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), glowMaterial(0xf3e7cf));
  moon.position.set(cx + width * 0.32, y0 + h * 0.75, z - 0.002);
  moon.rotation.y = Math.PI;
  g.add(post, lampGlow, moon);
  // Gold lettering painted on the glass for the street, so from in here it reads back to front.
  const c = document.createElement("canvas");
  c.width = 512; c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.translate(512, 0);
  ctx.scale(-1, 1);
  ctx.fillStyle = "#e8b923";
  ctx.textAlign = "center";
  ctx.font = "64px 'Caveat Brush', cursive";
  ctx.fillText("Bakery", 256, 70);
  ctx.font = "30px 'Caveat Brush', cursive";
  ctx.fillText("fresh every morning", 256, 112);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const letters = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.7, width * 0.175), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  letters.position.set(cx, y0 + h * 0.62, z - 0.004);
  letters.rotation.y = Math.PI;
  g.add(letters);
  // White frame, mullions and a deep sill with a little cake display.
  const frame = woodMaterial("painted");
  const bar = (w: number, hh: number, x: number, y: number): void => { g.add(mesh(new THREE.BoxGeometry(w, hh, 0.08), plainMaterial(0xf7f0e3), x, y, zWall - 0.04)); };
  bar(width + 0.16, 0.1, cx, y0);
  bar(width + 0.16, 0.1, cx, y0 + h);
  bar(0.1, h, cx - width / 2, y0 + h / 2);
  bar(0.1, h, cx + width / 2, y0 + h / 2);
  bar(0.06, h, cx - width / 6, y0 + h / 2);
  bar(0.06, h, cx + width / 6, y0 + h / 2);
  g.add(mesh(new THREE.BoxGeometry(width + 0.3, 0.06, 0.35), frame, cx, y0 - 0.03, zWall - 0.17));
  // The window display on the sill: two cake stands, a cake and a ring of cupcakes.
  for (const [dx, big] of [[-0.3, true], [0.3, false]] as const) {
    const x = cx + dx * width;
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.16, 7), plainMaterial(0xf3e7cf), x, y0 + 0.08, zWall - 0.2));
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.025, 10), plainMaterial(0xf3e7cf), x, y0 + 0.17, zWall - 0.2));
    if (big) {
      const cake = layerCake(0xf2a0a8, 0.16, 0.18);
      cake.position.set(x, y0 + 0.18, zWall - 0.2);
      g.add(cake);
    } else {
      for (let k = 0; k < 4; k++) {
        const c = cupcake([0xf2a0a8, 0x9fd8c4, 0xf6dc7a, 0xc9b3e6][k]);
        c.position.set(x + Math.cos(k * 1.57) * 0.11, y0 + 0.18, zWall - 0.2 + Math.sin(k * 1.57) * 0.11);
        g.add(c);
      }
    }
  }
  // Pink-and-cream striped valance along the top.
  for (let x = cx - width / 2; x < cx + width / 2 - 0.01; x += 0.25) {
    g.add(mesh(new THREE.BoxGeometry(0.25, 0.28, 0.03), plainMaterial(Math.round((x - cx) * 4) % 2 ? 0xf2a0a8 : 0xf3e7cf), x + 0.125, y0 + h - 0.1, zWall - 0.1));
  }
  return g;
}

/** "SORRY, WE'RE CLOSED" hanging by the front door (built facing +Z at z). */
function closedSign(): THREE.Group {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f3e7cf";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#d9534f";
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = "#d9534f";
  ctx.textAlign = "center";
  ctx.font = "34px 'Caveat Brush', cursive";
  ctx.fillText("sorry, we're", 128, 54);
  ctx.font = "48px 'Caveat Brush', cursive";
  ctx.fillText("CLOSED", 128, 104);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.62, 0.32, 0.03), plainMaterial(0xf3e7cf), 0, 1.75, 0.03));
  g.add(mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshLambertMaterial({ map: tex }), 0, 1.75, 0.047, false));
  // The string it hangs from.
  for (const s of [-1, 1]) {
    const cord = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 3), plainMaterial(0x2b1d16), s * 0.14, 2.0, 0.03, false);
    cord.rotation.z = -s * 0.7;
    g.add(cord);
  }
  return g;
}

/** The shop's name board, hanging from the ceiling over the counter on two chains (both sides painted). */
function hangingSign(): THREE.Group {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 160;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f3e7cf";
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = "#e9ac9c";
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 136);
  ctx.fillStyle = "#6b4430";
  ctx.textAlign = "center";
  ctx.font = "76px 'Caveat Brush', cursive";
  ctx.fillText("Crumb & Co.", 256, 92);
  ctx.fillStyle = "#d9534f";
  ctx.font = "28px 'Caveat Brush', cursive";
  ctx.fillText("bakers of very good bread", 256, 132);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.9, 0.62, 0.06), woodMaterial("walnut"), 0, 0, 0));
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.56), new THREE.MeshLambertMaterial({ map: tex }));
    face.position.z = side * 0.032;
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
    const chain = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), metalMaterial(), side * 0.75, 0.6, 0, false);
    g.add(chain);
  }
  return g;
}

/** A little hanging planter on a wall bracket, with trailing leaves (built facing +Z at z = 0). */
function hangingPlant(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.42), woodMaterial("walnut"), 0, 2.38, 0.21));
  const pot = mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.18, 8), plainMaterial(0xb5653f), 0, 2.0, 0.38);
  g.add(pot);
  for (const a of [0, 2.1, 4.2]) {
    const cord = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 3), plainMaterial(0x2b1d16), Math.cos(a) * 0.07, 2.24, 0.38 + Math.sin(a) * 0.07, false);
    cord.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
    g.add(cord);
  }
  const greens = [0x3f7a45, 0x4f8f50, 0x5f9f58];
  for (let k = 0; k < 14; k++) {
    const a = k * 2.3, drop = (k % 5) * 0.12;
    const leaf = mesh(new THREE.SphereGeometry(1, 6, 4).scale(0.06, 0.035, 0.09), plainMaterial(greens[k % 3]), Math.cos(a) * 0.13, 2.08 - drop, 0.38 + Math.sin(a) * 0.13);
    leaf.rotation.y = a;
    g.add(leaf);
  }
  return g;
}

/** The bakery shop, closed for the night (Level 3). */
function shop(grid: Grid): THREE.Group {
  const g = new THREE.Group();
  const north: WallFace = { axis: "z", face: 1 };
  const west: WallFace = { axis: "x", face: 1 };
  const east: WallFace = { axis: "x", face: grid.width - 1 };
  g.add(onWall(bunting(1.5, grid.width - 1.5, 2.65, 1), north));
  g.add(onWall(menuBoard(18.6, 1), north));
  g.add(onWall(wallClock(4.3, 2.15, 1), north));
  // The west wall: more bunting, and two shelves of cookie and sweet jars.
  const wb = bunting(-5.5, 5.5, 2.65, 0);
  wb.rotation.y = Math.PI / 2;
  wb.position.set(1, 0, 7);
  g.add(onWall(wb, west));
  const shelves = new THREE.Group();
  shelves.add(shelf(-1.6, 1.6, 1.5, 0, (x) => {
    const k = Math.round((x + 5) * 10) % 4;
    return k === 0 ? jar(0xf2a0a8, 0.26) : k === 1 ? jar(0xf2c14e, 0.3) : k === 2 ? canister(0x9fd8c4) : jar(0x8fb0e6, 0.24);
  }));
  shelves.add(shelf(-1.6, 1.6, 2.15, 0, (x) => (Math.round((x + 5) * 10) % 3 === 0 ? null : canister(0xf2a0a8))));
  shelves.rotation.y = Math.PI / 2;
  shelves.position.set(1, 0, 7.6);
  g.add(onWall(shelves, west));
  // The shop window on the street side (south). The south wall only stands in the close-up
  // view, so the window only shows then.
  const win = shopWindow(11.5, 4.6, grid.height - 1);
  win.userData.closeOnly = true;
  g.add(win);
  // Hanging plants on the west wall, either side of the jar shelves.
  for (const z of [3.3, 11.3]) {
    const plant = hangingPlant();
    plant.rotation.y = Math.PI / 2;
    plant.position.set(1, 0, z);
    g.add(onWall(plant, west));
  }
  // The shop's name board over the counter (it hangs from the ceiling, so it only shows in the close-up view).
  const board = hangingSign();
  board.position.set(13, 2.55, 6);
  board.userData.closeOnly = true;
  g.add(board);
  // By the front door: the closed sign, and a little shop bell over the door.
  const sign = closedSign();
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(grid.width - 1, 0, 10.35);
  g.add(onWall(sign, east));
  const bell = new THREE.Group();
  bell.add(mesh(new THREE.SphereGeometry(0.08, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), plainMaterial(0xe8b923), 0, 0, 0));
  bell.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 3), plainMaterial(0x2b1d16), 0, 0.1, 0));
  bell.add(mesh(new THREE.SphereGeometry(0.025, 5, 4), plainMaterial(0xe8b923), 0, -0.02, 0));
  bell.position.set(grid.width - 1.18, 2.35, 12);
  g.add(onWall(bell, east));
  return g;
}

// --- Level 4: the bakers' study ---

/** A painted canvas texture (portraits, certificates, signs). */
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Wall bookshelves (built along +X at depth z, facing +Z): three shelves of books, merged by colour. */
function bookshelves(x0: number, x1: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const wood = woodMaterial("walnut");
  const w = x1 - x0, cx = (x0 + x1) / 2;
  const ys = [1.25, 1.75, 2.25];
  for (const y of ys) g.add(mesh(new THREE.BoxGeometry(w, 0.04, 0.3), wood, cx, y, z + 0.15));
  g.add(mesh(new THREE.BoxGeometry(w, 0.05, 0.32), wood, cx, 2.72, z + 0.16));
  for (const x of [x0, x1]) g.add(mesh(new THREE.BoxGeometry(0.05, 1.5, 0.3), wood, x, 1.97, z + 0.15));
  g.add(mesh(new THREE.BoxGeometry(w, 1.5, 0.02), plainMaterial(0x4a3324), cx, 1.97, z + 0.01));
  const colors = [0xd9534f, 0x4a6fd1, 0x7cc26b, 0xf2c14e, 0x6b5b95, 0x8a5a3b, 0xf3e7cf, 0x3f7a45];
  const buckets: THREE.BufferGeometry[][] = colors.map(() => []);
  let seed = 7;
  const rand = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const y of ys) {
    let x = x0 + 0.06;
    while (x < x1 - 0.1) {
      const bw = 0.05 + rand() * 0.05, bh = 0.26 + rand() * 0.14, bd = 0.2 + rand() * 0.06;
      if (rand() < 0.08) { x += 0.12; continue; } // a gap
      const lean = rand() < 0.1 ? 0.25 : 0;
      const geo = new THREE.BoxGeometry(bw, bh, bd).translate(0, bh / 2, 0).rotateZ(-lean).translate(x + bw / 2, y + 0.02, z + 0.14);
      buckets[Math.floor(rand() * colors.length)].push(geo);
      x += bw + 0.005;
    }
  }
  buckets.forEach((list, i) => {
    if (!list.length) return;
    const m = new THREE.Mesh(mergeGeometries(list), plainMaterial(colors[i]));
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  });
  return g;
}

/** A gold-framed portrait of the master of the house, monocle and all (facing +Z at z). */
function catPortrait(cx: number, y: number, z: number): THREE.Group {
  const tex = canvasTex(192, 240, (c) => {
    c.fillStyle = "#3f5a46"; c.fillRect(0, 0, 192, 240);
    c.fillStyle = "#2e4434"; c.beginPath(); c.arc(96, 110, 80, 0, Math.PI * 2); c.fill();
    // Shoulders, a little red cape, the head and ears.
    c.fillStyle = "#c4504a"; c.beginPath(); c.ellipse(96, 222, 82, 46, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#e8893a";
    c.beginPath(); c.moveTo(48, 70); c.lineTo(62, 22); c.lineTo(86, 56); c.fill();
    c.beginPath(); c.moveTo(144, 70); c.lineTo(130, 22); c.lineTo(106, 56); c.fill();
    c.beginPath(); c.ellipse(96, 104, 58, 52, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#f3e7cf"; c.beginPath(); c.ellipse(96, 126, 30, 20, 0, 0, Math.PI * 2); c.fill();
    // Smug, half-closed eyes, a pink nose.
    c.strokeStyle = "#2b1d16"; c.lineWidth = 4;
    c.beginPath(); c.arc(74, 98, 9, Math.PI * 0.1, Math.PI * 0.9); c.stroke();
    c.beginPath(); c.arc(118, 98, 9, Math.PI * 0.1, Math.PI * 0.9); c.stroke();
    c.fillStyle = "#d9534f"; c.beginPath(); c.moveTo(90, 116); c.lineTo(102, 116); c.lineTo(96, 123); c.fill();
    // The monocle, on a gold chain.
    c.strokeStyle = "#e8b923"; c.lineWidth = 4;
    c.beginPath(); c.arc(118, 100, 15, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(130, 110); c.quadraticCurveTo(150, 150, 132, 186); c.stroke();
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.86, 1.06, 0.06), plainMaterial(0xe8b923), cx, y, z + 0.03));
  g.add(mesh(new THREE.PlaneGeometry(0.72, 0.9), new THREE.MeshLambertMaterial({ map: tex }), cx, y, z + 0.065, false));
  // A little brass name plate.
  const plate = canvasTex(160, 32, (c) => {
    c.fillStyle = "#e8b923"; c.fillRect(0, 0, 160, 32);
    c.fillStyle = "#4a3324"; c.textAlign = "center"; c.font = "20px 'Caveat Brush', cursive"; c.fillText("Sir Crumbs", 80, 23);
  });
  g.add(mesh(new THREE.PlaneGeometry(0.4, 0.08), new THREE.MeshLambertMaterial({ map: plate }), cx, y - 0.6, z + 0.03, false));
  return g;
}

/** "Best Loaf, Village Show 1987" in a frame (facing +Z at z). */
function certificate(cx: number, y: number, z: number): THREE.Group {
  const tex = canvasTex(192, 144, (c) => {
    c.fillStyle = "#f3e7cf"; c.fillRect(0, 0, 192, 144);
    c.strokeStyle = "#c99a1c"; c.lineWidth = 6; c.strokeRect(8, 8, 176, 128);
    c.fillStyle = "#6b4430"; c.textAlign = "center";
    c.font = "34px 'Caveat Brush', cursive"; c.fillText("Best Loaf", 96, 58);
    c.font = "18px 'Caveat Brush', cursive"; c.fillText("Village Show, 1987", 96, 88);
    c.fillStyle = "#d9534f"; c.beginPath(); c.arc(150, 112, 14, 0, Math.PI * 2); c.fill();
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.62, 0.48, 0.04), woodMaterial("walnut"), cx, y, z + 0.02));
  g.add(mesh(new THREE.PlaneGeometry(0.54, 0.4), new THREE.MeshLambertMaterial({ map: tex }), cx, y, z + 0.043, false));
  return g;
}

/** A cork board covered in recipe cards (facing +Z at z). */
function corkBoard(cx: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.3, 0.9, 0.04), woodMaterial("walnut"), cx, 1.75, z + 0.02));
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.8, 0.02), plainMaterial(0xc19a6b), cx, 1.75, z + 0.04));
  const cards: Array<[number, number, number, number]> = [[-0.38, 0.18, 0xf3e7cf, 0.1], [0.05, 0.22, 0xf2b8c0, -0.12], [0.4, 0.12, 0x9fd8c4, 0.08], [-0.25, -0.2, 0xf6dc7a, -0.06], [0.22, -0.18, 0xf3e7cf, 0.15]];
  for (const [dx, dy, c, rot] of cards) {
    const card = mesh(new THREE.BoxGeometry(0.28, 0.2, 0.005), plainMaterial(c), cx + dx, 1.75 + dy, z + 0.055, false);
    card.rotation.z = rot;
    g.add(card, mesh(new THREE.SphereGeometry(0.018, 5, 4), plainMaterial(0xd9534f), cx + dx, 1.75 + dy + 0.08, z + 0.065, false));
  }
  return g;
}

/** A brass "STUDY, please knock" plaque on a little walnut board (facing +Z at z = 0, centred on x = 0). */
function studyPlaque(): THREE.Group {
  const tex = canvasTex(192, 76, (c) => {
    c.fillStyle = "#e8b923"; c.fillRect(0, 0, 192, 76);
    c.fillStyle = "#4a3324"; c.textAlign = "center";
    c.font = "34px 'Caveat Brush', cursive"; c.fillText("STUDY", 96, 36);
    c.font = "19px 'Caveat Brush', cursive"; c.fillText("please knock", 96, 64);
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.62, 0.28, 0.03), woodMaterial("walnut"), 0, 1.62, 0.015));
  g.add(mesh(new THREE.PlaneGeometry(0.54, 0.21), new THREE.MeshLambertMaterial({ map: tex }), 0, 1.62, 0.032, false));
  return g;
}

/** A cross-stitch sampler with a stitched border and a little loaf (facing +Z at z). */
function sampler(cx: number, y: number, z: number): THREE.Group {
  const tex = canvasTex(192, 160, (c) => {
    c.fillStyle = "#f3e7cf"; c.fillRect(0, 0, 192, 160);
    c.strokeStyle = "#d9534f"; c.lineWidth = 2;
    const cross = (x: number, yy: number): void => {
      c.beginPath(); c.moveTo(x - 3, yy - 3); c.lineTo(x + 3, yy + 3); c.moveTo(x + 3, yy - 3); c.lineTo(x - 3, yy + 3); c.stroke();
    };
    for (let x = 12; x <= 180; x += 12) { cross(x, 12); cross(x, 148); }
    for (let yy = 24; yy < 148; yy += 12) { cross(12, yy); cross(180, yy); }
    c.fillStyle = "#3f7a45"; c.textAlign = "center"; c.font = "24px 'Caveat Brush', cursive";
    c.fillText("Home is where", 96, 58);
    c.fillText("the bread is", 96, 86);
    c.fillStyle = "#c98a4b";
    c.beginPath(); c.ellipse(96, 122, 28, 14, 0, Math.PI, 0); c.fill();
    c.fillRect(68, 121, 56, 7);
    c.strokeStyle = "#8a5a3b"; c.lineWidth = 2;
    for (const dx of [-12, 0, 12]) { c.beginPath(); c.moveTo(96 + dx - 4, 116); c.lineTo(96 + dx + 4, 110); c.stroke(); }
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.84, 0.71, 0.04), woodMaterial("oak"), cx, y, z + 0.02));
  g.add(mesh(new THREE.PlaneGeometry(0.75, 0.62), new THREE.MeshLambertMaterial({ map: tex }), cx, y, z + 0.043, false));
  return g;
}

/** A walnut board of rolling pins resting on brass pegs, with a label (facing +Z at z). */
function rollingPins(cx: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const brass = plainMaterial(0xe8b923);
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.95, 0.04), woodMaterial("walnut"), cx, 1.85, z + 0.02));
  [0xe6c98a, 0x9a6640, 0xd9b48a].forEach((c, i) => {
    const y = 2.13 - i * 0.25;
    for (const s of [-1, 1]) {
      const peg = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 5), brass, cx + s * 0.3, y - 0.07, z + 0.09, false);
      peg.rotation.x = Math.PI / 2;
      g.add(peg);
    }
    const body = mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.68 - i * 0.05, 8), plainMaterial(c), cx, y, z + 0.1);
    body.rotation.z = Math.PI / 2;
    g.add(body);
    for (const s of [-1, 1]) {
      const handle = mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.15, 6), plainMaterial(c), cx + s * (0.415 - i * 0.025), y, z + 0.1, false);
      handle.rotation.z = Math.PI / 2;
      g.add(handle);
    }
  });
  const label = canvasTex(160, 32, (c) => {
    c.fillStyle = "#e8b923"; c.fillRect(0, 0, 160, 32);
    c.fillStyle = "#4a3324"; c.textAlign = "center"; c.font = "20px 'Caveat Brush', cursive"; c.fillText("Grandma's pins", 80, 23);
  });
  g.add(mesh(new THREE.PlaneGeometry(0.5, 0.1), new THREE.MeshLambertMaterial({ map: label }), cx, 1.46, z + 0.042, false));
  return g;
}

/** A blueprint pinned to the wall: a croissant in cross section (facing +Z at z). */
function croissantBlueprint(cx: number, z: number): THREE.Group {
  const tex = canvasTex(224, 160, (c) => {
    c.fillStyle = "#3f66b0"; c.fillRect(0, 0, 224, 160);
    c.strokeStyle = "#5a7fc4"; c.lineWidth = 1;
    for (let x = 16; x < 224; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 160); c.stroke(); }
    for (let y = 16; y < 160; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(224, y); c.stroke(); }
    c.strokeStyle = "#f3e7cf"; c.lineWidth = 3;
    c.beginPath();
    c.arc(112, 118, 62, Math.PI * 1.08, Math.PI * 1.92);
    c.arc(112, 124, 30, Math.PI * 1.88, Math.PI * 1.12, true);
    c.closePath(); c.stroke();
    c.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      const a = Math.PI * (1.08 + (i * 0.84) / 6);
      c.beginPath(); c.moveTo(112 + Math.cos(a) * 62, 118 + Math.sin(a) * 62); c.lineTo(112 + Math.cos(a) * 30, 124 + Math.sin(a) * 30); c.stroke();
    }
    c.beginPath(); c.moveTo(176, 40); c.lineTo(152, 60); c.stroke();
    c.fillStyle = "#f3e7cf"; c.textAlign = "left";
    c.font = "22px 'Caveat Brush', cursive"; c.fillText("CROISSANT", 10, 26);
    c.font = "14px 'Caveat Brush', cursive"; c.fillText("cross section", 12, 44);
    c.font = "16px 'Caveat Brush', cursive"; c.fillText("flaky!", 172, 34);
    c.fillText("81 layers. Yes, I counted.", 10, 150);
  });
  const g = new THREE.Group();
  const paper = mesh(new THREE.PlaneGeometry(0.78, 0.56), new THREE.MeshLambertMaterial({ map: tex }), cx, 1.72, z + 0.012, false);
  paper.rotation.z = 0.03;
  g.add(paper);
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.022, 6, 4), plainMaterial(0xd9534f), cx + s * 0.33, 1.95, z + 0.025, false));
  return g;
}

/** A brick fireplace with glowing embers, a little trophy and candles on the mantel
 *  (built facing -Z, against a south wall at zWall). */
function fireplace(cx: number, zWall: number): THREE.Group {
  const g = new THREE.Group();
  const brick = plainMaterial(0x8c4a3a), z = zWall - 0.15;
  // Two pillars and a lintel around a sooty recess, so the fire inside shows.
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.4, 1.25, 0.3), brick, cx + s * 0.75, 0.625, z));
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.45, 0.3), brick, cx, 1.025, z));
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.8, 0.04), plainMaterial(0x1d1418), cx, 0.4, zWall - 0.03, false));
  g.add(mesh(new THREE.BoxGeometry(2.2, 0.08, 0.42), woodMaterial("walnut"), cx, 1.29, z - 0.04));
  g.add(mesh(new THREE.BoxGeometry(1.5, 0.05, 0.55), plainMaterial(0x6b5a50), cx, 0.025, z - 0.22));
  // Embers, two crossed logs and flames, glowing (no real light, so it doesn't change what the cat can see).
  g.add(mesh(new THREE.BoxGeometry(0.85, 0.05, 0.2), glowMaterial(0xff7a2e), cx, 0.075, z + 0.02, false));
  for (const [dx, rot] of [[-0.1, 0.25], [0.12, -0.2]] as const) {
    const log = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.7, 6), woodMaterial("walnut"), cx + dx, 0.15, z + 0.02, false);
    log.rotation.set(0, rot, Math.PI / 2);
    g.add(log);
  }
  for (const [dx, h, r] of [[-0.2, 0.32, 0.09], [0.04, 0.46, 0.11], [0.24, 0.28, 0.08]] as const) {
    g.add(mesh(new THREE.ConeGeometry(r, h, 6), glowMaterial(0xffa53a), cx + dx, 0.18 + h / 2, z, false));
    g.add(mesh(new THREE.ConeGeometry(r * 0.55, h * 0.6, 6), glowMaterial(0xffe08a), cx + dx, 0.18 + h * 0.3, z - 0.06, false));
  }
  // On the mantel: candles, a family photo leaning on the wall, a little gold trophy.
  for (const dx of [-0.9, -0.76, 0.9]) {
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 6), plainMaterial(0xf3e7cf), cx + dx, 1.41, z));
    g.add(mesh(new THREE.ConeGeometry(0.016, 0.045, 4), glowMaterial(0xffc35a), cx + dx, 1.515, z, false));
  }
  const pic = new THREE.Group();
  pic.add(mesh(new THREE.BoxGeometry(0.34, 0.27, 0.03), woodMaterial("oak"), 0, 0.135, 0));
  const photo = mesh(new THREE.PlaneGeometry(0.27, 0.2), new THREE.MeshLambertMaterial({ map: photoTexture(1) }), 0, 0.135, -0.016, false);
  photo.rotation.y = Math.PI;
  pic.add(photo);
  pic.position.set(cx + 0.15, 1.33, z + 0.07);
  pic.rotation.x = 0.14;
  g.add(pic);
  const gold = plainMaterial(0xe8b923);
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.04, 0.1), woodMaterial("walnut"), cx - 0.35, 1.35, z));
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.08, 6), gold, cx - 0.35, 1.41, z));
  g.add(mesh(new THREE.CylinderGeometry(0.065, 0.035, 0.11, 8), gold, cx - 0.35, 1.5, z));
  return g;
}

/** The bakers' study, and the little hall outside it (Level 4). */
function study(grid: Grid): THREE.Group {
  const g = new THREE.Group();
  const north: WallFace = { axis: "z", face: 1 };
  /** Hang something built facing +Z on a wall that runs along Z (facing +X or -X). */
  const sideWall = (o: THREE.Group, face: number, z: number, facing: 1 | -1): THREE.Group => {
    o.rotation.y = facing * (Math.PI / 2);
    o.position.set(face, 0, z);
    return onWall(o, { axis: "x", face });
  };
  // The study (right of the wall at column 12): bookshelves, Sir Crumbs's portrait, a certificate.
  g.add(onWall(bookshelves(13.3, 17.7, 1), north));
  g.add(onWall(catPortrait(20.3, 1.85, 1), north));
  g.add(onWall(certificate(22.8, 1.8, 1), north));
  // Its east wall: Grandma's rolling pins. Its west wall: a clock, and a croissant blueprint.
  g.add(sideWall(rollingPins(0, 0), grid.width - 1, 3.8, -1));
  g.add(sideWall(wallClock(0, 2.1, 0), 13, 3, 1));
  g.add(sideWall(croissantBlueprint(0, 0), 13, 9.6, 1));
  // The little hall (left): recipe cards, family photos, a sampler, and a mirror and plaque by the study door.
  g.add(onWall(corkBoard(3.7, 1), north));
  g.add(onWall(wallPhotos(9.4, 1), north));
  g.add(sideWall(sampler(0, 1.75, 0), 1, 6.5, 1));
  g.add(sideWall(studyPlaque(), 12, 5.25, -1));
  g.add(sideWall(hallMirror(0, 0), 12, 9.4, -1));
  // The fireplace, on the south wall of the study (that wall only stands in the close-up view).
  const fire = fireplace(21, grid.height - 1);
  fire.userData.closeOnly = true;
  g.add(fire);
  return g;
}

// --- Level 5: the family's living room ---

/** A gold-framed painting of a wheat field and a windmill at sunset (facing +Z at z). */
function windmillPainting(cx: number, y: number, z: number): THREE.Group {
  const tex = canvasTex(320, 140, (c) => {
    c.fillStyle = "#f2c79a"; c.fillRect(0, 0, 320, 140);
    c.fillStyle = "#f0a988"; c.fillRect(0, 46, 320, 28);
    c.fillStyle = "#f6dc7a"; c.beginPath(); c.arc(70, 72, 20, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#e0a33e";
    c.beginPath(); c.moveTo(0, 88); c.quadraticCurveTo(110, 64, 220, 86); c.quadraticCurveTo(280, 94, 320, 82); c.lineTo(320, 140); c.lineTo(0, 140); c.fill();
    c.fillStyle = "#f2c14e";
    c.beginPath(); c.moveTo(0, 110); c.quadraticCurveTo(160, 90, 320, 112); c.lineTo(320, 140); c.lineTo(0, 140); c.fill();
    c.strokeStyle = "#c98a2e"; c.lineWidth = 2;
    for (let x = 6; x < 320; x += 9) { c.beginPath(); c.moveTo(x, 140); c.lineTo(x + 3, 120 + (x % 5)); c.stroke(); }
    c.fillStyle = "#f3e7cf"; c.beginPath(); c.moveTo(222, 86); c.lineTo(231, 48); c.lineTo(247, 48); c.lineTo(256, 86); c.fill();
    c.fillStyle = "#c4504a"; c.beginPath(); c.moveTo(227, 50); c.lineTo(239, 36); c.lineTo(251, 50); c.fill();
    c.fillStyle = "#6b4430"; c.fillRect(234, 72, 9, 14);
    c.strokeStyle = "#6b4430"; c.lineWidth = 4;
    for (let i = 0; i < 4; i++) { const a = i * (Math.PI / 2) + 0.4; c.beginPath(); c.moveTo(239, 52); c.lineTo(239 + Math.cos(a) * 32, 52 + Math.sin(a) * 32); c.stroke(); }
    c.lineWidth = 2;
    for (const [bx, by] of [[130, 28], [150, 38]]) {
      c.beginPath(); c.moveTo(bx - 6, by); c.quadraticCurveTo(bx - 3, by - 4, bx, by); c.quadraticCurveTo(bx + 3, by - 4, bx + 6, by); c.stroke();
    }
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.3, 1.1, 0.07), plainMaterial(0xe8b923), cx, y, z + 0.035));
  g.add(mesh(new THREE.PlaneGeometry(2.1, 0.92), new THREE.MeshLambertMaterial({ map: tex }), cx, y, z + 0.075, false));
  return g;
}

/** A little framed photo hanging flat on a wall (facing +Z at z). */
function smallFrame(cx: number, y: number, z: number, photo: number, w = 0.34, h = 0.27): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, h, 0.03), woodMaterial(photo % 2 ? "oak" : "walnut"), cx, y, z + 0.015));
  g.add(mesh(new THREE.PlaneGeometry(w - 0.07, h - 0.07), new THREE.MeshLambertMaterial({ map: photoTexture(photo) }), cx, y, z + 0.032, false));
  return g;
}

/** Two floating shelves: a retro radio, plants, photos and a tiny Sir Crumbs figurine (facing +Z at z). */
function floatingShelves(cx: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const wood = woodMaterial("oak");
  for (const y of [1.45, 2.05]) g.add(mesh(new THREE.BoxGeometry(1.5, 0.05, 0.26), wood, cx, y, z + 0.13));
  // Lower shelf: the radio and a plant.
  g.add(mesh(new THREE.BoxGeometry(0.44, 0.25, 0.18), plainMaterial(0xe8826e), cx - 0.38, 1.6, z + 0.12));
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.15, 0.01), plainMaterial(0xf3e7cf), cx - 0.46, 1.6, z + 0.215));
  const dial = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 8), plainMaterial(0x6b4430), cx - 0.24, 1.6, z + 0.215, false);
  dial.rotation.x = Math.PI / 2;
  g.add(dial);
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 7), plainMaterial(0xe9d8bd), cx + 0.42, 1.545, z + 0.13));
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    g.add(mesh(new THREE.IcosahedronGeometry(0.065, 0), plainMaterial(i % 2 ? 0x5f9a5a : 0x4f8a4c), cx + 0.42 + Math.cos(a) * 0.08, 1.68 + (i % 3) * 0.04, z + 0.13 + Math.sin(a) * 0.05));
  }
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.045, 0), plainMaterial(0x5f9a5a), cx + 0.5, 1.42 - i * 0.08, z + 0.2 + Math.sin(i * 1.7) * 0.03));
  // Upper shelf: two standing photos, books, and the little ginger figurine.
  for (const [dx, i] of [[-0.5, 0], [-0.2, 2]] as const) {
    const f = smallFrame(0, 0, 0, i, 0.26, 0.21);
    f.position.set(cx + dx, 2.18, z + 0.1);
    f.rotation.x = -0.12;
    g.add(f);
  }
  [[0x4a6fd1, 0.3], [0xd9534f, 0.26], [0x7cc26b, 0.28], [0xf3e7cf, 0.24]].forEach(([c, h], i) => {
    g.add(mesh(new THREE.BoxGeometry(0.05, h, 0.18), plainMaterial(c), cx + 0.1 + i * 0.055, 2.075 + h / 2, z + 0.13));
  });
  const ginger = plainMaterial(0xe8893a);
  g.add(mesh(new THREE.SphereGeometry(0.06, 7, 5).scale(1.3, 0.9, 1), ginger, cx + 0.5, 2.13, z + 0.13));
  g.add(mesh(new THREE.SphereGeometry(0.045, 7, 5), ginger, cx + 0.44, 2.2, z + 0.15));
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.018, 0.04, 4), ginger, cx + 0.44 + s * 0.025, 2.25, z + 0.15, false));
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.12, 4), ginger, cx + 0.59, 2.15, z + 0.12, false));
  return g;
}

/** A cuckoo clock: a little wooden chalet with the bird at its door and pine-cone weights (facing +Z at z). */
function cuckooClock(cx: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const wood = woodMaterial("walnut"), y = 2.1;
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.44, 0.18), wood, cx, y, z + 0.09));
  for (const s of [-1, 1]) {
    const roof = mesh(new THREE.BoxGeometry(0.32, 0.035, 0.26), woodMaterial("oak"), cx + s * 0.12, y + 0.28, z + 0.11);
    roof.rotation.z = -s * 0.6;
    g.add(roof);
  }
  const face = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.015, 12), plainMaterial(0xf3e7cf), cx, y - 0.05, z + 0.185, false);
  face.rotation.x = Math.PI / 2;
  g.add(face);
  for (const [len, rot] of [[0.08, 0.5], [0.1, -1.9]] as const) {
    const hand = mesh(new THREE.BoxGeometry(0.012, len, 0.006), plainMaterial(0x2b1d16), cx + Math.sin(rot) * len / 2, y - 0.05 + Math.cos(rot) * len / 2, z + 0.196, false);
    hand.rotation.z = -rot;
    g.add(hand);
  }
  g.add(mesh(new THREE.BoxGeometry(0.09, 0.09, 0.01), plainMaterial(0x2b1d16), cx, y + 0.13, z + 0.183, false));
  g.add(mesh(new THREE.SphereGeometry(0.04, 6, 4).scale(1, 0.9, 1.3), plainMaterial(0xf2c14e), cx, y + 0.13, z + 0.22, false));
  const beak = mesh(new THREE.ConeGeometry(0.014, 0.04, 4), plainMaterial(0xe8893a), cx, y + 0.13, z + 0.27, false);
  beak.rotation.x = Math.PI / 2;
  g.add(beak);
  // Two pine-cone weights on chains, and the pendulum.
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.5 + s * 0.08, 3), metalMaterial(), cx + s * 0.09, y - 0.47 + s * 0.04, z + 0.08, false));
    const cone = mesh(new THREE.ConeGeometry(0.035, 0.14, 6), plainMaterial(0x8a5a3b), cx + s * 0.09, y - 0.79 + s * 0.08, z + 0.08, false);
    cone.rotation.x = Math.PI;
    g.add(cone);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 3), metalMaterial(), cx, y - 0.37, z + 0.1, false));
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 8), plainMaterial(0xe8b923), cx, y - 0.53, z + 0.1, false));
  (g.children.at(-1) as THREE.Mesh).rotation.x = Math.PI / 2;
  return g;
}

/** The kids' crayon drawings taped up low (facing +Z at z): Sir Crumbs, their house, a rainbow. */
function crayonDrawings(cx: number, z: number): THREE.Group {
  const pics = [
    canvasTex(128, 96, (c) => {
      c.fillStyle = "#fbf6ec"; c.fillRect(0, 0, 128, 96);
      c.fillStyle = "#e8893a"; c.beginPath(); c.arc(64, 54, 26, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(42, 40); c.lineTo(44, 14); c.lineTo(60, 30); c.fill();
      c.beginPath(); c.moveTo(86, 40); c.lineTo(84, 14); c.lineTo(68, 30); c.fill();
      c.fillStyle = "#2b1d16"; c.fillRect(53, 48, 5, 7); c.fillRect(71, 48, 5, 7);
      c.strokeStyle = "#2b1d16"; c.lineWidth = 2;
      for (const s of [-1, 1]) for (const dy of [-3, 3]) { c.beginPath(); c.moveTo(64 + s * 10, 62 + dy); c.lineTo(64 + s * 34, 60 + dy * 2); c.stroke(); }
      c.fillStyle = "#d9534f"; c.font = "16px 'Caveat Brush', cursive"; c.textAlign = "center"; c.fillText("MR CRUMBS", 64, 92);
    }),
    canvasTex(128, 96, (c) => {
      c.fillStyle = "#fbf6ec"; c.fillRect(0, 0, 128, 96);
      c.fillStyle = "#f2c14e"; c.beginPath(); c.arc(106, 18, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#d9534f"; c.beginPath(); c.moveTo(28, 44); c.lineTo(60, 18); c.lineTo(92, 44); c.fill();
      c.fillStyle = "#e9ac9c"; c.fillRect(34, 44, 52, 38);
      c.fillStyle = "#6b4430"; c.fillRect(54, 60, 12, 22);
      c.fillStyle = "#7cc26b"; c.fillRect(0, 82, 128, 14);
      c.fillStyle = "#4a6fd1"; c.font = "15px 'Caveat Brush', cursive"; c.textAlign = "left"; c.fillText("MY HOUSE", 6, 16);
    }),
    canvasTex(128, 96, (c) => {
      c.fillStyle = "#fbf6ec"; c.fillRect(0, 0, 128, 96);
      c.lineWidth = 7;
      ["#d9534f", "#e8893a", "#f2c14e", "#7cc26b", "#4a6fd1", "#6b5b95"].forEach((col, i) => {
        c.strokeStyle = col; c.beginPath(); c.arc(64, 84, 52 - i * 7, Math.PI, 0); c.stroke();
      });
      c.fillStyle = "#ffffff"; c.strokeStyle = "#9db4ff"; c.lineWidth = 2;
      for (const x of [14, 114]) { c.beginPath(); c.arc(x, 80, 10, 0, Math.PI * 2); c.arc(x + 9, 76, 8, 0, Math.PI * 2); c.fill(); }
    }),
  ];
  const g = new THREE.Group();
  const spots: Array<[number, number, number]> = [[-0.5, 1.4, 0.05], [0.02, 1.33, -0.06], [0.5, 1.44, 0.04]];
  spots.forEach(([dx, y, rot], i) => {
    const paper = mesh(new THREE.PlaneGeometry(0.42, 0.32), new THREE.MeshLambertMaterial({ map: pics[i] }), cx + dx, y, z + 0.01, false);
    paper.rotation.z = rot;
    g.add(paper);
    for (const s of [-1, 1]) {
      const tape = mesh(new THREE.BoxGeometry(0.08, 0.03, 0.004), plainMaterial(0xf3ead2), cx + dx + s * 0.17, y + 0.15, z + 0.013, false);
      tape.rotation.z = rot + s * 0.4;
      g.add(tape);
    }
  });
  return g;
}

/** A painted wooden height chart with the kids' pencil marks (facing +Z at z). */
function heightChart(cx: number, z: number): THREE.Group {
  const tex = canvasTex(48, 320, (c) => {
    c.fillStyle = "#f3e7cf"; c.fillRect(0, 0, 48, 320);
    c.fillStyle = "#9fd8c4"; c.fillRect(0, 0, 8, 320);
    c.fillStyle = "#6b4430";
    for (let i = 0; i <= 16; i++) { const y = 320 - i * 20; c.fillRect(8, y - 1, i % 5 === 0 ? 18 : 10, 2); }
    c.font = "13px 'Caveat Brush', cursive";
    const marks: Array<[number, string, string]> = [[0.62, "Lily 4", "#d9534f"], [0.82, "Max 6", "#4a6fd1"], [0.9, "Max 7!", "#4a6fd1"]];
    for (const [f, label, col] of marks) {
      const y = 320 - f * 320;
      c.fillStyle = col; c.fillRect(10, y - 1, 34, 3);
      c.fillText(label, 12, y - 4);
    }
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.18, 1.62, 0.025), woodMaterial("oak"), cx, 1.05, z + 0.0125));
  g.add(mesh(new THREE.PlaneGeometry(0.16, 1.6), new THREE.MeshLambertMaterial({ map: tex }), cx, 1.05, z + 0.027, false));
  return g;
}

/** Three decorative plates painted with flowers (facing +Z at z). */
function wallPlates(cx: number, z: number): THREE.Group {
  const tex = canvasTex(128, 128, (c) => {
    c.fillStyle = "#fbf6ec"; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = "#4a6fd1"; c.lineWidth = 4; c.beginPath(); c.arc(64, 64, 56, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.arc(64, 64, 46, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      c.fillStyle = i % 2 ? "#e8826e" : "#4a6fd1";
      c.beginPath(); c.arc(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51, 4, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = "#e8826e";
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; c.beginPath(); c.arc(64 + Math.cos(a) * 11, 64 + Math.sin(a) * 11, 9, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = "#f2c14e"; c.beginPath(); c.arc(64, 64, 7, 0, Math.PI * 2); c.fill();
  });
  const g = new THREE.Group();
  const face = new THREE.MeshLambertMaterial({ map: tex });
  for (const [dx, y, r] of [[0, 1.85, 0.2], [-0.44, 1.98, 0.14], [0.44, 1.98, 0.14]] as const) {
    const back = mesh(new THREE.CylinderGeometry(r * 1.04, r * 0.85, 0.025, 16), plainMaterial(0xfbf6ec), cx + dx, y, z + 0.0125);
    back.rotation.x = Math.PI / 2;
    g.add(back, mesh(new THREE.CircleGeometry(r, 16), face, cx + dx, y, z + 0.026, false));
  }
  return g;
}

/** A sunburst mirror: a round mirror ringed with gold rays (facing +Z at z). */
function sunburstMirror(cx: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const gold = plainMaterial(0xe8b923);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, len = i % 2 ? 0.16 : 0.24;
    const ray = mesh(new THREE.BoxGeometry(0.03, len, 0.02), gold, cx + Math.cos(a) * (0.27 + len / 2), y + Math.sin(a) * (0.27 + len / 2), z + 0.02, false);
    ray.rotation.z = a - Math.PI / 2;
    g.add(ray);
  }
  const rim = mesh(new THREE.TorusGeometry(0.26, 0.025, 4, 18), gold, cx, y, z + 0.03, false);
  g.add(rim, mesh(new THREE.CircleGeometry(0.25, 18), new THREE.MeshBasicMaterial({ color: 0xb9c7d6 }), cx, y, z + 0.032, false));
  const shine = new THREE.MeshBasicMaterial({ color: 0xf3e7cf });
  for (const [dx, h] of [[-0.07, 0.24], [0.03, 0.14]] as const) {
    const s = mesh(new THREE.PlaneGeometry(0.025, h), shine, cx + dx, y + 0.03, z + 0.034, false);
    s.rotation.z = -0.6;
    g.add(s);
  }
  return g;
}

/** A film poster: THE CAT WHO ATE THE MOON (facing +Z at z). */
function filmPoster(cx: number, z: number): THREE.Group {
  const tex = canvasTex(160, 224, (c) => {
    c.fillStyle = "#2d3e73"; c.fillRect(0, 0, 160, 224);
    c.fillStyle = "#f3e7cf";
    let seed = 11;
    const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 26; i++) c.fillRect(Math.floor(rnd() * 154) + 3, Math.floor(rnd() * 118) + 4, 2, 2);
    c.fillStyle = "#f6dc7a"; c.beginPath(); c.arc(112, 70, 30, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#2d3e73"; c.beginPath(); c.arc(96, 62, 22, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#1d1418";
    c.beginPath(); c.ellipse(60, 150, 30, 22, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(60, 118, 18, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(45, 110); c.lineTo(47, 92); c.lineTo(58, 104); c.fill();
    c.beginPath(); c.moveTo(75, 110); c.lineTo(73, 92); c.lineTo(62, 104); c.fill();
    c.fillStyle = "#f6dc7a"; c.textAlign = "center";
    c.font = "19px 'Caveat Brush', cursive"; c.fillText("THE CAT WHO", 80, 190);
    c.fillText("ATE THE MOON", 80, 212);
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.76, 1.04, 0.03), plainMaterial(0x2b1d16), cx, 1.75, z + 0.015));
  g.add(mesh(new THREE.PlaneGeometry(0.7, 0.98), new THREE.MeshLambertMaterial({ map: tex }), cx, 1.75, z + 0.032, false));
  return g;
}

/** The closet door: white, panelled and firmly shut, with a "NO CATS!" note (facing +Z at z = 0, centred on x = 0). */
function closetDoor(): THREE.Group {
  const g = new THREE.Group();
  const white = plainMaterial(0xf7f0e3), trim = plainMaterial(0xece0cb);
  g.add(mesh(new THREE.BoxGeometry(0.86, 2.0, 0.04), white, 0, 1.0, 0.02));
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.07, 2.07, 0.06), trim, s * 0.465, 1.035, 0.03));
  g.add(mesh(new THREE.BoxGeometry(1.0, 0.07, 0.06), trim, 0, 2.07, 0.03));
  for (const [y, h] of [[1.5, 0.7], [0.55, 0.62]] as const) {
    for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.3, h, 0.015), trim, s * 0.19, y, 0.045, false));
  }
  g.add(mesh(new THREE.SphereGeometry(0.035, 7, 5), plainMaterial(0xe8b923), 0.33, 1.0, 0.07, false));
  const note = canvasTex(96, 64, (c) => {
    c.fillStyle = "#fbf6ec"; c.fillRect(0, 0, 96, 64);
    c.fillStyle = "#d9534f"; c.textAlign = "center";
    c.font = "26px 'Caveat Brush', cursive"; c.fillText("NO CATS!", 48, 36);
    c.font = "14px 'Caveat Brush', cursive"; c.fillText("(means you)", 48, 56);
  });
  const paper = mesh(new THREE.PlaneGeometry(0.34, 0.23), new THREE.MeshLambertMaterial({ map: note }), 0, 1.24, 0.047, false);
  paper.rotation.z = 0.06;
  g.add(paper);
  return g;
}

/** Closet shelves: folded towels, a shoebox and the board games (facing +Z at z). */
function closetShelves(cx: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const wood = woodMaterial("pine");
  for (const y of [1.2, 1.75]) g.add(mesh(new THREE.BoxGeometry(1.6, 0.04, 0.34), wood, cx, y, z + 0.17));
  [0x9fd8c4, 0xe8826e, 0xf3e7cf].forEach((c, i) => g.add(mesh(new THREE.BoxGeometry(0.38, 0.1, 0.3), plainMaterial(c), cx - 0.45, 1.27 + i * 0.1, z + 0.17)));
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.18, 0.3), plainMaterial(0xc9a074), cx + 0.3, 1.31, z + 0.17));
  [0x6b5b95, 0xf2c14e, 0x7cc26b].forEach((c, i) => {
    const box = mesh(new THREE.BoxGeometry(0.5, 0.08, 0.3), plainMaterial(c), cx - 0.1, 1.81 + i * 0.08, z + 0.17);
    box.rotation.y = (i - 1) * 0.06;
    g.add(box);
  });
  return g;
}

/** A broom (hung on the wall, clear of the floor). */
function broom(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.35, 5), woodMaterial("oak"), 0, 0.95, 0));
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.24, 0.07), plainMaterial(0xd9b04a), 0, 0.14, 0));
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.08), plainMaterial(0xc4504a), 0, 0.28, 0));
  return g;
}

/** Sir Crumbs's cushion: a big round plum velvet cushion with gold piping and tassels, at his perch. */
function catCushion(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const velvet = plainMaterial(0x6b3a78), gold = plainMaterial(0xe8b923);
  g.add(mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.08, 14), velvet, x, 0.04, z));
  g.add(mesh(new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.54, 0.05, 0.54), velvet, x, 0.08, z));
  const piping = mesh(new THREE.TorusGeometry(0.565, 0.018, 4, 18), gold, x, 0.08, z);
  piping.rotation.x = Math.PI / 2;
  g.add(piping, mesh(new THREE.SphereGeometry(0.03, 6, 4), gold, x, 0.13, z, false));
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    g.add(mesh(new THREE.ConeGeometry(0.03, 0.09, 5), gold, x + Math.cos(a) * 0.6, 0.045, z + Math.sin(a) * 0.6, false));
  }
  return g;
}

/** A big skylight in the ceiling over the blue rug: night sky, a slice of moon and stars, in a white frame. */
function skylight(cx: number, cz: number, w: number, d: number): THREE.Group {
  const tex = canvasTex(256, 224, (c) => {
    c.fillStyle = "#2d3e73"; c.fillRect(0, 0, 256, 224);
    c.fillStyle = "#f3e7cf";
    for (let i = 0; i < 40; i++) c.fillRect((i * 67) % 252, (i * 41) % 220, i % 5 ? 2 : 3, i % 5 ? 2 : 3);
    c.fillStyle = "#f6f0dc"; c.beginPath(); c.arc(170, 80, 28, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#2d3e73"; c.beginPath(); c.arc(156, 72, 24, 0, Math.PI * 2); c.fill();
  });
  const g = new THREE.Group();
  const top = 2.99, white = plainMaterial(0xf8f1e4);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex }));
  pane.rotation.x = Math.PI / 2;
  pane.position.set(cx, top, cz);
  g.add(pane);
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(w + 0.2, 0.12, 0.1), white, cx, top - 0.06, cz + s * (d / 2 + 0.05), false));
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.12, d + 0.2), white, cx + s * (w / 2 + 0.05), top - 0.06, cz, false));
  }
  g.add(mesh(new THREE.BoxGeometry(w, 0.05, 0.05), white, cx, top - 0.03, cz, false));
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.05, d), white, cx, top - 0.03, cz, false));
  return g;
}

/** The family's living room (Level 5), and the closet off it. */
function living_room(grid: Grid): THREE.Group {
  const g = new THREE.Group();
  const north: WallFace = { axis: "z", face: 1 };
  /** Hang something built facing +Z on a wall that runs along Z (facing +X or -X). */
  const sideWall = (o: THREE.Group, face: number, z: number, facing: 1 | -1): THREE.Group => {
    o.rotation.y = facing * (Math.PI / 2);
    o.position.set(face, 0, z);
    return onWall(o, { axis: "x", face });
  };
  /** The south wall only stands in the close-up view, so things on it only show then. */
  const southWall = (o: THREE.Group, x: number): THREE.Group => {
    o.rotation.y = Math.PI;
    o.position.set(x, 0, grid.height - 1);
    o.userData.closeOnly = true;
    return o;
  };
  // North wall: shelves by the closet, the windmill painting over the couch, the cuckoo clock, two photos.
  g.add(onWall(floatingShelves(7, 1), north));
  g.add(onWall(windmillPainting(14, 1.85, 1), north));
  g.add(onWall(cuckooClock(20.6, 1), north));
  g.add(onWall(smallFrame(22.9, 1.95, 1, 0), north));
  g.add(onWall(smallFrame(23.6, 1.7, 1, 1, 0.28, 0.34), north));
  // The closet: its door (from the living room), and shelves and a broom hung up inside.
  g.add(sideWall(closetDoor(), 5, 2, 1));
  g.add(sideWall(closetShelves(0, 0), 1, 2, 1));
  const b = broom();
  b.position.set(3.55, 0.3, 1.08);
  g.add(onWall(b, north));
  // West wall: a sunburst mirror, the kids' drawings, the height chart by the spawn.
  g.add(sideWall(sunburstMirror(0, 1.9, 0), 1, 7.3, 1));
  g.add(sideWall(crayonDrawings(0, 0), 1, 9.2, 1));
  g.add(sideWall(heightChart(0, 0), 1, 13.2, 1));
  // East wall: plates, and photos by the porch door.
  g.add(sideWall(wallPlates(0, 0), grid.width - 1, 3.2, -1));
  g.add(sideWall(smallFrame(0, 1.8, 0, 2, 0.4, 0.32), grid.width - 1, 10.8, -1));
  // South wall (close view): bookshelves and a film poster.
  g.add(southWall(bookshelves(-2.2, 2.2, 0), 6));
  g.add(southWall(filmPoster(0, 0), 17.5));
  // Sir Crumbs's cushion at his perch, and the skylight the moonlight comes through (close view).
  if (grid.catStart) g.add(catCushion(grid.catStart.x + 0.5, grid.catStart.y + 0.58));
  const sky = skylight(13, 7.5, 2.3, 2.0);
  sky.userData.closeOnly = true;
  g.add(sky);
  return g;
}

// --- Level 6: the laundry room ---

/** A clothesline across the room, sagging a little, with shirts, a towel and pairs of socks pegged on (close view). */
function clothesline(x0: number, x1: number, z: number, y: number): THREE.Group {
  const g = new THREE.Group();
  const sag = (x: number): number => y - 0.25 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI);
  const rope: THREE.BufferGeometry[] = [];
  const steps = 24;
  for (let i = 0; i < steps; i++) {
    const a = x0 + ((x1 - x0) * i) / steps, b = x0 + ((x1 - x0) * (i + 1)) / steps;
    const ya = sag(a), yb = sag(b);
    const len = Math.hypot(b - a, yb - ya);
    const seg = new THREE.CylinderGeometry(0.012, 0.012, len, 4).rotateZ(Math.PI / 2 + Math.atan2(yb - ya, b - a)).translate((a + b) / 2, (ya + yb) / 2, z);
    rope.push(seg);
  }
  g.add(mesh(mergeGeometries(rope), plainMaterial(0xe9d8bd), 0, 0, 0, false));
  // What hangs on it: [x, kind, colour].
  const things: Array<[number, "shirt" | "sock" | "towel", number]> = [
    [3.5, "shirt", 0x9db4ff], [5.2, "sock", 0xe8826e], [5.6, "sock", 0xe8826e], [7.5, "towel", 0xf2c14e],
    [10.5, "shirt", 0xf3e7cf], [12.4, "sock", 0x7cc26b], [12.8, "sock", 0x6b5b95], [15.5, "towel", 0x9fd8c4],
    [18.5, "shirt", 0xe9ac9c], [20.6, "sock", 0x4a6fd1], [21.0, "sock", 0x4a6fd1], [23, "towel", 0xf3e7cf],
  ];
  for (const [x, kind, c] of things) {
    const top = sag(x);
    const mat = plainMaterial(c);
    if (kind === "shirt") {
      g.add(mesh(new THREE.BoxGeometry(0.5, 0.55, 0.03), mat, x, top - 0.3, z, false));
      for (const s of [-1, 1]) {
        const sleeve = mesh(new THREE.BoxGeometry(0.22, 0.14, 0.03), mat, x + s * 0.33, top - 0.1, z, false);
        sleeve.rotation.z = -s * 0.5;
        g.add(sleeve);
      }
    } else if (kind === "towel") {
      g.add(mesh(new THREE.BoxGeometry(0.6, 0.7, 0.02), mat, x, top - 0.37, z, false));
      g.add(mesh(new THREE.BoxGeometry(0.6, 0.05, 0.025), plainMaterial(0xf3f1ea), x, top - 0.6, z, false));
    } else {
      g.add(mesh(new THREE.CapsuleGeometry(0.045, 0.22, 3, 6), mat, x, top - 0.17, z, false));
      g.add(mesh(new THREE.CapsuleGeometry(0.045, 0.08, 3, 6).rotateZ(Math.PI / 2), mat, x + 0.06, top - 0.32, z, false));
    }
    g.add(mesh(new THREE.BoxGeometry(0.025, 0.08, 0.04), woodMaterial("oak"), x, top - 0.01, z, false)); // the peg
  }
  return g;
}

/** A cork board of odd socks: "LOST SOCKS" (facing +Z at z). */
function lostSocks(cx: number, z: number): THREE.Group {
  const head = canvasTex(192, 40, (c) => {
    c.fillStyle = "#f3e7cf"; c.fillRect(0, 0, 192, 40);
    c.fillStyle = "#d9534f"; c.textAlign = "center"; c.font = "26px 'Caveat Brush', cursive"; c.fillText("LOST SOCKS", 96, 29);
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.3, 0.95, 0.04), woodMaterial("oak"), cx, 1.8, z + 0.02));
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.85, 0.02), plainMaterial(0xc19a6b), cx, 1.8, z + 0.04));
  g.add(mesh(new THREE.PlaneGeometry(0.62, 0.13), new THREE.MeshLambertMaterial({ map: head }), cx, 2.13, z + 0.052, false));
  const socks: Array<[number, number, number, number]> = [[-0.4, 1.78, 0xe8826e, 0.3], [-0.1, 1.72, 0x7cc26b, -0.2], [0.2, 1.8, 0x6b5b95, 0.15], [0.45, 1.7, 0xf2c14e, -0.35]];
  for (const [dx, y, c, rot] of socks) {
    const s = new THREE.Group();
    s.add(mesh(new THREE.CapsuleGeometry(0.05, 0.22, 3, 6), plainMaterial(c), 0, 0, 0, false));
    s.add(mesh(new THREE.CapsuleGeometry(0.05, 0.08, 3, 6).rotateZ(Math.PI / 2), plainMaterial(c), 0.06, -0.15, 0, false));
    s.position.set(cx + dx, y, z + 0.08);
    s.rotation.z = rot;
    g.add(s, mesh(new THREE.SphereGeometry(0.018, 5, 4), plainMaterial(0xd9534f), cx + dx, y + 0.15, z + 0.1, false));
  }
  return g;
}

/** A folded ironing board leaning against a wall (facing +Z at z). */
function ironingBoard(cx: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const board = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.35, 10, 1, false, 0, Math.PI), plainMaterial(0x9fd8c4), cx, 0.72, z + 0.08);
  board.scale.set(1, 1, 0.25);
  board.rotation.x = -0.12;
  g.add(board);
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.25, 4), metalMaterial(), cx + s * 0.1, 0.65, z + 0.13);
    leg.rotation.set(-0.12, 0, s * 0.08);
    g.add(leg);
  }
  return g;
}

/** The laundry rota: a little chalkboard (facing +Z at z). */
function laundryRota(cx: number, z: number): THREE.Group {
  const tex = canvasTex(176, 132, (c) => {
    c.fillStyle = "#2f3a34"; c.fillRect(0, 0, 176, 132);
    c.fillStyle = "#f3e7cf"; c.textAlign = "left";
    c.font = "20px 'Caveat Brush', cursive"; c.fillText("LAUNDRY", 12, 26);
    c.font = "16px 'Caveat Brush', cursive";
    c.fillText("Mon: whites", 12, 54); c.fillText("Wed: darks", 12, 76); c.fillText("Fri: towels", 12, 98);
    c.fillStyle = "#e9ac9c"; c.fillText("Sun: a sock vanishes", 12, 120);
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.72, 0.56, 0.04), woodMaterial("oak"), cx, 1.7, z + 0.02));
  g.add(mesh(new THREE.PlaneGeometry(0.64, 0.48), new THREE.MeshLambertMaterial({ map: tex }), cx, 1.7, z + 0.043, false));
  return g;
}

/** A high shelf over the machines: detergent, a pot of pegs and a trailing plant (facing +Z at z). */
function highShelf(x0: number, x1: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const y = 2.4;
  g.add(mesh(new THREE.BoxGeometry(x1 - x0, 0.05, 0.28), woodMaterial("pine"), (x0 + x1) / 2, y, z + 0.14));
  const colors = [0x4a6fd1, 0xe8826e, 0x7cc26b, 0xf2c14e];
  for (let i = 0; i < 4; i++) {
    const x = x0 + 0.5 + i * 0.45;
    g.add(mesh(new RoundedBoxGeometry(0.2, 0.3, 0.14, 1, 0.04), plainMaterial(colors[i]), x, y + 0.175, z + 0.14));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.16, 7), plainMaterial(0xe9d8bd), x1 - 1.4, y + 0.105, z + 0.14));
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.BoxGeometry(0.02, 0.1, 0.03), woodMaterial("oak"), x1 - 1.45 + i * 0.025, y + 0.22, z + 0.14, false));
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.15, 7), plainMaterial(0xb5653f), x1 - 0.5, y + 0.1, z + 0.14));
  for (let i = 0; i < 6; i++) {
    g.add(mesh(new THREE.IcosahedronGeometry(0.06, 0), plainMaterial(i % 2 ? 0x5f9a5a : 0x4f8a4c), x1 - 0.5 + Math.cos(i) * 0.08, y + 0.22, z + 0.14 + Math.sin(i) * 0.05));
  }
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.045, 0), plainMaterial(0x5f9a5a), x1 - 0.42, y - 0.05 - i * 0.09, z + 0.26));
  return g;
}

/** The family's laundry room (Level 6). */
function laundry(grid: Grid): THREE.Group {
  const g = new THREE.Group();
  const north: WallFace = { axis: "z", face: 1 };
  const sideWall = (o: THREE.Group, face: number, z: number, facing: 1 | -1): THREE.Group => {
    o.rotation.y = facing * (Math.PI / 2);
    o.position.set(face, 0, z);
    return onWall(o, { axis: "x", face });
  };
  // Over the machines, a high shelf; by the washer, the lost-socks board.
  g.add(onWall(highShelf(9.2, 17.8, 1), north));
  g.add(onWall(lostSocks(20.6, 1), north));
  g.add(onWall(laundryRota(5.5, 1), north));
  // The ironing board on the west wall, the rota on the east wall.
  g.add(sideWall(ironingBoard(0, 0), 1, 6.6, 1));
  g.add(sideWall(laundryRota(0, 0), grid.width - 1, 5, -1));
  // The high window the moonlight comes through, on the south wall (close view).
  const win = windowOnNorth(0, 1.4, 0);
  win.rotation.y = Math.PI;
  win.position.set(20.5, 0.3, grid.height - 1);
  win.userData.closeOnly = true;
  g.add(win);
  // The clothesline across the room (close view, so the overview stays clear).
  const line = clothesline(1.2, grid.width - 1.2, 7, 2.55);
  line.userData.closeOnly = true;
  g.add(line);
  return g;
}

// --- Level 7: the coquette bedroom ---

/** A low-poly ellipsoid (plush bodies and heads). */
function ellipsoid(rx: number, ry: number, rz: number, seg = 8): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.7))).scale(rx, ry, rz);
}

/** The bed itself: a quilted blush mattress over the whole frame, pillows, a ruffle, canopy posts with sheer drapes and bows. */
function canopyBed(x0: number, z0: number, x1: number, z1: number): THREE.Group {
  const g = new THREE.Group();
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  const top = 0.82;
  g.add(mesh(new RoundedBoxGeometry(w, 0.18, d, 2, 0.06), plainMaterial(0xfbf6ef), cx, top, cz));
  // The quilt over most of it, in soft squares, and a lace ruffle round its edge (short, so the gaps under the bed show).
  g.add(mesh(new RoundedBoxGeometry(w + 0.06, 0.08, d - 1.2, 2, 0.04), plainMaterial(0xf7c9d2), cx, top + 0.11, cz + 0.6));
  for (let i = 0; i < 6; i++) {
    for (let k = 0; k < 3; k++) {
      g.add(mesh(new THREE.SphereGeometry(0.025, 5, 4), plainMaterial(0xd9809a), x0 + 0.7 + i * ((w - 1.4) / 5), top + 0.16, z0 + 2.3 + k * ((d - 2.9) / 2), false));
    }
  }
  for (const side of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.03, 0.22, d - 1.2), plainMaterial(0xf7dbe0), cx + side * (w / 2 + 0.04), top - 0.04, cz + 0.6, false));
  g.add(mesh(new THREE.BoxGeometry(w + 0.06, 0.22, 0.03), plainMaterial(0xf7dbe0), cx, top - 0.04, z1 + 0.02, false));
  // Pillows: two big ones and a heart.
  for (const dx of [-1.4, 1.4]) g.add(mesh(new RoundedBoxGeometry(1.5, 0.3, 0.7, 2, 0.12), plainMaterial(0xfbf6ef), cx + dx, top + 0.22, z0 + 0.9));
  g.add(heart(0xf2b8c0, cx, top + 0.38, z0 + 1.25, 1.4));
  // Canopy posts at the corners, a rail round the top, sheer drapes at the head and bows on the posts.
  const post = plainMaterial(0xfbf6ef);
  const h = 2.6;
  for (const [x, z] of [[x0 + 0.1, z0 + 0.1], [x1 - 0.1, z0 + 0.1], [x0 + 0.1, z1 - 0.1], [x1 - 0.1, z1 - 0.1]]) {
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, h, 8), post, x, h / 2, z));
    g.add(bow(0xd9809a, x, 1.6, z + (z > cz ? 0.07 : -0.07), 1));
  }
  for (const z of [z0 + 0.1, z1 - 0.1]) g.add(mesh(new THREE.BoxGeometry(w - 0.2, 0.06, 0.06), post, cx, h, z));
  for (const x of [x0 + 0.1, x1 - 0.1]) g.add(mesh(new THREE.BoxGeometry(0.06, 0.06, d - 0.2), post, x, h, cz));
  const sheer = new THREE.MeshLambertMaterial({ color: 0xf9dfe5, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  for (const x of [x0 + 0.5, x1 - 0.5]) {
    const drape = new THREE.Mesh(new THREE.PlaneGeometry(0.8, h - 0.9, 6, 1), sheer);
    const pos = drape.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 18) * 0.04);
    drape.geometry.computeVertexNormals();
    drape.position.set(x, h - (h - 0.9) / 2, z0 + 0.12);
    g.add(drape);
  }
  return g;
}

/** A framed print of a pink heart, or a bow, on the wall (facing +Z at z). */
function heartFrame(cx: number, y: number, z: number, color: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.46, 0.56, 0.04), plainMaterial(0xe8b923), cx, y, z + 0.02));
  g.add(mesh(new THREE.PlaneGeometry(0.38, 0.48), plainMaterial(0xfbf6ef), cx, y, z + 0.042, false));
  g.add(heart(color, cx, y + 0.02, z + 0.04, 0.8));
  return g;
}

/** A shelf of plushies: a bear, a bunny and a little cat that looks suspiciously like Sir Crumbs (facing +Z at z). */
function plushShelf(cx: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.5, 0.05, 0.3), woodMaterial("painted"), cx, 1.9, z + 0.15));
  const plush = (x: number, c: number, ears: "round" | "long" | "cat"): void => {
    const m = plainMaterial(c);
    g.add(mesh(ellipsoid(0.13, 0.14, 0.12), m, x, 2.06, z + 0.15));
    g.add(mesh(ellipsoid(0.1, 0.09, 0.09), m, x, 2.27, z + 0.17));
    for (const s of [-1, 1]) {
      if (ears === "round") g.add(mesh(new THREE.SphereGeometry(0.04, 6, 4), m, x + s * 0.07, 2.35, z + 0.16));
      else if (ears === "long") g.add(mesh(ellipsoid(0.03, 0.1, 0.02, 5), m, x + s * 0.04, 2.42, z + 0.16));
      else g.add(mesh(new THREE.ConeGeometry(0.035, 0.07, 4), m, x + s * 0.06, 2.36, z + 0.16));
    }
  };
  plush(cx - 0.5, 0xd9b48a, "round");
  plush(cx, 0xfbf6ef, "long");
  plush(cx + 0.5, 0xe8893a, "cat");
  return g;
}

/** The coquette bedroom (Level 7, the finale). */
function bedroom(grid: Grid): THREE.Group {
  const g = new THREE.Group();
  const north: WallFace = { axis: "z", face: 1 };
  const sideWall = (o: THREE.Group, face: number, z: number, facing: 1 | -1): THREE.Group => {
    o.rotation.y = facing * (Math.PI / 2);
    o.position.set(face, 0, z);
    return onWall(o, { axis: "x", face });
  };
  // The canopy bed over its frame (9–16, 1–6).
  g.add(canopyBed(9, 1, 17, 7));
  // Pastel bunting and fairy lights along the back wall, heart prints, a plush shelf.
  g.add(onWall(bunting(1.2, 8.6, 2.55, 1), north));
  g.add(onWall(bunting(17.4, 24.8, 2.55, 1), north));
  g.add(onWall(heartFrame(5.5, 1.75, 1, 0xf2b8c0), north));
  g.add(onWall(heartFrame(6.3, 1.95, 1, 0xcfe3f0), north));
  g.add(onWall(plushShelf(20.5, 1), north));
  // A heart print and a hallway-style oval mirror on the side walls.
  g.add(sideWall(heartFrame(0, 1.8, 0, 0xe9d3f2), 1, 5.5, 1));
  g.add(sideWall(hallMirror(0, 0), grid.width - 1, 4, -1));
  // The moonlit window over the yellow rug, on the south wall (close view).
  const win = windowOnNorth(0, 1.9, 0);
  win.rotation.y = Math.PI;
  win.position.set(11.5, 0, grid.height - 1);
  win.userData.closeOnly = true;
  g.add(win);
  return g;
}

const DECOR: Record<string, (grid: Grid) => THREE.Group> = { mudroom, hallway, shop, study, living_room, laundry, bedroom };

export function buildDecor(level: LevelDef, grid: Grid): THREE.Group {
  const g = DECOR[level.key]?.(grid) ?? new THREE.Group();
  g.name = "decor";
  return g;
}

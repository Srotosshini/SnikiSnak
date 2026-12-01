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
import { cupcake, layerCake, photoTexture } from "./Furniture";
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

const DECOR: Record<string, (grid: Grid) => THREE.Group> = { mudroom, hallway, shop };

export function buildDecor(level: LevelDef, grid: Grid): THREE.Group {
  const g = DECOR[level.key]?.(grid) ?? new THREE.Group();
  g.name = "decor";
  return g;
}

// smooth toon shapes with painted fur, for the characters that get close-ups

import * as THREE from "three";
import { cuteTexture } from "./cuteFace";

export const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

// smooth toon mesh. no receiveShadow, his own shadow made ugly dark patches on his face
export function soft(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}
export const round = (): THREE.SphereGeometry => new THREE.SphereGeometry(1, 24, 18);
export const bare = <T extends THREE.Object3D>(o: T): T => { o.userData.noOutline = true; return o; };

export function painted(w: number, h: number, base: number, draw: (g: CanvasRenderingContext2D) => void): THREE.MeshToonMaterial {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = css(base);
    g.fillRect(0, 0, w, h);
    draw(g);
  }
  return cuteTexture(canvas);
}

// the toon look goes blue under the moon in the levels, so swap it for the plain material everything else there has
export function forLevels(root: THREE.Object3D, brightness: number): void {
  const swapped = new Map<THREE.Material, THREE.MeshLambertMaterial>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshToonMaterial)) return;
    const from = o.material;
    let to = swapped.get(from);
    if (!to) swapped.set(from, to = new THREE.MeshLambertMaterial({ color: from.color.clone().multiplyScalar(brightness), map: from.map }));
    o.material = to;
    o.receiveShadow = true;
  });
}

// a stripe that's fat in the middle and pointy at both ends
export function stripe(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number, bend = 0): void {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(mx + nx * (bend + width), my + ny * (bend + width), x1, y1);
  g.quadraticCurveTo(mx + nx * (bend - width), my + ny * (bend - width), x0, y0);
  g.fill();
}

// move every vertex, then smooth the normals (also across the texture seam)
export function sculpt(geo: THREE.BufferGeometry, fn: (p: THREE.Vector3) => void): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); fn(p); pos.setXYZ(i, p.x, p.y, p.z); }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const sums = new Map<string, THREE.Vector3>();
  const key = (i: number): string => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = key(i), s = sums.get(k) ?? new THREE.Vector3();
    sums.set(k, s.add(p.fromBufferAttribute(nor, i)));
  }
  for (const s of sums.values()) s.normalize();
  for (let i = 0; i < pos.count; i++) {
    const s = sums.get(key(i));
    if (s) nor.setXYZ(i, s.x, s.y, s.z);
  }
  return geo;
}

// soft pointy shape with a rounded tip, for ears and cheek fluff
export function petal(radius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const k = i / 14;
    pts.push(new THREE.Vector2(radius * Math.pow(1 - k, 0.72) * (1 + 0.25 * k), (k - 0.5) * height));
  }
  return new THREE.LatheGeometry(pts, 20);
}

// a tube whose thickness changes along the way
export function tube(points: THREE.Vector3[], radius: (k: number) => number, mat: THREE.Material): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const N = 32, around = 16;
  const geo = new THREE.TubeGeometry(curve, N, 1, around, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= N; i++) {
    const c = curve.getPointAt(i / N), r = radius(i / N);
    for (let j = 0; j <= around; j++) {
      const at = i * (around + 1) + j;
      pos.setXYZ(at, c.x + (pos.getX(at) - c.x) * r, c.y + (pos.getY(at) - c.y) * r, c.z + (pos.getZ(at) - c.z) * r);
    }
  }
  return soft(geo, mat);
}

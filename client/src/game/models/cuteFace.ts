// Shared bits for the cute low-poly figurines (Start Screen Brief, Section 3):
// a toon material with a 3-step gradient, soft warm-brown outlines, and the
// cute face every character uses (glossy eyes with two highlights, blush and a
// tiny mouth), so all the faces match.

import * as THREE from "three";
import { outlineFor } from "../../render/Toon";
import { COLORS, OUTLINE_THICKNESS, SEGMENTS, TOON_STEPS } from "../../startScreen/startScreenConfig";

let gradient: THREE.DataTexture | null = null;
function steps(): THREE.DataTexture {
  if (!gradient) {
    const data = new Uint8Array(TOON_STEPS.map((v) => Math.round(v * 255)));
    gradient = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.generateMipmaps = false;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const mats = new Map<number, THREE.MeshToonMaterial>();
/** A shared flat-shaded toon material in one colour. */
export function cuteMat(color: number): THREE.MeshToonMaterial {
  let m = mats.get(color);
  if (!m) { m = new THREE.MeshToonMaterial({ color, gradientMap: steps() }); mats.set(color, m); }
  return m;
}

const outlineMat = new THREE.MeshBasicMaterial({ color: COLORS.outline, side: THREE.BackSide });

/** A toon mesh, placed and optionally scaled. Outlines are added later with `outline()`. */
export function part(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx): THREE.Mesh {
  // Flat shading: un-shared vertices with one normal per face, so every facet catches the light.
  const flat = geo.index ? geo.toNonIndexed() : geo;
  flat.computeVertexNormals();
  const m = new THREE.Mesh(flat, cuteMat(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Build a left/right pair (side -1 then +1). */
export function pair<T>(make: (side: -1 | 1) => T): [T, T] {
  return [make(-1), make(1)];
}

/** A low-poly sphere (radius 1 unless given). */
export const ball = (r = 1): THREE.SphereGeometry => new THREE.SphereGeometry(r, SEGMENTS.sphere[0], SEGMENTS.sphere[1]);

/** Give every toon mesh under `root` the soft brown outline (call once the model is built and scaled). */
export function outline(root: THREE.Object3D, thickness = OUTLINE_THICKNESS): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial && o.userData.noOutline !== true) meshes.push(o);
  });
  for (const m of meshes) {
    const o = outlineFor(m, thickness);
    o.material = outlineMat;
    m.add(o);
  }
}

/** Put a face piece on the surface of a sphere of radius `r` (centred at the origin), facing outward. */
export function onSphere(obj: THREE.Object3D, r: number, x: number, y: number, lift = 0.004): THREE.Object3D {
  const z = Math.sqrt(Math.max(0.0001, r * r - x * x - y * y));
  const n = new THREE.Vector3(x, y, z).normalize();
  obj.position.copy(n.clone().multiplyScalar(r + lift));
  obj.lookAt(n.clone().multiplyScalar(r * 2));
  return obj;
}

const basic = (color: number, opacity = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

/** A glossy black eye with one big and one small white highlight (faces +Z). */
export function glossyEye(r: number): THREE.Group {
  const g = new THREE.Group();
  const eye = new THREE.Mesh(ball(1), basic(COLORS.eye));
  eye.scale.set(r, r * 1.25, r * 0.45);
  const big = new THREE.Mesh(new THREE.CircleGeometry(r * 0.36, 8), basic(COLORS.highlight));
  big.position.set(r * 0.32, r * 0.42, r * 0.46);
  const small = new THREE.Mesh(new THREE.CircleGeometry(r * 0.17, 6), basic(COLORS.highlight));
  small.position.set(-r * 0.3, -r * 0.35, r * 0.46);
  g.add(eye, big, small);
  return g;
}

/** A thin brown line along points (mouths, closed eyes). */
function inkLine(points: THREE.Vector3[], radius: number): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 4, false), basic(COLORS.outline));
}

export interface FaceOpts {
  /** Head radius (the face is laid on a sphere of this size). */
  radius: number;
  eyeSize: number;
  /** Eye spacing from the middle, and height, as fractions of the radius. */
  eyeX: number;
  eyeY: number;
  mouth: "w" | "dot";
  /** Closed sleepy eyes (curved arcs) instead of open ones. */
  closed?: boolean;
  /** Half-lidded: a lid of this colour covers the top of each eye. */
  lid?: number;
  blush?: boolean;
}

/** The cute face, built facing +Z on a sphere at the origin. Named parts: "eyeL", "eyeR", "mouth", "blush". */
export function cuteFace(o: FaceOpts): THREE.Group {
  const g = new THREE.Group();
  const r = o.radius;
  const ex = o.eyeX * r, ey = o.eyeY * r;
  ([-1, 1] as const).forEach((side) => {
    let eye: THREE.Object3D;
    if (o.closed) {
      // A sleepy "∩" arc.
      const w = o.eyeSize * 1.1;
      eye = inkLine([new THREE.Vector3(-w, 0, 0), new THREE.Vector3(-w * 0.55, w * 0.55, 0), new THREE.Vector3(0, w * 0.7, 0),
        new THREE.Vector3(w * 0.55, w * 0.55, 0), new THREE.Vector3(w, 0, 0)], o.eyeSize * 0.16);
    } else {
      eye = glossyEye(o.eyeSize);
      if (o.lid !== undefined) {
        const lid = new THREE.Mesh(new THREE.SphereGeometry(o.eyeSize * 1.08, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.42), new THREE.MeshBasicMaterial({ color: o.lid }));
        lid.scale.set(1, 1.25, 0.6);
        lid.rotation.x = 0.35;
        eye.add(lid);
      }
    }
    eye.name = side < 0 ? "eyeL" : "eyeR";
    g.add(onSphere(eye, r, side * ex, ey));
    if (o.blush !== false) {
      const b = new THREE.Mesh(new THREE.CircleGeometry(o.eyeSize * 0.75, 10), basic(COLORS.blush, 0.6));
      b.name = "blush";
      b.scale.set(1.25, 0.8, 1);
      g.add(onSphere(b, r, side * (ex + o.eyeSize * 0.45), ey - o.eyeSize * 1.75, 0.006));
    }
  });
  const m = o.eyeSize * 0.55;
  const mouth = o.mouth === "w"
    ? inkLine([new THREE.Vector3(-m, m * 0.35, 0), new THREE.Vector3(-m * 0.5, -m * 0.25, 0), new THREE.Vector3(0, m * 0.2, 0),
      new THREE.Vector3(m * 0.5, -m * 0.25, 0), new THREE.Vector3(m, m * 0.35, 0)], o.eyeSize * 0.11)
    : new THREE.Mesh(ball(o.eyeSize * 0.22), basic(COLORS.outline));
  mouth.name = "mouth";
  g.add(onSphere(mouth, r, 0, ey - o.eyeSize * 2.0));
  return g;
}

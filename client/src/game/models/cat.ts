// sleeping Sir Crumbs for the start screen. he's smooth instead of faceted like the others because he's
// huge on screen, and his stripes are painted on

import * as THREE from "three";
import { LAYOUT, COLORS } from "../../startScreen/startScreenConfig";
import { cuteFace, cuteMat, glossyEye, onSphere, outline } from "./cuteFace";
import { bare, css, painted, petal, round, sculpt, soft, stripe, tube } from "./soft";

const C = COLORS.cat;
const L = LAYOUT.cat;

export interface CatModel {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  ears: [THREE.Object3D, THREE.Object3D];
  openEye: THREE.Object3D;
  tail: THREE.Group;
  tailTip: THREE.Object3D;
  // the end of the tail, pivoting where it joins: flick this
  tailEnd: THREE.Group;
  // where the nose is, in head space (the z's float up from here)
  nose: THREE.Object3D;
}

const smooth = (a: number, b: number, v: number): number => THREE.MathUtils.smoothstep(v, a, b);

function buildBody(): THREE.Group {
  const [sx, sy, sz] = L.bodyScale;
  const [bx, by, bz] = L.bodyCentre;
  const body = new THREE.Group();
  body.name = "body";
  body.position.set(bx, 0, bz);

  // across = round him (0.5 is the spine, 0.25 the side we see), down = neck to tail
  const W = 1024, H = 1024;
  const coat = painted(W, H, C.orange, (g) => {
    g.fillStyle = css(C.belly);
    g.beginPath();
    g.ellipse(W * 0.07, H * 0.45, W * 0.11, H * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css(C.stripes);
    L.stripes.forEach((at, i) => {
      const reach = 0.17 + 0.035 * (i % 2);
      stripe(g, W * (0.5 - reach), H * at, W * (0.5 + reach), H * at, H * 0.034);
    });
    // a few short ones lower down, between the long ones
    L.stripes.slice(1).forEach((at, i) => {
      const y = H * ((at + L.stripes[i]) / 2);
      stripe(g, W * 0.2, y, W * 0.31, y, H * 0.02);
      stripe(g, W * 0.69, y, W * 0.8, y, H * 0.02);
    });
  });
  const loaf = sculpt(new THREE.SphereGeometry(1, 48, 36).rotateZ(Math.PI / 2), (p) => {
    const big = 0.84 + 0.2 * smooth(0.1, 0.75, (p.x + 1) / 2); // narrow shoulders, big bum
    p.z = p.z * big * sz + L.curl * p.x * p.x;
    p.y = p.y * big * sy * (p.y < 0 ? 0.9 : 1);
    p.x *= sx;
  });
  body.add(soft(loaf, coat, 0, by, 0));

  // the back leg, tucked in
  const leg = L.haunch;
  const thigh = painted(512, 512, C.orange, (g) => {
    g.fillStyle = css(C.stripes);
    for (const y of [0.24, 0.38]) stripe(g, 512 * 0.12, 512 * y, 512 * 0.34, 512 * (y - 0.03), 18, -14);
  });
  const haunch = soft(round(), thigh, ...leg.at, ...leg.size);
  haunch.rotation.z = -0.2;
  body.add(haunch, soft(round(), cuteMat(C.belly), ...leg.foot, 0.3, 0.15, 0.19));
  return body;
}

function buildPaws(root: THREE.Group): void {
  const ink = new THREE.MeshBasicMaterial({ color: COLORS.outline });
  for (const [x, y, z] of L.paws) {
    const paw = new THREE.Group();
    paw.position.set(x, y, z);
    paw.rotation.y = L.headTurn;
    // arm going back under him, then a cream sock
    paw.add(soft(new THREE.CapsuleGeometry(0.17, 0.5, 6, 16).rotateX(Math.PI / 2), cuteMat(C.orange), 0, 0.02, -0.3));
    paw.add(soft(round(), cuteMat(C.belly), 0, 0, 0.05, 0.235, 0.17, 0.23));
    for (const dx of [-0.075, 0.075]) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.075, 3, 6), ink);
      toe.position.set(dx, 0.03, 0.262);
      toe.rotation.x = -0.35;
      paw.add(toe);
    }
    root.add(paw);
  }
}

// the levels use this head too
export function buildHead(): Pick<CatModel, "head" | "ears" | "nose" | "openEye"> & { fluff: THREE.Object3D[] } {
  const R = L.headRadius;
  const head = new THREE.Group();
  head.name = "head";
  head.position.set(...L.headCentre);
  head.rotation.y = L.headTurn;

  // painted face. the front of the head is a quarter of the way across, q pixels = one head radius
  const W = 2048, H = 1024, q = W / (Math.PI * 2);
  const fur = painted(W, H, C.orange, (g) => {
    const X = (x: number): number => W / 4 + x * q;
    const Y = (y: number): number => H / 2 - y * q;
    const blob = (x: number, y: number, rx: number, ry: number, turn = 0): void => {
      g.beginPath();
      g.ellipse(X(x), Y(y), q * rx, q * ry, turn, 0, Math.PI * 2);
      g.fill();
    };
    g.fillStyle = css(C.belly);
    for (const side of [-1, 1]) blob(side * 0.15, -0.34, 0.25, 0.21, side * 0.25);
    blob(0, -0.56, 0.26, 0.22);
    blob(0, -0.16, 0.1, 0.16);
    g.fillStyle = css(C.stripes);
    stripe(g, X(0), Y(0.38), X(0), Y(0.98), q * 0.085);
    for (const side of [-1, 1]) {
      stripe(g, X(side * 0.19), Y(0.45), X(side * 0.36), Y(0.95), q * 0.07);
      stripe(g, X(side * 0.8), Y(-0.02), X(side * 1.5), Y(0.1), q * 0.05, side * q * 0.04);
      stripe(g, X(side * 0.82), Y(-0.24), X(side * 1.5), Y(-0.24), q * 0.05, side * q * 0.03);
    }
  });
  const skull = sculpt(new THREE.SphereGeometry(1, 56, 40), (p) => {
    // chubby cheeks (only at the sides, so the face stays put), a little muzzle and a flat chin
    const cheek = Math.exp(-(((p.y + 0.28) / 0.36) ** 2)) * smooth(0.45, 0.85, Math.abs(p.x));
    const muzzle = p.z > 0 ? Math.exp(-(p.x ** 2 + (p.y + 0.3) ** 2) / 0.045) : 0;
    p.x *= 1 + 0.16 * cheek;
    p.z += 0.07 * muzzle;
    if (p.y < -0.5) p.y = -0.5 + (p.y + 0.5) * 0.8;
    p.multiplyScalar(R);
  });
  head.add(soft(skull, fur));

  // fluff on the cheeks
  const fluff: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    for (const [y, out, size] of [[-0.2, 1.08, 1], [-0.4, 1.0, 0.85]]) {
      const tuft = soft(petal(R * 0.15 * size, R * 0.36 * size), cuteMat(C.orange), side * R * out, R * y, R * 0.02, 1, 1, 0.7);
      tuft.rotation.z = -side * (Math.PI / 2 + 0.3 + (y < -0.3 ? 0.25 : 0));
      head.add(tuft);
      fluff.push(tuft);
    }
  }

  const E = L.ears;
  const ears = ([-1, 1] as const).map((side) => {
    const ear = new THREE.Group();
    ear.add(soft(petal(E.radius, E.height), cuteMat(C.orange), 0, 0, 0, 1, 1, 0.5));
    ear.add(bare(soft(petal(E.inner[0], E.inner[1]), cuteMat(C.pink), 0, -E.height * 0.08, E.radius * 0.36, 1, 1, 0.4)));
    ear.position.set(side * R * E.spread, R * E.up, -R * 0.02);
    ear.rotation.set(-0.08, side * 0.25, -side * (E.tilt + (side > 0 ? 0.06 : 0)));
    ear.name = side < 0 ? "earL" : "earR";
    head.add(ear);
    return ear;
  }) as [THREE.Group, THREE.Group];

  // the sleeping face
  const face = cuteFace({ radius: R, eyeSize: R * 0.113, eyeX: 0.36, eyeY: 0.02, mouth: "w", closed: true });
  const mouth = face.getObjectByName("mouth");
  if (mouth) { onSphere(mouth, R, 0, -R * 0.315, R * 0.115); mouth.scale.set(1.8, 1.8, 1); }
  head.add(face); // after the mouth, or it gets aimed wrong
  const nose = bare(soft(round(), cuteMat(C.pink), 0, 0, 0, R * 0.075, R * 0.05, R * 0.04));
  nose.name = "nose";
  head.add(onSphere(nose, R, 0, -R * 0.19, R * 0.05));
  const white = new THREE.MeshBasicMaterial({ color: C.belly });
  for (const side of [-1, 1]) {
    [0.12, -0.02, -0.16].forEach((lift, i) => {
      const y = -R * (0.27 + i * 0.06);
      const a = new THREE.Vector3(side * R * 0.46, y, R * 0.9);
      const b = new THREE.Vector3(side * R * 1.2, y + R * lift, R * 0.78);
      const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, R * 0.04, R * 0.08));
      head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 10, 0.0075, 5), white));
    });
  }

  // the hidden open eye (right), scaled to 0 until he peeks
  const openEye = glossyEye(R * 0.17);
  openEye.name = "openEye";
  onSphere(openEye, R, R * 0.36, R * 0.04, 0.012);
  openEye.scale.setScalar(0.0001);
  head.add(openEye);
  // tip the face up toward the camera
  const tipped = new THREE.Group();
  tipped.rotation.x = -L.headTip;
  tipped.add(...head.children);
  head.add(tipped);
  return { head, ears, nose, openEye, fluff };
}

function buildTail(): Pick<CatModel, "tail" | "tailEnd" | "tailTip"> {
  const tail = new THREE.Group();
  tail.name = "tail";
  const curve = new THREE.CatmullRomCurve3(L.tail.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const [r0, r1] = L.tailRadius;
  const radius = (k: number): number => THREE.MathUtils.lerp(r0, r1, k) + 0.03 * Math.sin(k * Math.PI);
  const JOINT = 0.72;
  const bands = (at: number[], width: number): THREE.Material => painted(512, 16, C.orange, (g) => {
    g.fillStyle = css(C.stripes);
    for (const a of at) g.fillRect(512 * a, 0, 512 * width, 16);
  });
  const points = (from: number, to: number): THREE.Vector3[] =>
    Array.from({ length: 9 }, (_, i) => curve.getPointAt(Math.min(1, from + (to - from) * (i / 8))));

  tail.add(tube(points(0, JOINT), (k) => radius(k * JOINT), bands([0.2, 0.46, 0.72], 0.1)));
  const tailEnd = new THREE.Group();
  tailEnd.name = "tailEnd";
  tailEnd.position.copy(curve.getPointAt(JOINT));
  const local = points(JOINT, 1).map((p) => p.sub(tailEnd.position));
  tailEnd.add(tube(local, (k) => radius(JOINT + (1 - JOINT) * k), bands([0.22], 0.24)));
  // hides the gap when it flicks
  tailEnd.add(bare(soft(round(), cuteMat(C.orange), 0, 0, 0, radius(JOINT) * 0.99)));
  const tip = local[local.length - 1];
  const tailTip = soft(round(), cuteMat(C.belly), tip.x, tip.y, tip.z, r1 * 1.25);
  tailTip.name = "tailTip";
  tailEnd.add(tailTip);
  tail.add(tailEnd);
  return { tail, tailEnd, tailTip };
}

export function buildCat(): CatModel {
  const root = new THREE.Group();
  root.name = "sirCrumbs";
  const body = buildBody();
  const { fluff: _, ...h } = buildHead();
  const t = buildTail();
  root.add(body, h.head, t.tail);
  buildPaws(root);

  // collar and bell
  const K = L.collar;
  const collar = soft(new THREE.TorusGeometry(K.radius, 0.07, 10, 32), cuteMat(C.collar), ...K.at);
  collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...K.facing).normalize());
  root.add(collar, soft(round(), cuteMat(C.bell), ...K.bell, 0.1));

  outline(root);
  return { root, body, ...h, ...t };
}

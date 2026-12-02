// Sir Crumbs in the levels. same head as on the start screen, on a chubby body with legs that walk

import * as THREE from "three";
import { COLORS, LAYOUT } from "../../startScreen/startScreenConfig";
import { buildHead } from "./cat";
import { cuteMat, glossyEye, onSphere, outline } from "./cuteFace";
import { bare, css, forLevels, painted, petal, round, sculpt, soft, stripe, tube } from "./soft";

const C = COLORS.cat;
const HEAD = 0.5;
const OUTLINE = 0.02;
const BRIGHTNESS = 0.92;

export interface CatEye {
  open: THREE.Group;
  // the black ball, it glows when the lights are out
  ball: THREE.Mesh;
  // rotation.x: 0 is half shut, -1.3 is wide open. the holder's rotation.z slants it
  lid: THREE.Object3D;
  lidHolder: THREE.Group;
  // the sleepy arc
  shut: THREE.Mesh;
}

export interface WalkingCat {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  // front left, front right, back left, back right. they swing from the hip
  legs: THREE.Group[];
  ears: THREE.Object3D[];
  eyes: CatEye[];
}

function buildTorso(): THREE.Object3D[] {
  // across = round him (0.5 is the spine), down = neck to tail
  const W = 1024, H = 1024;
  const coat = painted(W, H, C.orange, (g) => {
    g.fillStyle = css(C.belly);
    for (const x of [0, W]) {
      g.beginPath();
      g.ellipse(x, H * 0.4, W * 0.13, H * 0.36, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = css(C.stripes);
    [0.28, 0.41, 0.54, 0.67].forEach((at, i) => {
      const reach = 0.19 + 0.04 * (i % 2);
      stripe(g, W * (0.5 - reach), H * at, W * (0.5 + reach), H * at, H * 0.045);
    });
    for (const at of [0.345, 0.475, 0.605]) {
      stripe(g, W * 0.18, H * at, W * 0.29, H * at, H * 0.026);
      stripe(g, W * 0.71, H * at, W * 0.82, H * at, H * 0.026);
    }
  });
  const loaf = sculpt(new THREE.SphereGeometry(1, 40, 30).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), (p) => {
    const big = 0.88 + 0.17 * THREE.MathUtils.smoothstep(-p.z, -0.3, 0.7); // big bum
    p.set(p.x * 0.5 * big, p.y * 0.43 * big, p.z * 0.82);
  });
  const parts: THREE.Object3D[] = [soft(loaf, coat, 0, 0.68, -0.05)];
  // fluffy chest
  parts.push(soft(round(), cuteMat(C.belly), 0, 0.62, 0.5, 0.29, 0.28, 0.25));
  const collar = soft(new THREE.TorusGeometry(0.33, 0.055, 10, 28), cuteMat(C.collar), 0, 0.74, 0.55);
  collar.rotation.x = 0.95;
  parts.push(collar, soft(round(), cuteMat(C.bell), 0, 0.5, 0.79, 0.075));
  return parts;
}

function buildLeg(side: number, front: boolean): THREE.Group {
  const leg = new THREE.Group();
  leg.position.set(side * 0.27, 0.44, front ? 0.42 : -0.46);
  const ink = new THREE.MeshBasicMaterial({ color: COLORS.outline });
  if (!front) leg.add(soft(round(), cuteMat(C.orange), side * 0.06, 0.06, 0.04, 0.2, 0.25, 0.27));
  leg.add(soft(new THREE.CapsuleGeometry(0.135, 0.2, 6, 16), cuteMat(C.orange), 0, -0.14, 0));
  leg.add(soft(round(), cuteMat(C.belly), 0, -0.33, 0.04, 0.165, 0.115, 0.195));
  for (const dx of [-0.05, 0.05]) {
    const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.045, 3, 6), ink);
    toe.position.set(dx, -0.325, 0.226);
    toe.rotation.x = -0.35;
    leg.add(toe);
  }
  return leg;
}

function buildTail(): THREE.Group {
  const tail = new THREE.Group();
  tail.position.set(0, 0.8, -0.78);
  const bands = painted(512, 16, C.orange, (g) => {
    g.fillStyle = css(C.stripes);
    for (const at of [0.2, 0.42, 0.64]) g.fillRect(512 * at, 0, 512 * 0.1, 16);
  });
  const path = [[0, -0.06, 0.1], [0, 0, -0.14], [0, 0.2, -0.32], [0, 0.48, -0.34], [0, 0.74, -0.2], [0, 0.86, -0.02]]
    .map(([x, y, z]) => new THREE.Vector3(x, y, z));
  tail.add(tube(path, (k) => 0.1 + 0.025 * Math.sin(k * Math.PI), bands));
  tail.add(soft(round(), cuteMat(C.belly), 0, 0.86, -0.02, 0.125));
  return tail;
}

function buildEyes(face: THREE.Object3D, R: number): CatEye[] {
  return [-1, 1].map((side) => {
    const r = R * 0.16;
    const open = glossyEye(r);
    onSphere(open, R, side * R * 0.37, R * 0.03, 0.01);
    // keep the shine below his sleepy lids
    open.children[1].position.set(r * 0.28, r * 0.12, r * 0.47);
    open.children[2].position.set(-r * 0.3, -r * 0.5, r * 0.43);
    const lidHolder = new THREE.Group();
    lidHolder.scale.set(r * 1.12, r * 1.36, r * 0.68);
    const lid = new THREE.Group();
    lid.add(bare(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), cuteMat(C.orange))));
    const edge = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 20, Math.PI), new THREE.MeshBasicMaterial({ color: COLORS.outline }));
    edge.rotation.x = Math.PI / 2;
    lid.add(edge);
    lidHolder.add(lid);
    open.add(lidHolder);
    face.add(open);
    const shut = face.getObjectByName(side < 0 ? "eyeL" : "eyeR") as THREE.Mesh;
    return { open, ball: open.children[0] as THREE.Mesh, lid, lidHolder, shut };
  });
}

// faces +Z, about as long as two tiles
export function buildWalkingCat(): WalkingCat {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const legs = [[-1, true], [1, true], [-1, false], [1, false]].map(([side, front]) => buildLeg(side as number, front as boolean));
  const tail = buildTail();
  body.add(...buildTorso(), ...legs, tail);
  outline(body, OUTLINE);

  const h = buildHead();
  const R = LAYOUT.cat.headRadius, k = HEAD / R;
  h.openEye.removeFromParent(); // that's for the start screen peek
  for (const o of h.fluff) o.removeFromParent(); // looks like thorns from the side
  h.head.position.set(0, 0, 0);
  h.head.rotation.set(0, 0, 0);
  h.head.scale.setScalar(k);
  const eyes = buildEyes(h.head.children[0], R);
  // a bit of fluff on top
  for (const [x, lean] of [[-0.07, 0.4], [0.05, -0.25]]) {
    const tuft = soft(petal(R * 0.08, R * 0.26), cuteMat(C.orange), x * R, R * 1.03, R * 0.12, 1, 1, 0.7);
    tuft.rotation.z = lean;
    h.head.children[0].add(tuft);
  }
  outline(h.head, OUTLINE / k);
  const head = new THREE.Group();
  head.add(h.head);
  body.add(head);

  forLevels(root, BRIGHTNESS);
  h.head.traverse((o) => { o.receiveShadow = false; });
  return { root, body, head, tail, legs, ears: h.ears, eyes };
}

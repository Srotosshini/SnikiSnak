// Pip the raccoon. the start screen, the cutscenes and the levels all use this one

import * as THREE from "three";
import { COLORS } from "../../startScreen/startScreenConfig";
import { cuteFace, cuteMat, onSphere, outline, part } from "./cuteFace";
import { bare, css, painted, petal, round, sculpt, soft, tube } from "./soft";

const C = COLORS.pip;

export interface SmugglerModel { root: THREE.Group; body: THREE.Group; head: THREE.Group; hand: THREE.Object3D; cap?: THREE.Object3D }

// `sign`: one paw up to hold the start screen sign, and the bottle cap
export function buildPip(sign = true, outlineThickness?: number): SmugglerModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = "body";
  root.add(body);

  // round little body with a cream tummy
  const coat = painted(512, 256, C.grey, (g) => {
    g.fillStyle = css(C.cream);
    g.beginPath();
    g.ellipse(128, 146, 56, 70, 0, 0, Math.PI * 2);
    g.fill();
  });
  body.add(soft(sculpt(new THREE.SphereGeometry(1, 28, 20), (p) => {
    const w = 1 - 0.2 * THREE.MathUtils.smoothstep(p.y, -0.3, 0.9);
    p.set(p.x * 0.15 * w, p.y * 0.125, p.z * 0.138 * w);
  }), coat, 0, 0.128, 0));
  for (const side of [-1, 1]) {
    body.add(soft(round(), cuteMat(C.mask), side * 0.075, 0.022, 0.085, 0.045, 0.026, 0.056)); // feet
    const up = sign && side > 0;
    const arm = new THREE.Group();
    arm.position.set(side * (up ? 0.12 : 0.115), up ? 0.19 : 0.175, 0.05);
    arm.rotation.set(up ? -0.3 : -0.6, 0, up ? 1.8 : side * 0.15);
    arm.add(soft(new THREE.CapsuleGeometry(0.03, 0.035, 6, 12), cuteMat(C.grey), 0, -0.025, 0));
    arm.add(soft(round(), cuteMat(C.mask), 0, -0.062, 0, 0.032));
    body.add(arm);
  }

  // big fluffy ringed tail
  const tail = new THREE.Group();
  tail.name = "tail";
  tail.position.set(0.05, 0.07, -0.09);
  const rings = painted(512, 16, C.grey, (g) => {
    g.fillStyle = css(C.rings);
    for (const at of [0.2, 0.46, 0.72]) g.fillRect(512 * at, 0, 512 * 0.13, 16);
  });
  const path = [[0, 0, 0], [0.09, -0.005, -0.05], [0.16, 0.06, -0.07], [0.17, 0.16, -0.06], [0.14, 0.24, -0.05]]
    .map(([x, y, z]) => new THREE.Vector3(x, y, z));
  tail.add(tube(path, (k) => 0.035 + 0.034 * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI * 0.75), rings));
  tail.add(soft(round(), cuteMat(C.rings), 0.14, 0.24, -0.05, 0.058, 0.056, 0.058));
  body.add(tail);

  // red scarf with a little end hanging down
  const scarf = soft(new THREE.TorusGeometry(0.1, 0.031, 10, 24), cuteMat(C.scarf), 0, 0.222, 0.005);
  scarf.rotation.x = Math.PI / 2;
  body.add(scarf);
  const end = soft(new THREE.CapsuleGeometry(0.024, 0.05, 4, 10), cuteMat(C.scarf), 0.07, 0.175, 0.122, 1, 1, 0.5);
  end.rotation.set(-0.15, 0.3, 0.25);
  body.add(end);

  // big round head: soft mask, cream brows, muzzle and cheeks
  const R = 0.178;
  const head = new THREE.Group();
  head.name = "head";
  head.position.y = 0.374;
  const W = 1024, H = 512, q = W / (Math.PI * 2);
  const fur = painted(W, H, C.grey, (g) => {
    const blob = (color: number, x: number, y: number, rx: number, ry: number, turn = 0): void => {
      g.fillStyle = css(color);
      g.beginPath();
      g.ellipse(W / 4 + x * q, H / 2 - y * q, q * rx, q * ry, turn, 0, Math.PI * 2);
      g.fill();
    };
    for (const side of [-1, 1]) {
      blob(C.cream, side * 0.47, 0.08, 0.4, 0.31, side * 0.35);
      blob(C.cream, side * 0.66, -0.4, 0.36, 0.24, side * -0.3);
    }
    for (const side of [-1, 1]) blob(C.mask, side * 0.52, -0.1, 0.33, 0.25, side * 0.45);
    blob(C.cream, 0, -0.42, 0.42, 0.28);
    blob(C.cream, 0, -0.1, 0.13, 0.24);
  });
  head.add(soft(sculpt(new THREE.SphereGeometry(1, 40, 28), (p) => {
    const cheek = Math.exp(-(((p.y + 0.35) / 0.35) ** 2)) * THREE.MathUtils.smoothstep(Math.abs(p.x), 0.4, 0.9);
    const muzzle = p.z > 0 ? Math.exp(-(p.x ** 2 + (p.y + 0.36) ** 2) / 0.07) : 0;
    p.set(p.x * (1.04 + 0.14 * cheek), p.y * 0.94, p.z + 0.1 * muzzle).multiplyScalar(R);
  }), fur));
  for (const side of [-1, 1]) {
    head.add(soft(round(), cuteMat(C.grey), side * 0.122, 0.128, -0.01, 0.055, 0.058, 0.032));
    head.add(bare(soft(round(), cuteMat(COLORS.mochi.pink), side * 0.122, 0.125, 0.015, 0.034, 0.037, 0.014)));
  }
  // a bit of fluff on top
  for (const [x, lean, size] of [[-0.014, 0.45, 1], [0.016, -0.35, 0.8]]) {
    const tuft = soft(petal(0.034, 0.085), cuteMat(C.grey), x, R * 0.86, 0.015, size, size, size);
    tuft.rotation.z = lean;
    head.add(tuft);
  }
  const face = cuteFace({ radius: R, eyeSize: 0.033, eyeX: 0.42, eyeY: -0.08, mouth: "w", blush: true });
  const mouth = face.getObjectByName("mouth");
  if (mouth) { onSphere(mouth, R, 0, -R * 0.43, R * 0.155); mouth.scale.set(1.35, 1.35, 1.3); }
  for (const side of [-1, 1]) {
    const blush = face.children.filter((o) => o.name === "blush")[side < 0 ? 0 : 1];
    onSphere(blush, R, side * R * 0.68, -R * 0.4, R * 0.06);
  }
  head.add(face); // after the mouth, or it gets aimed wrong
  head.add(bare(onSphere(soft(round(), cuteMat(COLORS.eye), 0, 0, 0, 0.02, 0.0145, 0.013), R, 0, -R * 0.28, R * 0.09)));
  root.add(head);

  // where the sign goes: off to the side, so the stick isn't across his face
  const hand = new THREE.Object3D();
  hand.position.set(0.205, 0.2, 0.06);
  root.add(hand);
  let cap: THREE.Object3D | undefined;
  if (sign) {
    // a bottle cap he flips now and then (the Queen collects them)
    cap = part(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 10), C.scarf, -0.1, 0.15, 0.15);
    cap.name = "cap";
    root.add(cap);
  }
  outline(root, outlineThickness);
  return { root, body, head, hand, cap };
}

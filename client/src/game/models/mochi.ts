// Mochi the hamster, mostly belly. the start screen, the cutscenes and the levels all use this one

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { COLORS } from "../../startScreen/startScreenConfig";
import { cuteFace, cuteMat, onSphere, outline, pair } from "./cuteFace";
import type { SmugglerModel } from "./pip";
import { bare, css, painted, round, sculpt, soft, stripe } from "./soft";

const C = COLORS.mochi;

// her shape: how far out she goes at each height. a huge belly with a small head melting into it
const R = 0.16;
const HEAD_Y = 0.335;
const TOP = HEAD_Y + R;
const BELLY = { y: 0.18, x: 0.31, z: 0.265, h: 0.18 };
function girth(y: number): { x: number; z: number } {
  const belly = Math.sqrt(Math.max(0, 1 - ((y - BELLY.y) / BELLY.h) ** 2));
  const head = Math.sqrt(Math.max(0, R * R - (y - HEAD_Y) ** 2));
  const mix = (a: number, b: number): number => (a ** 6 + b ** 6) ** (1 / 6);
  return { x: mix(belly * BELLY.x, head), z: mix(belly * BELLY.z, head) };
}
// her front at a spot, so things can sit on it
function front(x: number, y: number): number {
  const g = girth(y);
  return g.z * Math.sqrt(Math.max(0, 1 - (x / g.x) ** 2));
}

// `sign`: one paw up to hold the start screen sign. without it she has her backpack
export function buildMochi(sign = true, outlineThickness?: number): SmugglerModel & { cheeks: [THREE.Object3D, THREE.Object3D] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = "body";
  root.add(body);

  // body and head are one squishy blob. the front is a quarter of the way across, q pixels = one radian
  const head = new THREE.Group();
  head.name = "head";
  head.position.y = HEAD_Y;
  const W = 1024, H = 512, q = W / (Math.PI * 2);
  const fur = painted(W, H, C.cream, (g) => {
    // x is how far round, y is the height
    const row = (y: number): number => (H * Math.acos(THREE.MathUtils.clamp((y * 2) / TOP - 1, -1, 1))) / Math.PI;
    const blob = (x: number, y: number, rx: number, ry: number): void => {
      g.beginPath();
      g.ellipse(W / 4 + x * q, (row(y + ry) + row(y - ry)) / 2, q * rx, (row(y - ry) - row(y + ry)) / 2, 0, 0, Math.PI * 2);
      g.fill();
    };
    g.fillStyle = css(C.white);
    blob(0, 0.125, 0.72, 0.125); // tummy
    for (const side of [-1, 1]) blob(side * 0.22, HEAD_Y - R * 0.24, 0.32, 0.042); // muzzle
    blob(0, HEAD_Y + R * 0.15, 0.1, 0.055); // up between the eyes
    // darker stripe down her back, and one on her forehead
    g.fillStyle = css(C.stripe);
    stripe(g, W * 0.75, row(TOP), W * 0.75, row(0.08), q * 0.16);
    stripe(g, W / 4, row(HEAD_Y + R * 0.55), W / 4, row(HEAD_Y + R * 0.97), q * 0.1);
  });
  const blob = sculpt(new THREE.SphereGeometry(1, 48, 48), (p) => {
    const y = ((p.y + 1) / 2) * TOP, g = girth(y), flat = Math.hypot(p.x, p.z) || 1;
    p.set((p.x / flat) * g.x, y - HEAD_Y, (p.z / flat) * g.z);
  });
  head.add(soft(blob, fur));

  const cheeks = pair((side) => {
    const c = new THREE.Group();
    c.position.set(side * R * 0.74, -R * 0.26, R * 0.66);
    c.add(soft(round(), cuteMat(C.white), 0, 0, 0, 0.074, 0.064, 0.06));
    c.name = side < 0 ? "cheekL" : "cheekR";
    head.add(c);
    return c;
  });
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * R * 0.6, R * 0.86, -R * 0.08);
    ear.rotation.set(-0.1, side * 0.25, -side * 0.4);
    ear.add(soft(round(), cuteMat(C.cream), 0, 0, 0, 0.05, 0.055, 0.024));
    ear.add(bare(soft(round(), cuteMat(C.pink), 0, -0.002, 0.014, 0.032, 0.037, 0.014)));
    head.add(ear);
  }

  const face = cuteFace({ radius: R, eyeSize: 0.032, eyeX: 0.4, eyeY: 0.2, mouth: "w" });
  face.traverse((o) => { if (o.name === "blush") o.visible = false; });
  const mouth = face.getObjectByName("mouth");
  if (mouth) { onSphere(mouth, R, 0, -R * 0.2, 0.008); mouth.scale.setScalar(1.2); }
  face.add(onSphere(bare(soft(round(), cuteMat(C.pink), 0, 0, 0, 0.017, 0.012, 0.01)), R, 0, -R * 0.04, 0.006));
  // her chin sticks out further than a plain ball
  for (const o of face.children) o.position.z = Math.max(o.position.z, front(o.position.x, HEAD_Y + o.position.y) + (o === mouth ? 0.012 : 0.004));
  // her blush goes on the cheeks, so it puffs up with them
  cheeks.forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.025, 20), new THREE.MeshBasicMaterial({ color: COLORS.blush, transparent: true, opacity: 0.6, depthWrite: false }));
    const out = new THREE.Vector3(i ? 0.2 : -0.2, 0.3, 1).normalize();
    b.position.copy(out).multiply(new THREE.Vector3(0.076, 0.066, 0.063));
    b.lookAt(out.clone().multiplyScalar(2));
    b.scale.set(1.25, 0.8, 1);
    c.add(b);
  });
  head.add(face);
  body.add(head);

  // pink feet, little paws and a stub of a tail
  for (const side of [-1, 1]) {
    body.add(soft(round(), cuteMat(C.pink), side * 0.125, 0.026, 0.2, 0.046, 0.028, 0.056));
    const up = sign && side > 0;
    const arm = new THREE.Group();
    arm.position.set(side * (up ? 0.275 : 0.135), up ? 0.215 : 0.236, up ? 0.08 : front(0.135, 0.236) + 0.022);
    arm.rotation.set(0, side * (up ? 0 : 0.45), side * (up ? -0.3 : 0.5));
    arm.add(soft(round(), cuteMat(C.cream), 0, 0, 0, 0.062, 0.036, 0.034));
    arm.add(soft(round(), cuteMat(C.pink), side * (up ? 0.052 : -0.052), 0, 0.006, 0.029, 0.027, 0.028));
    body.add(arm);
  }
  body.add(soft(round(), cuteMat(C.cream), 0, 0.085, -0.25, 0.036));

  if (!sign) {
    const bag = new THREE.Group();
    bag.position.set(0, 0.29, -0.235);
    bag.scale.setScalar(1.15);
    bag.rotation.x = 0.35;
    bag.add(soft(new RoundedBoxGeometry(0.135, 0.125, 0.075, 4, 0.028), cuteMat(C.bag)));
    bag.add(soft(new RoundedBoxGeometry(0.095, 0.052, 0.03, 3, 0.013), cuteMat(C.pocket), 0, -0.025, -0.042));
    bag.add(bare(soft(round(), cuteMat(C.button), 0, -0.012, -0.059, 0.009, 0.009, 0.005)));
    const loop = soft(new THREE.TorusGeometry(0.018, 0.006, 8, 16), cuteMat(C.pocket), 0, 0.066, 0);
    bag.add(bare(loop));
    body.add(bag);
  }

  const hand = new THREE.Object3D();
  hand.position.set(0.335, 0.2, 0.1);
  root.add(hand);
  outline(root, outlineThickness);
  return { root, body, head, hand, cheeks };
}

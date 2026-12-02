// Mochi the hamster, basically a ball. the start screen, the cutscenes and the levels all use this one

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { COLORS } from "../../startScreen/startScreenConfig";
import { cuteFace, cuteMat, onSphere, outline, pair } from "./cuteFace";
import type { SmugglerModel } from "./pip";
import { bare, css, painted, round, sculpt, soft, stripe } from "./soft";

const C = COLORS.mochi;

// `sign`: one paw up to hold the start screen sign. without it she has her backpack
export function buildMochi(sign = true, outlineThickness?: number): SmugglerModel & { cheeks: [THREE.Object3D, THREE.Object3D] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = "body";
  root.add(body);

  // body and head are one squishy ball. the front is a quarter of the way across, q pixels = one radius
  const R = 0.17;
  const head = new THREE.Group();
  head.name = "head";
  head.position.y = R * 0.98;
  const W = 1024, H = 512, q = W / (Math.PI * 2);
  const fur = painted(W, H, C.cream, (g) => {
    const blob = (x: number, y: number, rx: number, ry: number, turn = 0): void => {
      g.beginPath();
      g.ellipse(W / 4 + x * q, H / 2 - y * q, q * rx, q * ry, turn, 0, Math.PI * 2);
      g.fill();
    };
    g.fillStyle = css(C.white);
    blob(0, -0.85, 0.85, 0.6); // tummy
    for (const side of [-1, 1]) blob(side * 0.2, -0.2, 0.3, 0.26); // muzzle
    blob(0, 0.15, 0.1, 0.34); // up between the eyes
    // darker stripe down her back, and one on her forehead
    g.fillStyle = css(C.stripe);
    stripe(g, W * 0.75, H * 0.02, W * 0.75, H * 0.78, q * 0.2);
    stripe(g, W / 4, H / 2 - 0.62 * q, W / 4, H / 2 - 1.5 * q, q * 0.1);
  });
  const ball = sculpt(new THREE.SphereGeometry(1, 40, 30), (p) => {
    // a bit wider at the bottom, like a mochi sitting down
    const w = 1.04 + 0.09 * THREE.MathUtils.smoothstep(-p.y, -0.3, 0.7);
    p.set(p.x * R * w, p.y * R * (p.y < 0 ? 0.94 : 1), p.z * R * (w - 0.04));
  });
  head.add(soft(ball, fur));

  const cheeks = pair((side) => {
    const c = new THREE.Group();
    c.position.set(side * R * 0.66, -R * 0.16, R * 0.56);
    c.add(soft(round(), cuteMat(C.white), 0, 0, 0, 0.064, 0.058, 0.058));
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
  // her blush goes on the cheeks, so it puffs up with them
  cheeks.forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.021, 20), new THREE.MeshBasicMaterial({ color: COLORS.blush, transparent: true, opacity: 0.6, depthWrite: false }));
    const out = new THREE.Vector3(i ? 0.2 : -0.2, 0.3, 1).normalize();
    b.position.copy(out).multiply(new THREE.Vector3(0.066, 0.06, 0.061));
    b.lookAt(out.clone().multiplyScalar(2));
    b.scale.set(1.25, 0.8, 1);
    c.add(b);
  });
  head.add(face);
  body.add(head);

  // pink feet, little paws and a stub of a tail
  for (const side of [-1, 1]) {
    body.add(soft(round(), cuteMat(C.pink), side * 0.075, 0.018, 0.1, 0.037, 0.02, 0.046));
    const up = sign && side > 0;
    body.add(soft(round(), cuteMat(C.pink), side * (up ? 0.185 : 0.05), up ? 0.15 : 0.1, up ? 0.08 : R * 1.0, 0.026, 0.024, 0.026));
  }
  body.add(soft(round(), cuteMat(C.cream), 0, 0.07, -R * 1.02, 0.028));

  if (!sign) {
    const bag = new THREE.Group();
    bag.position.set(0, 0.2, -0.208);
    bag.scale.setScalar(1.15);
    bag.rotation.x = 0.12;
    bag.add(soft(new RoundedBoxGeometry(0.135, 0.125, 0.075, 4, 0.028), cuteMat(C.bag)));
    bag.add(soft(new RoundedBoxGeometry(0.095, 0.052, 0.03, 3, 0.013), cuteMat(C.pocket), 0, -0.025, -0.042));
    bag.add(bare(soft(round(), cuteMat(C.button), 0, -0.012, -0.059, 0.009, 0.009, 0.005)));
    const loop = soft(new THREE.TorusGeometry(0.018, 0.006, 8, 16), cuteMat(C.pocket), 0, 0.066, 0);
    bag.add(bare(loop));
    body.add(bag);
  }

  const hand = new THREE.Object3D();
  hand.position.set(0.19, 0.15, 0.1);
  root.add(hand);
  outline(root, outlineThickness);
  return { root, body, head, hand, cheeks };
}

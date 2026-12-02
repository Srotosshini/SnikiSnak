// Kiwi the chameleon as a cute figurine (Start Screen Brief, Section 3): a soft
// jelly-bean body, a curled spiral tail, four nub legs, big turret eyes with
// glossy pupils, a pale belly stripe and a little crest. About 0.3 tall and
// 0.45 long; origin at the feet, facing +Z.
// Named parts: "body", "head", "eyeTurretL", "eyeTurretR", "tail".

import * as THREE from "three";
import { COLORS } from "../../startScreen/startScreenConfig";
import { ball, cuteFace, glossyEye, outline, part, pair } from "./cuteFace";
import type { SmugglerModel } from "./pip";

const C = COLORS.kiwi;

export function buildKiwi(): SmugglerModel & { turrets: [THREE.Object3D, THREE.Object3D] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = "body";
  root.add(body);
  // Jelly-bean body along Z (head at the front), with a pale belly stripe.
  const bean = part(new THREE.CapsuleGeometry(0.085, 0.18, 4, 9), C.green, 0, 0.1, -0.04);
  bean.rotation.x = Math.PI / 2;
  body.add(bean);
  const belly = part(new THREE.CapsuleGeometry(0.05, 0.16, 3, 8), C.belly, 0, 0.055, -0.03);
  belly.rotation.x = Math.PI / 2;
  belly.userData.noOutline = true;
  body.add(belly);
  for (const [x, z] of [[-0.07, 0.05], [0.07, 0.05], [-0.07, -0.12], [0.07, -0.12]]) body.add(part(ball(), C.green, x, 0.025, z, 0.03, 0.03, 0.035));
  // The curled tail: a spiral of shrinking balls at the back.
  const tail = new THREE.Group();
  tail.name = "tail";
  for (let i = 0; i < 9; i++) {
    const a = i * 0.75, r = 0.07 * (1 - i / 11);
    tail.add(part(ball(), C.green, 0, 0.1 + Math.sin(a) * r, -0.2 - (1 - Math.cos(a)) * r * 0.6 - i * 0.004, 0.035 - i * 0.002, 0.035 - i * 0.002, 0.035 - i * 0.002));
  }
  body.add(tail);
  // Head with a crest bump, turret eyes on the sides.
  const R = 0.1;
  const head = new THREE.Group();
  head.name = "head";
  head.position.set(0, 0.15, 0.12);
  head.add(part(ball(R), C.green, 0, 0, 0, 1, 0.92, 1.05));
  head.add(part(new THREE.ConeGeometry(0.035, 0.06, 6), C.green, 0, R * 0.95, -0.02));
  const face = cuteFace({ radius: R, eyeSize: 0.02, eyeX: 0.3, eyeY: -0.1, mouth: "w" });
  face.getObjectByName("eyeL")?.removeFromParent();
  face.getObjectByName("eyeR")?.removeFromParent();
  head.add(face);
  const turrets = pair((side) => {
    const t = new THREE.Group();
    t.position.set(side * R * 0.78, R * 0.25, R * 0.25);
    t.add(part(ball(0.048), C.green));
    const eye = glossyEye(0.026);
    eye.position.z = 0.04;
    eye.name = side < 0 ? "eyeL" : "eyeR";
    t.add(eye);
    t.rotation.y = side * 0.25;
    t.name = side < 0 ? "eyeTurretL" : "eyeTurretR";
    head.add(t);
    return t;
  });
  body.add(head);
  const hand = new THREE.Object3D();
  hand.position.set(0.05, 0.06, 0.12);
  root.add(hand);
  outline(root);
  return { root, body, head, hand, turrets };
}

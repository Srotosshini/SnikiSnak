// Pip the raccoon as a cute figurine (Start Screen Brief, Section 3): pear body,
// round head, round ears, the black mask band (eyes still shining through), a
// ringed fluffy tail and a striped scarf. About 0.5 tall; origin at his feet.
// Named parts: "body", "head", "tail".

import * as THREE from "three";
import { COLORS } from "../../startScreen/startScreenConfig";
import { ball, cuteFace, onSphere, outline, part } from "./cuteFace";

const C = COLORS.pip;

export interface SmugglerModel { root: THREE.Group; body: THREE.Group; head: THREE.Group; hand: THREE.Object3D; cap?: THREE.Object3D }

export function buildPip(): SmugglerModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = "body";
  root.add(body);
  body.add(part(ball(), C.grey, 0, 0.13, 0, 0.13, 0.14, 0.12));
  const tummy = part(ball(), COLORS.sign.paper, 0, 0.12, 0.07, 0.08, 0.09, 0.06);
  tummy.userData.noOutline = true;
  body.add(tummy);
  for (const side of [-1, 1]) body.add(part(ball(), C.grey, side * 0.07, 0.02, 0.04, 0.045, 0.025, 0.06));
  // The ringed tail, curling up behind.
  const tail = new THREE.Group();
  tail.name = "tail";
  for (let i = 0; i < 5; i++) {
    const a = i / 4;
    tail.add(part(ball(), i % 2 ? C.rings : C.grey, 0.1 + a * 0.06, 0.05 + a * 0.2, -0.1 - Math.sin(a * 2) * 0.04, 0.06 - a * 0.008, 0.05, 0.06 - a * 0.008));
  }
  body.add(tail);
  // The scarf.
  const scarf = part(new THREE.TorusGeometry(0.085, 0.025, 6, 12), C.scarf, 0, 0.255, 0);
  scarf.rotation.x = Math.PI / 2;
  body.add(scarf);
  const stripe = part(new THREE.TorusGeometry(0.087, 0.012, 4, 12), C.scarfStripe, 0, 0.255, 0);
  stripe.rotation.x = Math.PI / 2;
  stripe.userData.noOutline = true;
  body.add(stripe);
  // Head: round, with round ears, a mask band and a little black nose.
  const R = 0.135;
  const head = new THREE.Group();
  head.name = "head";
  head.position.y = 0.37;
  head.add(part(ball(R), C.grey));
  for (const side of [-1, 1]) {
    head.add(part(ball(0.05), C.grey, side * 0.09, 0.1, -0.01));
    const inner = part(ball(0.03), C.mask, side * 0.092, 0.1, 0.02);
    inner.userData.noOutline = true;
    head.add(inner);
  }
  const mask = part(ball(R * 1.02), C.mask, 0, 0.012, 0, 1, 0.34, 1);
  mask.userData.noOutline = true;
  head.add(mask);
  const muzzle = part(ball(), COLORS.sign.paper, 0, -0.045, 0.1, 0.06, 0.04, 0.045);
  muzzle.userData.noOutline = true;
  head.add(muzzle);
  head.add(onSphere(part(ball(0.017), C.mask), R, 0, -0.02, 0.03));
  const face = cuteFace({ radius: R * 1.03, eyeSize: 0.03, eyeX: 0.38, eyeY: 0.08, mouth: "w" });
  head.add(face);
  root.add(head);
  // A paw out front where the sign goes.
  const hand = new THREE.Object3D();
  hand.position.set(0.02, 0.17, 0.13);
  root.add(hand);
  // A bottle cap he flips now and then (the Queen collects them).
  const cap = part(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 10), C.scarf, -0.12, 0.13, 0.08);
  cap.name = "cap";
  root.add(cap);
  outline(root);
  return { root, body, head, hand, cap };
}

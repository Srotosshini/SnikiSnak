// Mochi the hamster as a cute figurine (Start Screen Brief, Section 3): almost
// a perfect ball with a white belly, big cheek pouches, pink ears and nose, and
// tiny paws. The roundest, smallest one: about 0.35 tall; origin at his feet.
// Named parts: "body", "head", "cheekL", "cheekR".

import * as THREE from "three";
import { COLORS } from "../../startScreen/startScreenConfig";
import { ball, cuteFace, onSphere, outline, part, pair } from "./cuteFace";
import type { SmugglerModel } from "./pip";

const C = COLORS.mochi;

export function buildMochi(): SmugglerModel & { cheeks: [THREE.Object3D, THREE.Object3D] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = "body";
  root.add(body);
  // Body and head are one squishy ball.
  const R = 0.17;
  const head = new THREE.Group();
  head.name = "head";
  head.position.y = R * 0.98;
  head.add(part(ball(R), C.cream, 0, 0, 0, 1.05, 0.98, 1));
  const belly = part(ball(), C.white, 0, -R * 0.35, R * 0.55, R * 0.65, R * 0.55, R * 0.45);
  belly.userData.noOutline = true;
  head.add(belly);
  const cheeks = pair((side) => {
    const c = part(ball(0.065), C.white, side * R * 0.7, -R * 0.15, R * 0.55);
    c.name = side < 0 ? "cheekL" : "cheekR";
    head.add(c);
    return c;
  });
  for (const side of [-1, 1]) {
    head.add(part(ball(), C.cream, side * R * 0.62, R * 0.78, -R * 0.05, 0.045, 0.045, 0.025));
    const inner = part(ball(), C.pink, side * R * 0.62, R * 0.78, -R * 0.02, 0.028, 0.028, 0.015);
    inner.userData.noOutline = true;
    head.add(inner);
  }
  head.add(onSphere(part(ball(0.018), C.pink), R, 0, -R * 0.02, 0.01));
  head.add(cuteFace({ radius: R, eyeSize: 0.032, eyeX: 0.36, eyeY: 0.2, mouth: "w" }));
  body.add(head);
  // Tiny feet.
  for (const side of [-1, 1]) body.add(part(ball(), C.pink, side * 0.07, 0.012, 0.09, 0.035, 0.015, 0.04));
  // Tiny paws in front, holding the sign.
  for (const side of [-1, 1]) body.add(part(ball(0.03), C.cream, side * 0.05, 0.14, R * 0.95));
  const hand = new THREE.Object3D();
  hand.position.set(0, 0.1, R * 1.05);
  root.add(hand);
  outline(root);
  return { root, body, head, hand, cheeks };
}

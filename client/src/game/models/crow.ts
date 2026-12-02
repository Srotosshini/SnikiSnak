// Queen Corvina as a cute figurine (Start Screen Brief, Section 3): round body,
// round head, a yellow beak, a tilted bottle-cap crown, a little red cape,
// teardrop wings and a proud half-lidded look. About 0.55 tall; origin at her feet.
//
// Named parts: "head", "crown", "wingL", "wingR", "beak".

import * as THREE from "three";
import { COLORS } from "../../startScreen/startScreenConfig";
import { ball, cuteFace, cuteMat, outline, part, pair } from "./cuteFace";

const C = COLORS.crow;

export interface CrowModel {
  root: THREE.Group;
  head: THREE.Group;
  crown: THREE.Object3D;
  wings: [THREE.Object3D, THREE.Object3D];
  beak: THREE.Object3D;
}

export function buildCrow(): CrowModel {
  const root = new THREE.Group();
  root.name = "queenCorvina";
  // Stick legs gripping the cat's head.
  for (const side of [-1, 1]) {
    root.add(part(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 5), C.beak, side * 0.055, 0.05, 0));
    root.add(part(ball(), C.beak, side * 0.055, 0.005, 0.03, 0.035, 0.012, 0.05));
  }
  // Body with a violet sheen on the chest.
  root.add(part(ball(), C.black, 0, 0.21, 0, 0.16, 0.15, 0.15));
  const chest = part(ball(), C.sheen, 0, 0.2, 0.07, 0.11, 0.1, 0.09);
  chest.userData.noOutline = true;
  root.add(chest);
  // The cape: a bent sheet falling down her back.
  const cape = part(new THREE.CylinderGeometry(0.12, 0.19, 0.22, 9, 1, true, Math.PI * 0.55, Math.PI * 0.9), C.cape, 0, 0.22, -0.01);
  cape.rotation.y = Math.PI;
  const capeMat = cuteMat(C.cape).clone();
  capeMat.side = THREE.DoubleSide;
  cape.material = capeMat;
  root.add(cape);
  // Teardrop wings that can flap (pivot at the shoulder).
  const wings = pair((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.27, 0);
    pivot.add(part(ball(), C.black, side * 0.02, -0.07, 0, 0.045, 0.1, 0.09));
    pivot.rotation.z = side * 0.12;
    pivot.name = side < 0 ? "wingL" : "wingR";
    root.add(pivot);
    return pivot;
  });
  // Head, beak, face and the bottle-cap crown.
  const head = new THREE.Group();
  head.name = "head";
  head.position.set(0, 0.42, 0.01);
  const R = 0.11;
  head.add(part(ball(R), C.black));
  head.add(cuteFace({ radius: R, eyeSize: 0.026, eyeX: 0.42, eyeY: 0.12, mouth: "dot", lid: C.black }));
  const face = head.children[head.children.length - 1];
  face.getObjectByName("mouth")?.removeFromParent(); // the beak is her mouth
  const beak = part(new THREE.ConeGeometry(0.035, 0.11, 7), C.beak, 0, -0.012, R + 0.035);
  beak.rotation.x = Math.PI / 2;
  beak.name = "beak";
  head.add(beak);
  const crown = new THREE.Group();
  crown.add(part(new THREE.CylinderGeometry(0.06, 0.065, 0.035, 10), C.crown));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const notch = part(new THREE.ConeGeometry(0.012, 0.025, 4), C.crown, Math.cos(a) * 0.058, 0.028, Math.sin(a) * 0.058);
    notch.userData.noOutline = true;
    crown.add(notch);
  }
  crown.position.set(0.02, R * 0.95, -0.005);
  crown.rotation.z = -0.28;
  crown.name = "crown";
  head.add(crown);
  root.add(head);
  outline(root);
  return { root, head, crown, wings, beak };
}

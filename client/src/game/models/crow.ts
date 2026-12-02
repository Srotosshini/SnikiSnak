// Queen Corvina as a cute figurine (Start Screen Brief, Section 3), dressed
// properly royal: round body, round head, a gold beak, a tall jewelled crown
// with a velvet cap and pearl tips (worn at a sassy tilt), a fluffy ermine
// collar, a long velvet cape with an ermine hem, and a jewelled sceptre in her
// left wing. Chin up, half-lidded, entirely unimpressed. About 0.55 tall; origin
// at her feet.
//
// Named parts: "head", "crown", "wingL", "wingR", "beak", "sceptre".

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
  sceptre: THREE.Object3D;
}

/** A ring of little black ermine tails dotted over a white fluffy shape. */
function ermineSpots(parent: THREE.Object3D, count: number, place: (i: number) => [number, number, number]): void {
  for (let i = 0; i < count; i++) {
    const spot = part(ball(), C.ermineSpot, ...place(i), 0.008, 0.016, 0.008);
    spot.userData.noOutline = true;
    parent.add(spot);
  }
}

/** The tall crown: gold band, velvet cap, five pearl-tipped points and gems. */
function buildCrown(): THREE.Group {
  const crown = new THREE.Group();
  const r = 0.07;
  crown.add(part(new THREE.CylinderGeometry(r, r * 0.94, 0.05, 12), C.crown, 0, 0.025, 0));
  const cap = part(new THREE.SphereGeometry(r * 0.92, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), C.cape, 0, 0.04, 0, 1, 0.85, 1);
  cap.userData.noOutline = true;
  crown.add(cap);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r * 0.96, z = Math.sin(a) * r * 0.96;
    const point = part(new THREE.ConeGeometry(0.02, 0.06, 4), C.crown, x, 0.075, z);
    point.userData.noOutline = true;
    crown.add(point);
    const pearl = part(ball(0.013), C.pearl, x, 0.11, z);
    pearl.userData.noOutline = true;
    crown.add(pearl);
  }
  // A big pink gem at the front and little blue ones at the sides.
  const gem = part(new THREE.OctahedronGeometry(0.02), C.gem, 0, 0.026, r + 0.004, 1, 1.2, 0.6);
  gem.userData.noOutline = true;
  crown.add(gem);
  for (const side of [-1, 1]) {
    const g = part(new THREE.OctahedronGeometry(0.012), C.gemBlue, side * r * 0.72, 0.026, r * 0.72, 1, 1.2, 0.6);
    g.rotation.y = side * 0.8;
    g.userData.noOutline = true;
    crown.add(g);
  }
  // A gold orb on top.
  crown.add(part(ball(0.017), C.crown, 0, 0.1, 0));
  return crown;
}

export function buildCrow(): CrowModel {
  const root = new THREE.Group();
  root.name = "queenCorvina";
  // Stick legs gripping the cat's head.
  for (const side of [-1, 1]) {
    root.add(part(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 5), C.beak, side * 0.055, 0.05, 0));
    root.add(part(ball(), C.beak, side * 0.055, 0.005, 0.03, 0.035, 0.012, 0.05));
  }
  // Body with a violet sheen on the chest, puffed out proudly.
  root.add(part(ball(), C.black, 0, 0.21, 0, 0.16, 0.15, 0.15));
  const chest = part(ball(), C.sheen, 0, 0.2, 0.075, 0.115, 0.105, 0.095);
  chest.userData.noOutline = true;
  root.add(chest);

  // The long velvet cape, falling from her shoulders to her feet. It wraps round
  // her back and flares at the bottom, so its edges frame her from the front.
  const capeMat = cuteMat(C.cape).clone();
  capeMat.side = THREE.DoubleSide;
  const arc = Math.PI * 1.3, arcStart = Math.PI - arc / 2; // centred on her back
  const cape = part(new THREE.CylinderGeometry(0.13, 0.3, 0.32, 14, 1, true, arcStart, arc), C.cape, 0, 0.18, -0.01);
  cape.material = capeMat;
  root.add(cape);
  // The ermine hem along the bottom of the cape.
  const hemTurn = new THREE.Group();
  hemTurn.position.set(0, 0.03, -0.01);
  hemTurn.rotation.y = arc / 2 + Math.PI / 2;
  const hem = part(new THREE.TorusGeometry(0.295, 0.03, 5, 18, arc), C.ermine, 0, 0, 0);
  hem.rotation.x = Math.PI / 2;
  hemTurn.add(hem);
  root.add(hemTurn);
  ermineSpots(root, 8, (i) => {
    const th = arcStart + 0.2 + (i / 7) * (arc - 0.4);
    return [Math.sin(th) * 0.3, 0.045, Math.cos(th) * 0.3 - 0.01];
  });

  // The fluffy ermine collar.
  const collar = part(new THREE.TorusGeometry(0.1, 0.038, 6, 14), C.ermine, 0, 0.335, 0.005);
  collar.rotation.x = Math.PI / 2;
  root.add(collar);
  ermineSpots(root, 7, (i) => {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    return [Math.cos(a) * 0.1, 0.36, Math.sin(a) * 0.1 + 0.005];
  });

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
  // The sceptre, held in the left wing: a gold rod, a gold collar, a pink heart-cut gem and a pearl.
  const sceptre = new THREE.Group();
  sceptre.name = "sceptre";
  sceptre.add(part(new THREE.CylinderGeometry(0.009, 0.011, 0.3, 6), C.crown, 0, 0.15, 0));
  sceptre.add(part(ball(0.018), C.crown, 0, 0.3, 0));
  sceptre.add(part(new THREE.OctahedronGeometry(0.032), C.gem, 0, 0.345, 0, 1, 1.25, 0.7));
  sceptre.add(part(ball(0.012), C.pearl, 0, 0.395, 0));
  sceptre.position.set(-0.03, -0.15, 0.06);
  sceptre.rotation.set(0.25, 0, 0.32);
  wings[0].add(sceptre);

  // Head, beak, face and the crown. Chin up.
  const head = new THREE.Group();
  head.name = "head";
  head.position.set(0, 0.43, 0.01);
  head.rotation.x = -0.12;
  const R = 0.11;
  head.add(part(ball(R), C.black));
  head.add(cuteFace({ radius: R, eyeSize: 0.026, eyeX: 0.42, eyeY: 0.12, mouth: "dot", lid: C.black }));
  const face = head.children[head.children.length - 1];
  face.getObjectByName("mouth")?.removeFromParent(); // the beak is her mouth
  const beak = part(new THREE.ConeGeometry(0.035, 0.11, 7), C.beak, 0, -0.012, R + 0.035);
  beak.rotation.x = Math.PI / 2;
  beak.name = "beak";
  head.add(beak);
  const crown = buildCrown();
  crown.position.set(0.015, R * 0.86, -0.01);
  crown.rotation.z = -0.2;
  crown.name = "crown";
  head.add(crown);
  root.add(head);
  outline(root);
  return { root, head, crown, wings, beak, sceptre };
}

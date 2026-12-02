// Sir Crumbs as a cute sleeping figurine (Start Screen Brief, Section 3): a big
// curled loaf with a round head on his paws, closed "∩" eyes, stripes, a red
// collar with a bell, and a tail curling round the front. Built at the size the
// start screen uses; the origin is the top of the cushion he sits on.
//
// Named parts for animation: "body", "head", "earL", "earR", "openEye", "tail",
// "tailTip" (segments "tail0".."tail7").

import * as THREE from "three";
import { LAYOUT, COLORS } from "../../startScreen/startScreenConfig";
import { ball, cuteFace, glossyEye, onSphere, outline, part } from "./cuteFace";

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
  /** The end of the tail (last segments and the tip), pivoting where it joins: flick this. */
  tailEnd: THREE.Group;
  /** Where the nose is, in head space (the z's float up from here). */
  nose: THREE.Object3D;
}

export function buildCat(): CatModel {
  const root = new THREE.Group();
  root.name = "sirCrumbs";
  const [sx, sy, sz] = L.bodyScale;
  const [bx, by, bz] = L.bodyCentre;

  // The body loaf, with stripes across the back and a cream belly peeking out at the front.
  const body = new THREE.Group();
  body.name = "body";
  body.position.set(bx, 0, bz);
  body.add(part(ball(), C.orange, 0, by, 0, sx, sy, sz));
  [-0.55, -0.05, 0.45, 0.95].forEach((x, i) => {
    const f = Math.sqrt(1 - (x / sx) ** 2) * 1.015;
    const band = part(ball(), C.stripes, x, by, 0, 0.1, sy * f, sz * f);
    band.rotation.y = 0.08 * (i - 1.5);
    band.userData.noOutline = true;
    body.add(band);
  });
  const belly = part(ball(), C.belly, -0.75, by + 0.05, 0.62, 0.4, 0.3, 0.3);
  belly.userData.noOutline = true;
  body.add(belly);
  root.add(body);

  // Front paws tucked under the chin.
  for (const [x, y, z] of L.paws) root.add(part(ball(), C.orange, x, y, z, 0.3, 0.16, 0.28));
  for (const [x, , z] of L.paws) {
    for (const dx of [-0.09, 0, 0.09]) {
      const toe = part(ball(), C.pink, x + dx, 0.24, z + 0.17, 0.04, 0.025, 0.03);
      toe.userData.noOutline = true;
      root.add(toe);
    }
  }

  // The head, turned a little toward the camera.
  const R = L.headRadius;
  const head = new THREE.Group();
  head.name = "head";
  head.position.set(...L.headCentre);
  head.rotation.y = L.headTurn;
  head.add(part(ball(R), C.orange));
  // Cheek fluff and a cream muzzle.
  const muzzle = part(ball(), C.belly, 0, -R * 0.32, R * 0.72, R * 0.42, R * 0.28, R * 0.3);
  muzzle.userData.noOutline = true;
  head.add(muzzle);
  for (const side of [-1, 1]) head.add(part(ball(), C.orange, side * R * 0.78, -R * 0.25, R * 0.25, R * 0.32, R * 0.26, R * 0.3));
  // Forehead stripes.
  [-0.22, 0, 0.22].forEach((x) => {
    const s = part(ball(), C.stripes, 0, 0, 0, R * 0.06, R * 0.18, R * 0.04);
    s.userData.noOutline = true;
    head.add(onSphere(s, R, x * R, R * 0.72, -0.01));
  });
  // Ears: big soft cones with pink insides, one tilted a little more (hand-made feel).
  // The cone is centred on its middle, so taller ears sit higher to keep their base on the head.
  const E = L.ears;
  const ears: THREE.Object3D[] = [];
  ([-1, 1] as const).forEach((side) => {
    const ear = new THREE.Group();
    const outer = part(new THREE.ConeGeometry(E.radius, E.height, 7), C.orange);
    const inner = part(new THREE.ConeGeometry(E.inner[0], E.inner[1], 7), C.pink, 0, -E.height * 0.1, E.radius * 0.33);
    inner.userData.noOutline = true;
    ear.add(outer, inner);
    ear.position.set(side * R * E.spread, R * 0.72 + (E.height - 0.42) / 2, -R * 0.05);
    ear.rotation.set(-0.1, 0, -side * (E.tilt + (side > 0 ? 0.09 : 0)));
    ear.name = side < 0 ? "earL" : "earR";
    head.add(ear);
    ears.push(ear);
  });
  // The sleeping face.
  const face = cuteFace({ radius: R, eyeSize: 0.085, eyeX: 0.36, eyeY: 0.02, mouth: "w", closed: true });
  head.add(face);
  const nose = part(new THREE.ConeGeometry(0.06, 0.06, 3), C.pink);
  nose.rotation.set(Math.PI / 2 + Math.PI, 0, Math.PI);
  nose.userData.noOutline = true;
  head.add(onSphere(nose, R, 0, -R * 0.17, 0.02));
  nose.name = "nose";
  // The hidden open eye (right), scaled to 0 until he peeks.
  const openEye = glossyEye(0.13);
  openEye.name = "openEye";
  onSphere(openEye, R, R * 0.36, R * 0.04, 0.012);
  openEye.scale.setScalar(0.0001);
  head.add(openEye);
  root.add(head);

  // The collar and bell, at the neck between head and body.
  // The ring sits round the neck, its axis pointing from the body toward the head.
  const collar = part(new THREE.TorusGeometry(0.5, 0.065, 6, 14), C.collar, -0.78, 0.58, 0.38);
  collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0.05, 0.55).normalize());
  root.add(collar);
  root.add(part(ball(0.08), C.bell, -0.6, 0.2, 0.78));

  // The tail: 8 tapered segments along a curve round the front, then a round tip.
  const tail = new THREE.Group();
  tail.name = "tail";
  const curve = new THREE.CatmullRomCurve3(L.tail.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const [r0, r1] = L.tailRadius;
  const tailEnd = new THREE.Group();
  tailEnd.name = "tailEnd";
  tailEnd.position.copy(curve.getPoint(6 / 8));
  for (let i = 0; i < 8; i++) {
    const a = curve.getPoint(i / 8), b = curve.getPoint((i + 1) / 8);
    const ra = r0 + (r1 - r0) * (i / 8), rb = r0 + (r1 - r0) * ((i + 1) / 8);
    const len = a.distanceTo(b);
    const seg = part(new THREE.CylinderGeometry(rb, ra, len * 1.15, 8), i % 3 === 1 ? C.stripes : C.orange);
    seg.position.copy(a).lerp(b, 0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    seg.name = `tail${i}`;
    if (i >= 6) { seg.position.sub(tailEnd.position); tailEnd.add(seg); } else tail.add(seg);
  }
  const tipAt = curve.getPoint(1);
  const tailTip = part(ball(r1 * 1.25), C.stripes, tipAt.x - tailEnd.position.x, tipAt.y - tailEnd.position.y, tipAt.z - tailEnd.position.z);
  tailTip.name = "tailTip";
  tailEnd.add(tailTip);
  tail.add(tailEnd);
  root.add(tail);

  outline(root);
  return { root, body, head, ears: ears as [THREE.Object3D, THREE.Object3D], openEye, tail, tailTip, tailEnd, nose };
}

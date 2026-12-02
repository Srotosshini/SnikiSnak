// Kiwi the chameleon. the start screen, the cutscenes and the levels all use this one

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { COLORS } from "../../startScreen/startScreenConfig";
import { cuteFace, cuteMat, glossyEye, onSphere, outline, pair } from "./cuteFace";
import type { SmugglerModel } from "./pip";
import { bare, css, painted, petal, round, sculpt, soft, stripe, tube } from "./soft";

const C = COLORS.kiwi;

// everything that changes colour with her food. the stripes are painted in grey so they change too
const skin = <T extends THREE.Object3D>(o: T): T => { o.userData.skin = true; return o; };
function striped(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.MeshToonMaterial {
  const mat = painted(w, h, 0xffffff, (g) => { g.fillStyle = css(C.shade); draw(g); });
  mat.color.setHex(C.green);
  return mat;
}

// `sign`: one paw up to hold the start screen sign. without it she has her satchel
export function buildKiwi(sign = true, outlineThickness?: number): SmugglerModel & { turrets: [THREE.Object3D, THREE.Object3D] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = "body";
  root.add(body);
  const green = cuteMat(C.green);

  // plump body along Z (head at the front), stripes over her back
  const coat = striped(512, 512, (g) => {
    for (const at of [0.34, 0.48, 0.62, 0.76]) stripe(g, 512 * 0.3, 512 * at, 512 * 0.7, 512 * at, 22);
  });
  const bean = sculpt(new THREE.SphereGeometry(1, 28, 20).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), (p) => {
    const w = 1 - 0.16 * THREE.MathUtils.smoothstep(-p.z, 0.1, 1);
    p.set(p.x * 0.1 * w, p.y * 0.095 * w, p.z * 0.165);
  });
  body.add(skin(soft(bean, coat, 0, 0.125, -0.05)));
  body.add(bare(soft(round(), cuteMat(C.belly), 0, 0.098, -0.03, 0.08, 0.072, 0.142)));
  for (const [side, z] of [[-1, 0.045], [1, 0.045], [-1, -0.135], [1, -0.135]]) {
    const leg = new THREE.Group();
    const up = sign && side > 0 && z > 0;
    leg.position.set(side * 0.078, 0.085, z);
    leg.rotation.set(up ? -0.5 : 0, 0, up ? 2.2 : side * 0.3);
    leg.add(skin(soft(new THREE.CapsuleGeometry(0.026, 0.04, 6, 12), green, 0, -0.028, 0)));
    leg.add(skin(soft(round(), green, 0, -0.062, 0.01, 0.034, 0.024, 0.04)));
    body.add(leg);
  }

  // the curly tail, a spiral standing on edge
  const tail = new THREE.Group();
  tail.name = "tail";
  tail.position.set(0, 0.12, -0.19);
  const path = [new THREE.Vector3(0, 0.01, 0.05)];
  const TURNS = 1.45, STEPS = 16;
  for (let i = 0; i <= STEPS; i++) {
    const k = i / STEPS, a = k * TURNS * Math.PI * 2, r = 0.098 * (1 - 0.78 * k);
    path.push(new THREE.Vector3(0, 0.1 - Math.cos(a) * r, -0.07 - Math.sin(a) * r));
  }
  const rings = striped(512, 16, (g) => { for (const at of [0.14, 0.28, 0.42, 0.56]) g.fillRect(512 * at, 0, 512 * 0.05, 16); });
  tail.add(skin(tube(path, (k) => 0.042 - 0.024 * k, rings)));
  const tip = path[path.length - 1];
  tail.add(skin(soft(round(), green, tip.x, tip.y, tip.z, 0.019)));
  body.add(tail);

  // big round head with a soft crest
  const R = 0.118;
  const head = new THREE.Group();
  head.name = "head";
  head.position.set(0, 0.205, 0.12);
  const skull = sculpt(new THREE.SphereGeometry(1, 32, 24), (p) => {
    const snout = p.z > 0 ? Math.exp(-(p.x ** 2 / 0.3 + (p.y + 0.3) ** 2 / 0.12)) : 0;
    p.z += 0.12 * snout;
    if (p.y < -0.5) p.y = -0.5 + (p.y + 0.5) * 0.75;
    p.set(p.x * R * 1.06, p.y * R * 0.94, p.z * R);
  });
  head.add(skin(soft(skull, green)));
  const crest = skin(soft(petal(0.062, 0.1), green, 0, R * 0.88, -R * 0.42, 0.6, 1, 1));
  crest.rotation.x = -0.75;
  head.add(crest);

  const face = cuteFace({ radius: R, eyeSize: 0.024, eyeX: 0.42, eyeY: -0.02, mouth: "w" });
  face.getObjectByName("eyeL")?.removeFromParent();
  face.getObjectByName("eyeR")?.removeFromParent();
  const mouth = face.getObjectByName("mouth");
  if (mouth) { onSphere(mouth, R, 0, -R * 0.35, R * 0.17); mouth.scale.setScalar(1.6); }
  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 6), new THREE.MeshBasicMaterial({ color: COLORS.outline }));
    face.add(onSphere(nostril, R, side * R * 0.1, -R * 0.14, R * 0.09));
  }
  head.add(face);

  // her turret eyes, they look around on their own
  const turrets = pair((side) => {
    const t = new THREE.Group();
    t.position.set(side * R * 0.62, R * 0.42, R * 0.42);
    t.add(skin(soft(round(), green, 0, 0, 0, 0.056)));
    const eye = glossyEye(0.033);
    eye.position.z = 0.042;
    eye.add(bare(soft(round(), cuteMat(C.belly), 0, 0, -0.002, 0.041, 0.048, 0.013)));
    eye.name = side < 0 ? "eyeL" : "eyeR";
    t.add(eye);
    t.rotation.y = side * 0.25;
    t.name = side < 0 ? "eyeTurretL" : "eyeTurretR";
    head.add(t);
    return t;
  });
  body.add(head);

  if (!sign) {
    // satchel with a flap and a gold button
    const bag = new THREE.Group();
    bag.position.set(0, 0.235, -0.085);
    bag.rotation.x = -0.1;
    bag.add(soft(new RoundedBoxGeometry(0.11, 0.062, 0.085, 3, 0.018), cuteMat(C.bag)));
    bag.add(bare(soft(new RoundedBoxGeometry(0.116, 0.03, 0.091, 3, 0.012), cuteMat(C.flap), 0, 0.02, 0)));
    bag.add(bare(soft(round(), cuteMat(C.button), 0, 0.004, -0.046, 0.011, 0.011, 0.006)));
    body.add(bag);
    const strap = bare(soft(new THREE.TorusGeometry(0.1, 0.008, 8, 32), cuteMat(C.flap), 0, 0.127, -0.085, 1.03, 0.98, 1));
    body.add(strap);
  }

  const hand = new THREE.Object3D();
  hand.position.set(0.15, 0.1, 0.08);
  root.add(hand);
  outline(root, outlineThickness);
  return { root, body, head, hand, turrets };
}

// Items and jars (PLAN.md Sections 4.6, 4.7 and 11).
//
// Items: a small gold model on the floor, or on the carrier's back.
// Jars: a mason jar (lid on) around a jarred player, with a ring that fills
// while two friends hold F to free them.

import * as THREE from "three";
import { PALETTE } from "../render/palette";
import { toon, toonMesh } from "../render/Toon";
import { LID_HEIGHT, LID_SEAT, buildMasonJar, buildMasonLid } from "./MasonJar";
import { goldenCroissant } from "./RooftopSet";

/** Food (Level 5): a strawberry, a wedge of cheese, or a little heap of blueberries. */
function buildFood(kind: string): THREE.Group {
  const g = new THREE.Group();
  if (kind === "strawberry") {
    const berry = toonMesh(new THREE.ConeGeometry(0.12, 0.22, 7).rotateX(Math.PI), PALETTE.jam);
    berry.position.y = 0.13;
    const leaves = toonMesh(new THREE.ConeGeometry(0.11, 0.05, 5), PALETTE.leaf, { outline: false });
    leaves.position.y = 0.255;
    g.add(berry, leaves);
  } else if (kind === "cheese") {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(0.32, 0); shape.lineTo(0, 0.2); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false });
    geo.translate(-0.11, 0, -0.09);
    g.add(toonMesh(geo, PALETTE.cheese));
    for (const [x, y] of [[-0.04, 0.06], [0.06, 0.04]] as const) {
      const hole = toonMesh(new THREE.CircleGeometry(0.025, 8), 0xc99a2e, { outline: false });
      hole.position.set(x, y, 0.092);
      g.add(hole);
    }
  } else {
    for (const [x, y, z] of [[0, 0.065, 0], [0.1, 0.065, 0.03], [-0.09, 0.065, 0.04], [0.02, 0.065, -0.1], [0.01, 0.16, 0]] as const) {
      const b = toonMesh(new THREE.SphereGeometry(0.068, 8, 6), PALETTE.blueberry);
      b.position.set(x, y, z);
      g.add(b);
    }
  }
  return g;
}

/** A food spot: there while it's ready, shrinks away when taken, pops back when it grows back. */
export class FoodView {
  readonly root: THREE.Group;
  private t = Math.random() * 6;
  private shown = 1;

  constructor(readonly id: string, readonly kind: string, x: number, z: number) {
    this.root = buildFood(kind);
    this.root.name = `food-${id}`;
    this.root.position.set(x, 0, z);
  }

  update(ready: boolean, dt: number): void {
    this.t += dt;
    this.shown += ((ready ? 1 : 0) - this.shown) * Math.min(1, dt * 8);
    this.root.visible = this.shown > 0.03;
    this.root.scale.setScalar(Math.max(0.001, this.shown));
    this.root.position.y = 0.02 + Math.sin(this.t * 2.2) * 0.02;
    this.root.rotation.y += dt * 0.6;
  }
}

/** Placeholder item models by name (Route B). GLB models replace these in Phase 8. */
function buildItem(model: string): THREE.Group {
  const g = new THREE.Group();
  if (model === "thimble") {
    const cup = toonMesh(new THREE.CylinderGeometry(0.075, 0.095, 0.15, 8), PALETTE.gold);
    cup.position.y = 0.075;
    const dimples = toonMesh(new THREE.SphereGeometry(0.075, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), PALETTE.gold);
    dimples.position.y = 0.15;
    g.add(cup, dimples);
  } else if (model === "honey_jar") {
    // The big jar with the bee on it.
    const jar = toonMesh(new THREE.CylinderGeometry(0.17, 0.15, 0.32, 9), PALETTE.cheese);
    jar.position.y = 0.16;
    const lid = toonMesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 9), PALETTE.gold);
    lid.position.y = 0.35;
    const label = toonMesh(new THREE.CylinderGeometry(0.176, 0.176, 0.12, 9, 1, true), PALETTE.paper, { outline: false });
    label.position.y = 0.17;
    const bee = toonMesh(new THREE.SphereGeometry(0.04, 6, 4).scale(1.3, 1, 1), PALETTE.ink, { outline: false });
    bee.position.set(0, 0.18, 0.18);
    g.add(jar, lid, label, bee);
  } else if (model === "pen_nib") {
    const nib = toonMesh(new THREE.ConeGeometry(0.06, 0.24, 4).scale(1, 1, 0.35), PALETTE.gold);
    nib.rotation.z = Math.PI / 2;
    nib.position.y = 0.05;
    g.add(nib);
  } else if (model === "croissant") {
    const c = goldenCroissant();
    c.scale.setScalar(0.75);
    c.position.y = 0.2;
    g.add(c);
  } else if (model === "sock") {
    // The sparkly sock: pink and cream stripes, a heel, and glitter.
    const leg = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const band = toonMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 9), i % 2 ? PALETTE.paper : 0xe8829a, { outline: i === 0 });
      band.position.y = 0.06 + i * 0.06;
      leg.add(band);
    }
    const foot = toonMesh(new THREE.CapsuleGeometry(0.06, 0.1, 3, 8), 0xe8829a);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, 0.05, 0.07);
    leg.add(foot);
    for (const [x, y, z] of [[0.05, 0.2, 0.04], [-0.05, 0.13, 0.03], [0.02, 0.26, -0.05], [-0.03, 0.08, 0.12]] as const) {
      const glitter = toonMesh(new THREE.OctahedronGeometry(0.018, 0), PALETTE.gold, { outline: false });
      glitter.position.set(x, y, z);
      leg.add(glitter);
    }
    g.add(leg);
  } else if (model === "blue_button") {
    // A big sewing button with four holes, standing on its edge so it shows as it turns.
    const button = new THREE.Group();
    button.add(toonMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14), PALETTE.blueberry));
    for (const y of [-0.021, 0.021]) {
      const rim = toonMesh(new THREE.TorusGeometry(0.112, 0.016, 4, 14), 0x9db4ff, { outline: false });
      rim.rotation.x = Math.PI / 2;
      rim.position.y = y;
      button.add(rim);
    }
    for (const [hx, hz] of [[-0.035, -0.035], [0.035, -0.035], [-0.035, 0.035], [0.035, 0.035]]) {
      const hole = toonMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.046, 6), PALETTE.ink, { outline: false });
      hole.position.set(hx, 0, hz);
      button.add(hole);
    }
    button.rotation.x = Math.PI / 2;
    button.position.y = 0.14;
    g.add(button);
  } else {
    const box = toonMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), PALETTE.gold);
    box.position.y = 0.08;
    g.add(box);
  }
  return g;
}

/** The Roomba (Level 7): a pastel robot vacuum with a bumper and a blinking light. */
export class RoombaView {
  readonly root = new THREE.Group();
  private readonly light: THREE.Mesh;
  private t = 0;

  constructor() {
    const body = toonMesh(new THREE.CylinderGeometry(0.34, 0.36, 0.12, 18), 0xf3e7cf);
    body.position.y = 0.08;
    const bumper = toonMesh(new THREE.CylinderGeometry(0.37, 0.37, 0.05, 18, 1, true, -Math.PI * 0.45, Math.PI * 0.9), 0xe9ac9c, { outline: false });
    bumper.position.y = 0.07;
    const top = toonMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16), 0xf2b8c0, { outline: false });
    top.position.y = 0.155;
    this.light = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: PALETTE.leaf }));
    this.light.position.set(0, 0.17, 0.24);
    // A little bow on top, for the coquette bedroom.
    for (const s of [-1, 1]) {
      const loop = toonMesh(new THREE.SphereGeometry(0.05, 7, 5).scale(1.4, 0.6, 0.8), 0xd9809a, { outline: false });
      loop.position.set(s * 0.06, 0.19, -0.05);
      this.root.add(loop);
    }
    this.root.add(body, bumper, top, this.light);
  }

  update(x: number, z: number, yaw: number, dt: number): void {
    this.t += dt;
    this.root.position.set(x, 0, z);
    this.root.rotation.y = yaw;
    this.light.visible = Math.sin(this.t * 4) > -0.3;
  }
}

export class ItemView {
  readonly root: THREE.Group;
  private t = Math.random() * 6;
  private tintMats: Array<{ mat: THREE.MeshLambertMaterial; base: THREE.Color }> | null = null;
  private tint: number | null = null;

  constructor(readonly id: string, model: string) {
    this.root = buildItem(model);
    this.root.name = `item-${id}`;
  }

  /** "It's also blue now. Don't ask." The item takes the colour of a coloured Kiwi carrying it (null = its own). */
  setTint(color: number | null): void {
    if (color === this.tint) return;
    this.tint = color;
    if (!this.tintMats) {
      this.tintMats = [];
      this.root.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || o.name === "outline") return;
        const mat = (o.material as THREE.MeshLambertMaterial).clone();
        o.material = mat;
        this.tintMats!.push({ mat, base: mat.color.clone() });
      });
    }
    for (const t of this.tintMats) t.mat.color.copy(color === null ? t.base : new THREE.Color(color));
  }

  /** On the floor: gently bob and turn so it catches the eye. */
  onFloor(x: number, z: number, dt: number, base = 0): void {
    this.t += dt;
    this.root.position.set(x, base + 0.03 + Math.sin(this.t * 2.5) * 0.03, z);
    this.root.rotation.y += dt * 0.8;
  }

  /** Carried: sits on the carrier's back (heavy loot is held up higher). */
  onBack(carrier: THREE.Object3D, height: number, heavy = false): void {
    if (this.root.parent !== carrier) carrier.add(this.root);
    this.root.position.set(0, heavy ? height + 0.15 : height, heavy ? -0.05 : -0.14);
    this.root.rotation.set(0, 0, 0);
  }
}


export class JarView {
  readonly root = new THREE.Group();
  private readonly ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private shownProgress = -1;

  constructor() {
    this.root.name = "jar";
    // The mason jar the cat put you in, lid screwed on (game/MasonJar.ts).
    const lid = buildMasonLid();
    lid.position.y = LID_SEAT;
    this.root.add(buildMasonJar(), lid);

    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 32, 1, 0, 0.01), new THREE.MeshBasicMaterial({
      color: PALETTE.leaf, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide,
    }));
    this.ring.position.y = LID_SEAT + LID_HEIGHT + 0.3;
    this.ring.renderOrder = 11;
    this.root.add(this.ring);
  }

  update(x: number, z: number, rescue: number, camera: THREE.Camera): void {
    this.root.position.set(x, 0, z);
    this.ring.visible = rescue > 0.001;
    if (this.ring.visible) {
      this.ring.quaternion.copy(camera.quaternion);
      if (Math.abs(rescue - this.shownProgress) > 0.01) {
        this.ring.geometry.dispose();
        // Start at the top and fill clockwise.
        this.ring.geometry = new THREE.RingGeometry(0.2, 0.27, 32, 1, Math.PI / 2 - rescue * Math.PI * 2, rescue * Math.PI * 2);
        this.shownProgress = rescue;
      }
    }
  }
}

/** A ring that fills clockwise, always facing the camera: rescue and lock-pick progress. */
export class ProgressRing {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private shown = -1;

  constructor(color: number = PALETTE.leaf, private readonly inner = 0.2, private readonly outer = 0.27) {
    this.mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32, 1, 0, 0.01), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide,
    }));
    this.mesh.renderOrder = 11;
    this.mesh.visible = false;
  }

  update(progress: number, camera: THREE.Camera): void {
    this.mesh.visible = progress > 0.001 && progress < 1;
    if (!this.mesh.visible) return;
    this.mesh.quaternion.copy(camera.quaternion);
    if (Math.abs(progress - this.shown) > 0.01) {
      this.mesh.geometry.dispose();
      // Start at the top and fill clockwise.
      this.mesh.geometry = new THREE.RingGeometry(this.inner, this.outer, 32, 1, Math.PI / 2 - progress * Math.PI * 2, progress * Math.PI * 2);
      this.shown = progress;
    }
  }
}

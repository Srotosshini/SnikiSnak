// items and jars. Items lie on the floor, or ride on the carrier's back. their models are in models/loot.ts

import * as THREE from "three";
import { PALETTE } from "../render/palette";
import { toon, toonMesh } from "../render/Toon";
import { LID_HEIGHT, LID_SEAT, buildMasonJar, buildMasonLid } from "./MasonJar";
import { buildFood, buildLoot as buildItem } from "./models/loot";

// a food spot: there while it's ready, shrinks away when taken, pops back when it grows back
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

// the Roomba (Level 7): a pastel robot vacuum with a bumper and a blinking light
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
    // a little bow on top, for the coquette bedroom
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

  // "It's also blue now. Don't ask."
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

  // on the floor: gently bob and turn so it catches the eye
  onFloor(x: number, z: number, dt: number, base = 0): void {
    this.t += dt;
    this.root.position.set(x, base + 0.03 + Math.sin(this.t * 2.5) * 0.03, z);
    this.root.rotation.y += dt * 0.8;
  }

  // carried: sits on the carrier's back (heavy loot is held up higher)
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
    // the mason jar the cat put you in, lid screwed on (game/MasonJar.ts)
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
        // start at the top and fill clockwise
        this.ring.geometry = new THREE.RingGeometry(0.2, 0.27, 32, 1, Math.PI / 2 - rescue * Math.PI * 2, rescue * Math.PI * 2);
        this.shownProgress = rescue;
      }
    }
  }
}

// a ring that fills clockwise, always facing the camera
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
      // start at the top and fill clockwise
      this.mesh.geometry = new THREE.RingGeometry(this.inner, this.outer, 32, 1, Math.PI / 2 - progress * Math.PI * 2, progress * Math.PI * 2);
      this.shown = progress;
    }
  }
}

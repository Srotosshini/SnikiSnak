// items and jars. Items lie on the floor, or ride on the carrier's back. their models are in models/loot.ts

import * as THREE from "three";
import { PALETTE } from "../render/palette";

import { LID_HEIGHT, LID_SEAT, buildMasonJar, buildMasonLid } from "./MasonJar";
import { type RoombaModel, buildFood, buildLoot as buildItem, buildRoomba } from "./models/loot";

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

// the Roomba (Level 7). spins its brushes, blinks, and goes "oof" when it bonks into something
export class RoombaView {
  readonly root: THREE.Group;
  private readonly m: RoombaModel;
  private t = 0;
  private yaw: number | null = null;
  private bonk = 0;
  private nextBlink = 2;

  constructor() {
    this.m = buildRoomba();
    this.root = this.m.root;
  }

  update(x: number, z: number, yaw: number, dt: number): void {
    this.t += dt;
    this.root.position.set(x, 0, z);
    // a sudden turn means it just bumped into something
    if (this.yaw !== null && Math.abs(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw))) > 0.4) this.bonk = 1;
    this.yaw = yaw;
    this.root.rotation.y = yaw;
    this.bonk = Math.max(0, this.bonk - dt * 2.5);
    const w = Math.sin(this.bonk * Math.PI * 4) * this.bonk;
    this.m.body.scale.set(1 + 0.06 * w, 1 - 0.12 * w, 1 + 0.06 * w);
    this.m.body.rotation.z = 0.08 * w;
    for (const [i, b] of this.m.brushes.entries()) b.rotation.y += dt * 14 * (i ? -1 : 1);
    this.nextBlink -= dt;
    if (this.nextBlink < 0) this.nextBlink = 2.5 + Math.random() * 3;
    const shut = this.bonk > 0.2 || this.nextBlink < 0.12;
    for (const e of this.m.eyes) e.scale.y = shut ? 0.005 : 0.044;
    this.m.light.visible = Math.sin(this.t * 4) > -0.3;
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

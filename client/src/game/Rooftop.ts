// The moonlit rooftop (PLAN.md Sections 3 and 13): Queen Corvina on her throne
// of tin cans, the three smugglers, string lights, the Big House behind with its
// lit windows, and the yard below with the cat flap. Used behind the start
// screen and lobby (the camera slowly circles) and for the opening cutscene.
//
// The cutscene is acted out here: content/cutscenes.ts lists "shot" beats
// (camera set-ups) and "act" beats (somebody does something). Each act starts
// a little track that runs for a while: walking into a line, bowing, the crown
// slipping, the receipt unrolling, Kiwi going grey, the slide down the drainpipe.

import * as THREE from "three";
import type { Role } from "@snikisnak/shared";
import { PALETTE } from "../render/palette";
import { toonMesh } from "../render/Toon";
import { Character } from "./Characters";
import {
  bigHouse, brickWall, buildingBody, catFlap, chimney, deck, goldenCroissant, receipt, rooftopProps, sittingCat,
  stringLights, yard,
} from "./RooftopSet";
import type { Renderer } from "../render/Renderer";
import type { Act, Shot } from "../content/cutscenes";

/** How far the Queen's wings hang out from her body at rest (radians). */
const REST_WING = 0.12;

function ellipsoid(rx: number, ry: number, rz: number, seg = 10): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)).scale(rx, ry, rz);
}

/** Queen Corvina: a black crow with a bottle-cap crown, a tiny red cape and wings she flaps and points with. */
export function buildCrow(): { root: THREE.Group; head: THREE.Group; crown: THREE.Object3D; wings: [THREE.Group, THREE.Group] } {
  const root = new THREE.Group();
  const body = toonMesh(ellipsoid(0.22, 0.26, 0.3), PALETTE.crow);
  body.position.y = 0.35;
  const sheen = toonMesh(ellipsoid(0.2, 0.18, 0.26), PALETTE.crowSheen, { outline: false });
  sheen.position.set(0, 0.42, -0.04);
  const cape = toonMesh(new THREE.ConeGeometry(0.3, 0.45, 8, 1, true, Math.PI * 0.6, Math.PI * 0.8), PALETTE.jam);
  cape.position.set(0, 0.33, -0.05);
  const tail = toonMesh(new THREE.ConeGeometry(0.12, 0.35, 6), PALETTE.crow);
  tail.position.set(0, 0.25, -0.35);
  tail.rotation.x = -1.9;
  root.add(body, sheen, cape, tail);
  for (const sx of [-1, 1]) {
    const leg = toonMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), PALETTE.ink);
    leg.position.set(sx * 0.08, 0.09, 0);
    root.add(leg);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0.12);
  head.add(toonMesh(ellipsoid(0.15, 0.14, 0.15), PALETTE.crow));
  const beak = toonMesh(new THREE.ConeGeometry(0.05, 0.2, 8), PALETTE.pip);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.02, 0.2);
  head.add(beak);
  for (const sx of [-1, 1]) {
    const eye = toonMesh(ellipsoid(0.03, 0.03, 0.02, 10), PALETTE.paper, { outline: false });
    eye.position.set(sx * 0.07, 0.04, 0.12);
    const pupil = toonMesh(ellipsoid(0.014, 0.016, 0.01, 8), PALETTE.ink, { outline: false });
    pupil.position.set(sx * 0.07, 0.04, 0.14);
    head.add(eye, pupil);
  }
  const crown = toonMesh(new THREE.CylinderGeometry(0.1, 0.11, 0.06, 8), PALETTE.gold);
  crown.position.set(0, 0.16, 0);
  head.add(crown);
  root.add(head);
  // Wings hang at her sides from the shoulders: [0] on her +X side, [1] on her -X side.
  const wings = [1, -1].map((sx) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.21, 0.52, -0.02);
    const wing = toonMesh(ellipsoid(0.06, 0.21, 0.17), PALETTE.crow);
    wing.position.y = -0.17;
    const tip = toonMesh(ellipsoid(0.045, 0.1, 0.11, 8), PALETTE.crowSheen, { outline: false });
    tip.position.set(0, -0.31, -0.03);
    pivot.add(wing, tip);
    pivot.rotation.z = sx * REST_WING;
    root.add(pivot);
    return pivot;
  }) as [THREE.Group, THREE.Group];
  return { root, head, crown, wings };
}

type Track = { start: number; dur: number; tag?: string; run(k: number, t: number): void };

/** Where the smugglers stand in line before the throne, and where they idle on the start screen. */
const LINEUP: Record<Role, [number, number]> = { kiwi: [-0.95, 1.05], mochi: [0, 1.3], pip: [0.95, 1.05] };
const IDLE: Record<Role, [number, number]> = { kiwi: [-1.4, 1.8], mochi: [0, 1.8], pip: [1.4, 1.8] };
const ROLES_ON_ROOF: Role[] = ["kiwi", "mochi", "pip"];
/** Speech bubble heights over each head. */
const BUBBLE_HEIGHT: Record<Role | "crow", number> = { kiwi: 0.7, mochi: 0.7, pip: 1.05, crow: 0.3 };
/** The drainpipe at the back corner of the roof, the yard below, and the Big House's cat flap. */
const PIPE = new THREE.Vector3(4.75, 0, -3.14);
const GROUND = -5;
const FLAP = new THREE.Vector3(-1.5, GROUND, -11.62);
/** Where the receipt runs: off the throne, across the roof, over the parapet, down the wall. */
const RECEIPT_PATH = [
  [0.3, 0.02, -0.2], [0.45, 0.02, 0.6], [0.5, 0.02, 1.9], [0.5, 0.02, 2.6], [0.5, 0.39, 2.78],
  [0.5, 0.41, 3.0], [0.5, 0.0, 3.08], [0.5, -4.8, 3.08],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const GREY = PALETTE.pip;
/** Dawn colours for the ending (the coquette pastels from the bedroom). */
const DAWN_SKY = 0xf7c9d2;
const DAWN_SUN = 0xffd9b0;
const DAWN_GLASS = 0xe7d6ef;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (v: number): number => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const span = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
/** Up, hold, down: 0 → 1 over the first `rise` of k, 1 until 1 - rise, then back to 0. */
const hold = (k: number, rise = 0.2): number => Math.min(smooth(k / rise), smooth((1 - k) / rise));

export class Rooftop {
  readonly root = new THREE.Group();
  private readonly crow = buildCrow();
  private readonly cast = new Map<Role, Character>();
  private readonly pos = new Map<Role, THREE.Vector3>();
  private readonly face = new Map<Role, number>();
  /** How fast each smuggler is walking this frame (0 = standing still). */
  private readonly speed = new Map<Role, number>();
  private readonly catShadow: THREE.Mesh;
  private readonly bigCat = sittingCat();
  private readonly lights: THREE.Mesh[] = [];
  private readonly panes: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  private readonly list = receipt(RECEIPT_PATH);
  private readonly croissant = goldenCroissant();
  private readonly beam: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly flap: THREE.Group;
  // The ending at dawn: a blush sky, a low peach sun, and lights that warm up.
  private readonly hemi: THREE.HemisphereLight;
  private readonly sun: THREE.DirectionalLight;
  private readonly dawnSky: THREE.Mesh;
  private readonly nightBits: THREE.Object3D[] = [];
  /** Crumbs falling off the croissant when she bites it. */
  private readonly crumbBits: THREE.Mesh[] = [];
  /** Pip's bottle cap for the mid-credits payback. */
  private readonly cap: THREE.Mesh;
  private tracks: Track[] = [];
  private t = 0;
  private shot: Shot | "orbit" = "orbit";
  private shotTime = 0;
  private catWalk = -1;
  private readonly lookAt = new THREE.Vector3();
  private readonly camPos = new THREE.Vector3(8, 4, 8);
  private snapCamera = false;
  private attachedTo: Renderer | null = null;
  /** Plays a sound effect for an act (set by the cutscene overlay). */
  sfx: ((name: string, volume?: number) => void) | null = null;

  constructor() {
    this.root.name = "rooftop";
    this.hemi = new THREE.HemisphereLight(PALETTE.hemiSky, PALETTE.hemiGround, 1.8);
    this.root.add(this.hemi);
    const moonLight = new THREE.DirectionalLight(PALETTE.moon, 1.6);
    moonLight.position.set(-6, 10, -8);
    this.sun = moonLight;
    this.root.add(moonLight);
    // Dawn: a sky dome and a sun disk, hidden until the ending.
    this.dawnSky = new THREE.Mesh(new THREE.SphereGeometry(95, 24, 12), new THREE.MeshBasicMaterial({ color: DAWN_SKY, side: THREE.BackSide, fog: false }));
    const sunDisk = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshBasicMaterial({ color: DAWN_SUN, fog: false }));
    sunDisk.position.set(22, 3, -80);
    sunDisk.lookAt(0, 0, 0);
    this.dawnSky.add(sunDisk);
    this.dawnSky.visible = false;
    this.root.add(this.dawnSky);
    for (let i = 0; i < 12; i++) {
      const bit = toonMesh(new THREE.BoxGeometry(0.035, 0.025, 0.03), PALETTE.gold, { outline: false });
      bit.visible = false;
      this.crumbBits.push(bit);
      this.root.add(bit);
    }
    this.cap = toonMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), PALETTE.jam);
    this.cap.visible = false;
    this.root.add(this.cap);

    // The flat roof (a plank deck on a brick building), a low parapet, a chimney, pots and a crate.
    this.root.add(deck(10, 6), buildingBody(10, 6, 4.6), brickWall(-5, 5, 3, 2.87));
    const stack = chimney(0.8, 1.6);
    stack.position.set(-3.5, 0, -1.8);
    this.root.add(stack, rooftopProps());
    // The drainpipe down the back corner, to the yard.
    const pipe = toonMesh(new THREE.CylinderGeometry(0.08, 0.08, 5.4, 7), PALETTE.pip);
    pipe.position.set(PIPE.x, -2.4, PIPE.z);
    const lip = toonMesh(new THREE.CylinderGeometry(0.14, 0.09, 0.18, 7), PALETTE.pip);
    lip.position.set(PIPE.x, 0.3, PIPE.z);
    const ground = yard();
    ground.position.y = GROUND;
    this.root.add(pipe, lip, ground);

    // The throne of tin cans, and the Queen on top.
    const cans: Array<[number, number, number]> = [[-0.45, 0, 0], [0, 0, 0], [0.45, 0, 0], [-0.22, 0.42, 0], [0.22, 0.42, 0], [0, 0.84, 0]];
    for (const [x, y, z] of cans) {
      const can = toonMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 9), y > 0.5 ? PALETTE.jam : PALETTE.pip);
      can.position.set(x, y + 0.2, z - 0.5);
      this.root.add(can);
    }
    this.crow.root.position.set(0, 1.05, -0.5);
    this.root.add(this.crow.root);

    // The three smugglers.
    for (const role of ROLES_ON_ROOF) {
      const c = new Character(role);
      c.setRing(false);
      this.root.add(c.root);
      this.cast.set(role, c);
      this.pos.set(role, new THREE.Vector3());
      this.face.set(role, Math.PI);
      this.speed.set(role, 0);
    }

    // String lights on a sagging wire between two poles.
    this.lights.push(...stringLights(-4.5, 4.5, 2.2, 0.6, -2.6, this.root));

    // The Big House behind: clapboard, a shingled roof, lit windows, two pines, and a cat flap.
    // Its front is at z = -12 and its base is down in the yard (y = -5).
    const house = bigHouse(12, 7, 4, [[-3.5, 5.5], [3.5, 5.5], [0, 2.8]]);
    house.position.set(0, GROUND, -12);
    this.panes = house.userData.panes as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
    const door = catFlap();
    door.root.position.set(FLAP.x, GROUND, -11.97);
    this.flap = door.flap;
    this.root.add(house, door.root);

    // A cat silhouette that crosses the left window now and then (start screen)...
    const cat = new THREE.Shape();
    cat.absellipse(0, 0, 0.55, 0.28, 0, Math.PI * 2, false, 0);
    this.catShadow = new THREE.Mesh(new THREE.ShapeGeometry(cat), new THREE.MeshBasicMaterial({ color: PALETTE.ink }));
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), this.catShadow.material);
    head.position.set(0.55, 0.22, 0);
    for (const ex of [-0.12, 0.12]) {
      const ear = new THREE.Mesh(new THREE.CircleGeometry(0.1, 3), this.catShadow.material);
      ear.position.set(0.55 + ex, 0.42, 0);
      ear.rotation.z = Math.PI / 2;
      this.catShadow.add(ear);
    }
    this.catShadow.add(head);
    this.catShadow.position.set(-5, 0.2, -11.88); // between the window's glow and its crossbars
    this.catShadow.visible = false;
    // ...and Sir Crumbs sitting in it, caught by headlights (cutscene).
    this.bigCat.position.set(-3.5, 0.3, -11.88);
    this.bigCat.scale.setScalar(0.62);
    this.bigCat.visible = false;
    this.root.add(this.catShadow, this.bigCat);

    // Headlights sweeping across the house, the receipt and the croissant vision.
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 9), new THREE.MeshBasicMaterial({
      color: PALETTE.lamp, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.beam.position.set(-9, -0.5, -11.7);
    this.beam.visible = false;
    this.croissant.visible = false;
    this.root.add(this.beam, this.list.root, this.croissant);

    // Stars and the moon.
    const stars = new Float32Array(400 * 3);
    for (let i = 0; i < 400; i++) {
      const a = Math.random() * Math.PI * 2, e = 0.15 + Math.random() * 1.2;
      stars.set([Math.cos(a) * 60, Math.sin(e) * 40, Math.sin(a) * 60 - 20], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(stars, 3));
    const starField = new THREE.Points(sg, new THREE.PointsMaterial({ color: PALETTE.paper, size: 0.25 }));
    this.root.add(starField);
    this.nightBits.push(starField);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color: PALETTE.paper }));
    moon.position.set(-14, 16, -40);
    moon.lookAt(0, 0, 0);
    this.root.add(moon);
    this.nightBits.push(moon);

    this.resetScene();
  }

  /** Show the rooftop and take over the camera. */
  attach(renderer: Renderer): void {
    if (this.attachedTo) return;
    this.attachedTo = renderer;
    renderer.scene.add(this.root);
    renderer.setManualCamera((camera, dt) => this.update(camera, dt));
  }

  detach(): void {
    if (!this.attachedTo) return;
    this.attachedTo.setManualCamera(null);
    this.root.removeFromParent();
    this.attachedTo = null;
  }

  setShot(shot: Shot | "orbit"): void {
    if (shot !== this.shot && shot !== "orbit") this.snapCamera = true; // cut, don't swoop
    this.shot = shot;
    this.shotTime = 0;
  }

  /** The cat silhouette walks across the left window (now and then on the start screen). */
  catCrossing(): void {
    this.catWalk = 0;
  }

  /** Where a speech bubble goes for this speaker: over their head. */
  anchorFor(who: string): { target: THREE.Object3D; height: number } | null {
    if (who === "crow") return { target: this.crow.head, height: BUBBLE_HEIGHT.crow };
    if (who === "crumbs") return { target: this.bigCat, height: 1.2 };
    const c = this.cast.get(who as Role);
    return c ? { target: c.root, height: BUBBLE_HEIGHT[who as Role] } : null;
  }

  /** Back to the start-screen picture: everyone idling at the roof edge, lights on, props away. */
  resetScene(): void {
    this.tracks = [];
    for (const role of ROLES_ON_ROOF) {
      const [x, z] = IDLE[role];
      this.pos.get(role)!.set(x, 0, z);
      this.face.set(role, Math.PI);
      const c = this.cast.get(role)!;
      c.root.visible = true;
      c.root.rotation.set(0, Math.PI, 0);
      this.holder(role).rotation.set(0, 0, 0);
      this.holder(role).position.set(0, 0, 0);
      this.holder(role).scale.set(1, 1, 1);
      c.setTint(GREY, 0);
    }
    for (const p of this.panes) p.material.color.setHex(PALETTE.lamp);
    this.bigCat.visible = false;
    this.beam.visible = false;
    this.list.reveal(0);
    this.croissant.visible = false;
    this.crow.crown.position.set(0, 0.16, 0);
    this.crow.root.rotation.set(0, 0, 0);
    this.crow.root.position.y = 1.05;
    this.crow.wings[0].rotation.set(0, 0, REST_WING);
    this.crow.wings[1].rotation.set(0, 0, -REST_WING);
    this.flap.rotation.x = 0;
    this.setDawn(false);
    this.croissant.scale.setScalar(1);
    this.croissant.rotation.set(0, 0, 0);
    for (const b of this.crumbBits) b.visible = false;
    this.cap.visible = false;
    this.crow.head.rotation.x = 0;
  }

  /** Night or dawn: the sky, the sun, the stars and the window glow. */
  private setDawn(on: boolean): void {
    this.dawnSky.visible = on;
    for (const b of this.nightBits) b.visible = !on;
    this.hemi.color.setHex(on ? DAWN_SKY : PALETTE.hemiSky);
    this.hemi.intensity = on ? 2.1 : 1.8;
    this.sun.color.setHex(on ? DAWN_SUN : PALETTE.moon);
    this.sun.position.set(on ? 8 : -6, on ? 4 : 10, on ? -8 : -8);
  }

  /** Where the croissant sits while the three carry it: between them, a little above. */
  private carried(): THREE.Vector3 {
    const c = new THREE.Vector3();
    for (const r of ROLES_ON_ROOF) c.add(this.pos.get(r)!);
    c.multiplyScalar(1 / 3);
    c.y += 0.6;
    return c;
  }

  /** The model inside a character (spin and tumble it without fighting its facing). */
  private holder(role: Role): THREE.Object3D {
    return this.cast.get(role)!.root.children[0];
  }

  private track(dur: number, run: Track["run"], tag?: string): void {
    this.tracks.push({ start: this.t, dur, tag, run });
  }

  private dropTag(tag: string): void {
    this.tracks = this.tracks.filter((tr) => tr.tag !== tag);
  }

  /** Walk a smuggler from `from` to (x, z) during the window [a, b] of a track's time. */
  private walkTo(role: Role, x: number, z: number, t: number, a: number, b: number, from: THREE.Vector3, y = 0): void {
    const k = span(t, a, b);
    if (k <= 0) return;
    const p = this.pos.get(role)!;
    const e = smooth(k);
    p.set(from.x + (x - from.x) * e, from.y + (y - from.y) * e, from.z + (z - from.z) * e);
    if (k < 1) {
      this.face.set(role, Math.atan2(x - from.x, z - from.z));
      this.speed.set(role, 3);
    }
  }

  /** Where everyone is when an act starts (for walks that begin later in it). */
  private snapshot(): Record<Role, THREE.Vector3> {
    return { kiwi: this.pos.get("kiwi")!.clone(), mochi: this.pos.get("mochi")!.clone(), pip: this.pos.get("pip")!.clone() };
  }

  /** A cutscene act (content/cutscenes.ts). */
  act(name: Act): void {
    const sfx = (n: string, v = 0.8): void => this.sfx?.(n, v);
    switch (name) {
      case "lounge": {
        this.resetScene();
        // Pip leans on the chimney, Mochi nibbles by the crate, Kiwi paces by the parapet.
        this.pos.get("pip")!.set(-2.85, 0, -1.15); this.face.set("pip", 0.9);
        this.pos.get("mochi")!.set(-2.7, 0, 1.25); this.face.set("mochi", -2.3);
        this.pos.get("kiwi")!.set(1.8, 0, 2.2);
        this.track(Infinity, (_k, t) => {
          this.cast.get("pip")!.root.rotation.z = 0.22;
          this.speed.set("mochi", 0.5);
          this.pos.get("kiwi")!.x = 1.8 + Math.sin(t * 1.4) * 0.9;
          this.face.set("kiwi", Math.cos(t * 1.4) > 0 ? Math.PI / 2 : -Math.PI / 2);
          this.speed.set("kiwi", 2);
        }, "lounge");
        break;
      }
      case "flap":
        this.track(1.4, (k, t) => {
          const f = (0.3 + 0.9 * Math.abs(Math.sin(t * 18))) * hold(k, 0.1);
          this.crow.wings[0].rotation.z = REST_WING + f;
          this.crow.wings[1].rotation.z = -REST_WING - f;
          this.crow.root.position.y = 1.05 + 0.06 * Math.abs(Math.sin(t * 18)) * hold(k, 0.1);
        });
        sfx("whoosh", 0.4);
        break;
      case "lineup": {
        this.dropTag("lounge");
        const from = this.snapshot();
        const pipLean = this.cast.get("pip")!.root;
        this.track(1.9, (_k, t) => {
          this.walkTo("kiwi", LINEUP.kiwi[0], LINEUP.kiwi[1], t, 0, 0.9, from.kiwi);
          this.walkTo("mochi", LINEUP.mochi[0], LINEUP.mochi[1], t, 0.15, 1.15, from.mochi);
          this.walkTo("pip", LINEUP.pip[0], LINEUP.pip[1], t, 0.45, 1.9, from.pip);
          pipLean.rotation.z = 0.22 * (1 - span(t, 0.45, 0.8));
          for (const r of ROLES_ON_ROOF) if (this.speed.get(r) === 0 && t > 0.9) this.face.set(r, Math.PI);
        });
        break;
      }
      case "bow":
        // Kiwi and Mochi bow low. Pip looks the other way.
        this.track(2.2, (k) => {
          const b = hold(k, 0.25);
          this.cast.get("kiwi")!.root.rotation.x = 0.5 * b;
          this.cast.get("mochi")!.root.rotation.x = 0.55 * b;
          this.face.set("pip", Math.PI + 0.7 * b);
        });
        break;
      case "crownSlip":
        this.track(2.4, (_k, t) => {
          const slip = smooth(span(t, 0, 0.25)) * (1 - smooth(span(t, 1.4, 1.9)));
          this.crow.crown.position.set(0.09 * slip, 0.16 - 0.04 * slip, 0);
          this.crow.crown.rotation.z = 0.6 * slip;
          this.crow.wings[0].rotation.z = REST_WING + 1.6 * hold(span(t, 1.2, 2.1), 0.3);
          this.crow.head.rotation.z = -0.25 * slip;
        });
        break;
      case "pose-kiwi":
      case "pose-mochi":
      case "pose-pip": {
        const role = name.slice(5) as Role;
        const tints = [PALETTE.cheese, PALETTE.blueberry, PALETTE.jam, PALETTE.leaf];
        this.track(1.2, (k, t) => {
          this.face.set(role, k < 0.95 ? 0 : Math.PI);
          this.pos.get(role)!.y = Math.abs(Math.sin(span(t, 0.1, 0.9) * Math.PI * 2)) * 0.14;
          if (role === "kiwi") {
            // Kiwi flickers through colours.
            const i = Math.min(tints.length - 1, Math.floor(k * tints.length));
            this.cast.get("kiwi")!.setTint(tints[i], k < 0.95 ? 0.85 : 0);
          } else if (role === "mochi") {
            this.holder("mochi").scale.set(1 + 0.18 * hold(k), 1 - 0.06 * hold(k), 1);
          } else {
            this.holder("pip").rotation.y = smooth(span(t, 0.15, 0.85)) * Math.PI * 2;
          }
        });
        break;
      }
      case "lightsOut":
        // The humans go to bed: windows go dark one by one.
        this.track(2.6, (_k, t) => {
          this.panes.forEach((p, i) => { if (t > 0.6 + i * 0.6) p.material.color.setHex(0x283050); });
        });
        break;
      case "scroll": {
        // She kicks the list off the throne; it unrolls across the roof and over the edge.
        let plipped = false;
        this.track(3.0, (_k, t) => {
          this.crow.root.rotation.x = -0.25 * hold(span(t, 0, 0.45), 0.4);
          this.list.reveal(smooth(span(t, 0.2, 2.6)));
          if (t > 2.6 && !plipped) { plipped = true; sfx("pap", 0.5); }
        });
        sfx("cardFlip", 1);
        break;
      }
      case "crayon": {
        // Mochi trots to the list and scribbles on it.
        const from = this.snapshot();
        const spot = new THREE.Vector3(0.28, 0, 1.75);
        this.track(2.4, (_k, t) => {
          this.walkTo("mochi", spot.x, spot.z, t, 0, 0.5, from.mochi);
          const scribbling = t > 0.5 && t < 1.8;
          if (scribbling) this.face.set("mochi", Math.PI / 2);
          this.cast.get("mochi")!.root.rotation.z = scribbling ? Math.sin(t * 30) * 0.12 : 0;
          this.walkTo("mochi", LINEUP.mochi[0], LINEUP.mochi[1], t, 1.8, 2.3, spot);
          if (t >= 2.3) this.face.set("mochi", Math.PI);
        });
        break;
      }
      case "headlights":
        // A car's headlights sweep the house and catch Sir Crumbs sitting in a window.
        this.track(1.8, (k) => {
          this.beam.visible = k < 1;
          this.beam.position.x = -9 + 18 * k;
          if (this.beam.position.x > -4) { this.panes[0].material.color.setHex(PALETTE.lamp); this.bigCat.visible = true; }
        });
        sfx("bell", 0.9);
        break;
      case "grey":
        this.track(2.2, (k, t) => {
          this.cast.get("kiwi")!.setTint(GREY, Math.min(1, k * 4));
          this.cast.get("kiwi")!.root.rotation.z = Math.sin(t * 55) * 0.06 * (1 - k);
        }, "grey");
        break;
      case "ungrey":
        this.dropTag("grey");
        this.track(2.0, (k) => this.cast.get("kiwi")!.setTint(GREY, 1 - smooth(k)));
        break;
      case "croissant":
        // The Golden Croissant rises behind her like a vision.
        this.track(3.8, (k, t) => {
          this.croissant.visible = k < 1;
          const up = smooth(span(t, 0, 1.4)), away = smooth(span(t, 3.2, 3.8));
          this.croissant.position.set(0.15, 1.3 + up * 1.5, -1.3);
          this.croissant.rotation.y = Math.sin(t * 1.5) * 0.5;
          this.croissant.scale.setScalar(Math.max(0.001, up * (1 - away)));
          const lift = hold(span(t, 0.4, 3.2), 0.15);
          this.crow.wings[0].rotation.z = REST_WING + 1.1 * lift;
          this.crow.wings[1].rotation.z = -REST_WING - 1.1 * lift;
        });
        sfx("breadboxDing", 0.6);
        break;
      case "point":
        // "Now go!" One wing points at the house; everyone looks.
        this.track(3.0, (k) => {
          const p = hold(k, 0.15);
          this.crow.wings[0].rotation.set(0, -0.5 * p, REST_WING + 1.45 * p);
          this.crow.root.rotation.y = 0.45 * p;
          for (const r of ROLES_ON_ROOF) {
            const at = this.pos.get(r)!;
            if (k > 0.2) this.face.set(r, Math.atan2(PIPE.x - at.x, PIPE.z - at.z));
          }
        });
        break;
      case "slide":
        this.slide(sfx);
        break;
      case "dawn":
        this.resetScene();
        this.setDawn(true);
        for (const pane of this.panes) pane.material.color.setHex(DAWN_GLASS);
        // Everyone starts down the drainpipe, out of sight.
        for (const r of ROLES_ON_ROOF) { this.pos.get(r)!.set(PIPE.x, -1.6, PIPE.z); this.cast.get(r)!.root.visible = false; }
        break;
      case "haul": {
        // Up the drainpipe one by one, then drag the croissant to the throne together.
        const order: Role[] = ["pip", "mochi", "kiwi"];
        const spot: Record<Role, [number, number]> = { pip: [3.9, -2.2], mochi: [4.2, -1.7], kiwi: [3.6, -1.6] };
        this.croissant.visible = true;
        this.croissant.scale.setScalar(0.75);
        let heaved = false;
        this.track(6.5, (_k, t) => {
          order.forEach((r, i) => {
            const a = i * 0.5, p = this.pos.get(r)!;
            if (t < a) return;
            this.cast.get(r)!.root.visible = true;
            if (t < a + 0.9) {
              p.set(PIPE.x, -1.6 + 1.6 * smooth(span(t, a, a + 0.9)), PIPE.z);
              this.face.set(r, 0);
            } else {
              const from = new THREE.Vector3(PIPE.x, 0, PIPE.z);
              this.walkTo(r, spot[r][0], spot[r][1], t, a + 0.9, a + 1.5, from);
              this.walkTo(r, LINEUP[r][0], LINEUP[r][1] - 0.2, t, 2.6, 5.6, new THREE.Vector3(spot[r][0], 0, spot[r][1]));
              if (t >= 2.6 && t < 5.6) this.speed.set(r, 1.2); // a slow, heavy drag
            }
          });
          // The croissant comes up last and rides between them.
          const up = smooth(span(t, 1.6, 2.4));
          const c = this.carried();
          this.croissant.position.set(t < 2.4 ? PIPE.x : c.x, t < 2.4 ? -1 + up * 1.6 : 0.55 + Math.abs(Math.sin(t * 6)) * 0.05, t < 2.4 ? PIPE.z : c.z);
          this.croissant.rotation.set(-Math.PI / 2 + Math.sin(t * 3) * 0.08, 0, t * 0.4);
          if (t > 2.4 && !heaved) { heaved = true; sfx("pap", 0.8); }
          if (t >= 5.6) for (const r of ROLES_ON_ROOF) this.face.set(r, Math.PI);
        });
        break;
      }
      case "present":
        // The croissant floats up to the Queen. She leans in.
        this.track(1.6, (k) => {
          const from = this.carried();
          const e = smooth(k);
          this.croissant.position.set(from.x + (0.32 - from.x) * e, 0.55 + e * 0.42, from.z + (0.25 - from.z) * e);
          this.croissant.rotation.set(-Math.PI / 2 + 0.5 * e, 0, 0.4 * e);
          this.croissant.scale.setScalar(0.75 - 0.15 * e);
          this.crow.root.rotation.x = 0.2 * e;
        });
        sfx("breadboxDing", 0.5);
        break;
      case "bite": {
        // One tiny royal bite. Crumbs everywhere.
        this.track(2.6, (_k, t) => {
          const dip = hold(span(t, 0, 0.6), 0.4);
          this.crow.head.rotation.x = 0.5 * dip;
          if (t > 0.3) this.croissant.scale.set(0.52, 0.6, 0.6);
          this.crumbBits.forEach((b, i) => {
            const a = (i / this.crumbBits.length) * Math.PI * 2, tt = t - 0.3;
            b.visible = tt > 0 && tt < 2.2;
            if (!b.visible) return;
            b.position.set(0.25 + Math.cos(a) * (0.1 + tt * 0.35), Math.max(0.02, 1.05 + tt * 0.8 - 4.5 * tt * tt), 0.25 + Math.sin(a) * (0.1 + tt * 0.35));
            b.rotation.set(tt * 9 + i, tt * 7, 0);
          });
        });
        sfx("munch", 0.9);
        break;
      }
      case "innocent":
        // Mochi looks left, looks right, cheeks puffed, whistling at the sky.
        this.track(4.0, (k, t) => {
          this.face.set("mochi", Math.PI + Math.sin(t * 2.2) * 0.8 * hold(k, 0.1));
          this.holder("mochi").scale.set(1 + 0.15 * hold(k, 0.1), 1, 1);
          this.pos.get("mochi")!.y = Math.abs(Math.sin(t * 1.1)) * 0.03;
        });
        break;
      case "cheer": {
        const tints = [PALETTE.jam, PALETTE.cheese, PALETTE.leaf, PALETTE.blueberry, PALETTE.crowSheen, PALETTE.crumbs];
        this.track(5.5, (k, t) => {
          ROLES_ON_ROOF.forEach((r, i) => {
            this.pos.get(r)!.y = Math.abs(Math.sin(t * 7 + i)) * 0.22 * (1 - k * 0.3);
            this.face.set(r, Math.PI + Math.sin(t * 3 + i) * 0.4);
          });
          // Kiwi cycles through every colour at once.
          this.cast.get("kiwi")!.setTint(tints[Math.floor(t * 9) % tints.length], k < 0.97 ? 0.85 : 0);
          const f = 0.4 + 0.9 * Math.abs(Math.sin(t * 14));
          this.crow.wings[0].rotation.z = REST_WING + f;
          this.crow.wings[1].rotation.z = -REST_WING - f;
        });
        break;
      }
      case "crumbsWindow":
        // Back at the house: Sir Crumbs sulks in the window, staring at the roof.
        this.bigCat.visible = true;
        this.panes[0].material.color.setHex(DAWN_SUN);
        sfx("bell", 0.7);
        break;
      case "bottlecap": {
        // Pip strolls up and hands over one bottle cap. Debt paid. Nearly.
        const from = this.snapshot().pip;
        this.track(5.5, (_k, t) => {
          this.walkTo("pip", 0.45, 0.35, t, 0, 1.4, from);
          if (t > 1.4) this.face.set("pip", Math.PI + 0.3);
          const hand = smooth(span(t, 1.6, 2.4));
          this.cap.visible = t > 1.4 && t < 5.4;
          this.cap.position.set(0.4 - 0.3 * hand, 0.55 + 0.6 * hand, 0.3 - 0.25 * hand);
          this.cap.rotation.set(Math.PI / 2 * (1 - hand), t * 2, 0);
          this.walkTo("pip", from.x, from.z, t, 3.8, 5.2, new THREE.Vector3(0.45, 0, 0.35));
          if (t >= 5.2) this.face.set("pip", Math.PI);
        });
        break;
      }
    }
  }

  /**
   * Off they go: run to the drainpipe, slide down one by one (Pip smoothly,
   * Mochi tumbling, Kiwi clinging), then scurry across the yard and in
   * through the cat flap.
   */
  private slide(sfx: (n: string, v?: number) => void): void {
    const from = this.snapshot();
    const queue: Record<Role, [number, number, number, number]> = {
      // x, z, start, end of the run to the pipe
      pip: [4.35, -2.62, 0, 0.7], mochi: [4.0, -2.2, 0.1, 0.9], kiwi: [3.65, -1.8, 0.2, 1.1],
    };
    const down: Record<Role, [number, number]> = { pip: [0.9, 1.6], mochi: [1.45, 2.35], kiwi: [2.35, 3.6] };
    const off: Record<Role, [number, number]> = { pip: [4.3, -3.7], mochi: [5.1, -3.75], kiwi: [4.7, -4.0] };
    const dash: Record<Role, [number, number]> = { pip: [3.7, 5.3], mochi: [3.85, 5.55], kiwi: [4.0, 5.9] };
    const bottom = new THREE.Vector3(PIPE.x, GROUND, PIPE.z + 0.12);
    const entered: number[] = [];
    const cues = new Set<string>();
    const cue = (id: string, t: number, at: number, n: string, v = 0.8): void => {
      if (t >= at && !cues.has(id)) { cues.add(id); sfx(n, v); }
    };
    this.track(6.4, (_k, t) => {
      for (const role of ROLES_ON_ROOF) {
        const c = this.cast.get(role)!;
        const p = this.pos.get(role)!;
        const [qx, qz, q0, q1] = queue[role];
        const [d0, d1] = down[role];
        // 1. Run to the queue by the pipe.
        if (t < d0 - 0.15) this.walkTo(role, qx, qz, t, q0, q1, from[role]);
        // 2. Hop onto the pipe, then down it.
        if (t >= d0 - 0.15 && t < d1) {
          const k = span(t, d0, d1);
          const y = role === "kiwi" ? -5 * ((Math.floor(k * 6) + smooth((k * 6) % 1)) / 6) : -5 * k * k;
          p.set(PIPE.x, Math.min(0, y), PIPE.z + 0.12);
          this.face.set(role, 0);
          this.holder(role).rotation.x = role === "mochi" ? k * Math.PI * 6 : 0;
          this.holder(role).position.y = role === "mochi" ? 0.15 * Math.sin(k * Math.PI) : 0;
          c.root.rotation.z = role === "kiwi" ? Math.sin(t * 25) * 0.1 : 0;
          cue(`${role}-down`, t, d0, role === "kiwi" ? "hup" : "whoosh", 0.6);
        }
        // 3. Land and step off.
        const [a, b] = dash[role];
        if (t >= d1 && t < a) {
          this.holder(role).rotation.x = 0;
          this.holder(role).position.y = 0;
          c.root.rotation.z = 0;
          cue(`${role}-land`, t, d1, "putdown", 0.9);
          if (t < d1 + 0.3) this.walkTo(role, off[role][0], off[role][1], t, d1, d1 + 0.3, bottom, GROUND);
          else p.set(off[role][0], GROUND, off[role][1]);
          this.face.set(role, Math.atan2(FLAP.x - p.x, FLAP.z - p.z));
        }
        // 4. Scurry to the cat flap and in.
        if (t >= a) {
          this.walkTo(role, FLAP.x, FLAP.z, t, a, b, new THREE.Vector3(off[role][0], GROUND, off[role][1]), GROUND);
          if (t >= b && c.root.visible) { c.root.visible = false; entered.push(t); sfx("pap", 0.7); }
        }
      }
      // The flap swings each time someone goes through.
      this.flap.rotation.x = entered.reduce((sum, at) => sum - Math.sin((t - at) * 14) * Math.exp(-(t - at) * 4) * 0.9, 0);
    });
  }

  private update(camera: THREE.PerspectiveCamera, dt: number): void {
    this.t += dt;
    this.shotTime += dt;

    // The Queen tilts her head and her crown wobbles (acts can take over after this).
    this.crow.head.rotation.z = Math.sin(this.t * 0.9) * 0.15;
    this.crow.head.rotation.y = Math.sin(this.t * 0.4) * 0.3;
    this.crow.crown.rotation.z = Math.sin(this.t * 5) * 0.08;
    this.lights.forEach((b, i) => b.scale.setScalar(0.8 + 0.25 * Math.sin(this.t * 2 + i)));

    // Run the acts, then pose everyone.
    for (const r of ROLES_ON_ROOF) this.speed.set(r, 0);
    for (const tr of this.tracks) {
      const t = this.t - tr.start;
      tr.run(tr.dur === Infinity ? 0 : clamp01(t / tr.dur), t);
    }
    this.tracks = this.tracks.filter((tr) => this.t - tr.start < tr.dur);
    for (const role of ROLES_ON_ROOF) {
      const c = this.cast.get(role)!;
      const p = this.pos.get(role)!;
      c.setPose(p.x, p.z, this.face.get(role)!);
      c.root.position.y = p.y;
      const sp = this.speed.get(role)!;
      c.update(dt, { moving: sp > 0, sneaking: false, speed: sp });
    }

    if (this.catWalk >= 0) {
      this.catWalk += dt;
      this.catShadow.visible = true;
      this.catShadow.position.x = -5 + this.catWalk * 0.9;
      if (this.catWalk > 3.4) { this.catWalk = -1; this.catShadow.visible = false; }
    } else if (this.shot === "orbit" && Math.random() < dt / 20) {
      this.catCrossing();
    }

    this.placeCamera(camera, dt);
  }

  /** Camera set-ups for each shot. Shots cut (no swoop); some drift a little within the shot. */
  private placeCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    const st = this.shotTime;
    const at = (r: Role): THREE.Vector3 => this.pos.get(r)!;
    const pos = new THREE.Vector3(), look = new THREE.Vector3();
    let fov = 40;
    switch (this.shot) {
      case "orbit": {
        const a = this.t * 0.08;
        pos.set(Math.sin(a) * 7, 3.2, Math.cos(a) * 7 + 1);
        look.set(0, 0.9, 0);
        break;
      }
      case "wide":
      case "open": {
        const k = smooth(st / 2.5);
        pos.set(0, 7.5 - k * 4.9, 11 - k * 4.6);
        look.set(0, 0.9 - (1 - k) * 0.6, 0);
        break;
      }
      case "throne":
        pos.set(0.7 - st * 0.03, 1.75, 2.3 - st * 0.05);
        look.set(0, 1.45, -0.5);
        fov = 34;
        break;
      case "line":
      case "roof":
        // Over the Queen's shoulder (in front of the string lights), looking at the three.
        pos.set(1.55, 1.3, -2.15);
        look.set(-0.5, 0.42, 1.05);
        fov = 50;
        break;
      case "pip":
        pos.set(0.55, 0.95, -0.35);
        look.set(at("pip").x, 0.55, at("pip").z);
        fov = 34;
        break;
      case "card-kiwi":
      case "card-mochi":
      case "card-pip": {
        const p = at(this.shot.slice(5) as Role);
        pos.set(p.x + 0.35, 0.6, p.z + 1.45);
        look.set(p.x, 0.35, p.z);
        fov = 32;
        break;
      }
      case "house":
        pos.set(-0.5 + st * 0.05, 2.0, 3.5);
        look.set(0, -0.5, -12);
        fov = 30;
        break;
      case "list":
        pos.set(2.9, 3.0, 4.8);
        look.set(0.3, -0.2 - smooth(st / 2.6) * 0.8, 1.9);
        fov = 44;
        break;
      case "crumbs":
        // Past the chimney, at the window where Sir Crumbs sits.
        pos.set(-1.4, 1.1, 1.2);
        look.set(-3.5, 0.45, -12);
        fov = 15 - Math.min(st, 4) * 0.5;
        break;
      case "kiwi":
        pos.set(-0.75, 0.75, -0.25);
        look.set(at("kiwi").x, 0.3, at("kiwi").z);
        fov = 30;
        break;
      case "rules": {
        const a = 0.55 + st * 0.06;
        pos.set(Math.sin(a) * 4.2, 2.1, Math.cos(a) * 4.2 - 0.2);
        look.set(0, 0.9, 0);
        break;
      }
      case "croissant":
        pos.set(0.45, 0.75, 2.2);
        look.set(0.05, 2.05, -0.8);
        fov = 46;
        break;
      case "drainpipe":
        pos.set(7.2, -3.5, -6.9);
        look.set(PIPE.x, -1.0 - smooth(st / 3.4) * 2.6, PIPE.z);
        fov = 50;
        break;
      case "dawn": {
        // From the yard side, up at the roof edge as they climb over it.
        pos.set(7.6, 1.2, 1.8);
        look.set(PIPE.x - 1.2, 0.1, PIPE.z + 1);
        fov = 42;
        break;
      }
      case "haul":
        pos.set(3.2 - st * 0.12, 1.6, 4.2);
        look.set(1.5 - st * 0.25, 0.4, -0.2);
        fov = 44;
        break;
      case "bite":
        // The throne close-up, a little lower so the croissant is in it too.
        pos.set(0.7, 1.6, 2.3);
        look.set(0.1, 1.2, -0.3);
        fov = 36;
        break;
      case "credits": {
        const a = -0.5 + st * 0.03;
        pos.set(Math.sin(a) * 5.2 + 1.6, 2.3, Math.cos(a) * 5.2);
        look.set(1.2, 0.8, 0);
        fov = 40;
        break;
      }
      case "yard":
        pos.set(3.6, -3.0, -5.2);
        look.set(-1.0, -4.6, -11.0);
        fov = 44;
        break;
    }
    const ease = this.snapCamera ? 1 : 1 - Math.exp(-dt * (this.shot === "orbit" ? 1.5 : 6));
    this.snapCamera = false;
    this.camPos.lerp(pos, ease);
    this.lookAt.lerp(look, ease);
    camera.position.copy(this.camPos);
    camera.lookAt(this.lookAt);
    if (Math.abs(camera.fov - fov) > 0.1) {
      camera.fov = ease === 1 ? fov : camera.fov + (fov - camera.fov) * ease;
      camera.updateProjectionMatrix();
    }
  }
}

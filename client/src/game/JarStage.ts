// The jar stage: a little lit set, far below the room, where the jar moments
// play out up close.
//
// - Caught (only on the jarred player's screen): Sir Crumbs's giant paw lowers
//   you into a big glass jar and lets go, then comes back with the lid, screws
//   it on and gives it two smug taps.
// - Rescue (on the screens of everyone involved: the jarred player and anyone
//   holding F at the jar): the helpers stand on crates either side of the jar,
//   shoving at the lid. It twists and rises as the rescue progress fills.
// - Freed: the lid pops off and spins away, you hop out, the helpers cheer.
//
// It's only a picture of what the server decides: getting jarred, the rescue
// progress and the pop all still come from the room state. Timings here are
// presentation, not gameplay.

import * as THREE from "three";
import type { Role } from "@snikisnak/shared";
import { CHARACTER_SCALE, Character } from "./Characters";
import { PALETTE } from "../render/palette";
import { toonMesh } from "../render/Toon";
import { flat } from "../render/materials";
import type { GameAudio } from "../audio";
import { GLASS_FLOOR, JAR_HEIGHT, JAR_RADIUS, LID_HEIGHT, LID_SEAT, buildMasonJar, buildMasonLid } from "./MasonJar";

/** Where the stage sits: far below the room, out of reach of the room's lamps. */
const STAGE_AT = new THREE.Vector3(0, -120, 0);
/** Rough standing heights of the smugglers (for hanging them from the paw and sizing crates). */
const HEIGHT: Record<Role, number> = { kiwi: 0.36 * CHARACTER_SCALE, mochi: 0.34 * CHARACTER_SCALE, pip: 0.72 * CHARACTER_SCALE };
/** Half their length front to back (how far a helper stands from the lid's edge). */
const HALF_LENGTH: Record<Role, number> = { kiwi: 0.24 * CHARACTER_SCALE, mochi: 0.15 * CHARACTER_SCALE, pip: 0.15 * CHARACTER_SCALE };
const PAW_HIGH = 3.4;
/** The caught cutscene and the freed outro, in seconds. */
const CAUGHT_TIME = 3.8;
const FREED_TIME = 1.6;
const PINK = new THREE.Color(PALETTE.jam).lerp(new THREE.Color(PALETTE.paper), 0.45).getHex();
const STRIPE = new THREE.Color(PALETTE.crumbs).lerp(new THREE.Color(PALETTE.darkWood), 0.4).getHex();

type Mode = "off" | "caught" | "rescue" | "freed";

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeInOut = (v: number): number => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const easeOut = (v: number): number => 1 - (1 - clamp01(v)) ** 3;
/** Progress of time t through the window [a, b], 0..1. */
const span = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));

/** Put a character at a spot (setPose keeps feet on y = 0, so set the height after). */
function place(c: Character, x: number, y: number, z: number, facing: number): void {
  c.setPose(x, z, facing);
  c.root.position.y = y;
}

function ellipsoid(rx: number, ry: number, rz: number, seg = 9): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.7))).scale(rx, ry, rz);
}

/** Sir Crumbs's paw: an orange striped arm reaching down, a white sock, pink toe beans. */
function buildPaw(): { root: THREE.Group; hand: THREE.Group; grip: THREE.Group } {
  const root = new THREE.Group();
  const arm = toonMesh(new THREE.CylinderGeometry(0.25, 0.3, 4.2, 8), PALETTE.crumbs);
  arm.position.y = 2.2;
  root.add(arm);
  for (const y of [0.9, 1.5, 2.1]) {
    const stripe = toonMesh(new THREE.CylinderGeometry(0.262 + (2.2 - y) * 0.012, 0.27 + (2.2 - y) * 0.012, 0.16, 8), STRIPE, { outline: false });
    stripe.position.y = y;
    root.add(stripe);
  }
  // The hand tilts so its toe beans face the camera as it comes down.
  const hand = new THREE.Group();
  hand.rotation.x = -0.65;
  hand.add(toonMesh(ellipsoid(0.36, 0.2, 0.42), PALETTE.paper));
  for (let i = 0; i < 4; i++) {
    const toe = toonMesh(ellipsoid(0.1, 0.09, 0.11, 7), PALETTE.paper);
    toe.position.set(-0.24 + i * 0.16, 0.02, 0.33 - Math.abs(i - 1.5) * 0.04);
    hand.add(toe);
  }
  const pad = toonMesh(ellipsoid(0.16, 0.05, 0.13, 8), PINK, { outline: false });
  pad.position.set(0, -0.17, -0.03);
  hand.add(pad);
  for (let i = 0; i < 4; i++) {
    const bean = toonMesh(ellipsoid(0.055, 0.035, 0.06, 7), PINK, { outline: false });
    bean.position.set(-0.24 + i * 0.16, -0.13, 0.3 - Math.abs(i - 1.5) * 0.04);
    hand.add(bean);
  }
  root.add(hand);
  const grip = new THREE.Group();
  grip.position.y = -0.26;
  root.add(grip);
  return { root, hand, grip };
}

/** A wooden crate a helper stands on, scaled to height h. */
function crate(h: number): THREE.Group {
  const g = new THREE.Group();
  const wood = flat(0x9a6b45), dark = flat(0x7a5234);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, h, 0.5), wood);
  body.position.y = h / 2;
  g.add(body);
  for (const y of [0.04, h - 0.04]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.06, 0.53), dark);
    band.position.y = y;
    g.add(band);
  }
  return g;
}

export class JarStage {
  readonly root = new THREE.Group();
  private readonly cast = new Map<Role, Character>();
  private readonly paw = buildPaw();
  private readonly jar = buildMasonJar();
  private readonly lid = buildMasonLid();
  private readonly crates: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private mode: Mode = "off";
  private t = 0;
  private jarred: Role = "kiwi";
  private helpers: Role[] = [];
  private progress = 0;
  private shake = 0;
  private cues = new Set<string>();
  private readonly lidFly = new THREE.Vector3();
  private readonly camPos = new THREE.Vector3();
  private readonly camLook = new THREE.Vector3();

  constructor(private readonly sound: GameAudio | null) {
    this.root.name = "jar-stage";
    this.root.position.copy(STAGE_AT);
    this.root.visible = false;

    // A round counter top under a warm light, against a dark curtain.
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.5, 0.2, 14), flat(0xc98d52));
    top.position.y = -0.1;
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(2.52, 2.52, 0.08, 14), flat(PALETTE.darkWood));
    edge.position.y = -0.17;
    const curtain = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 7, 18, 1, true), flat(0x2a2036, { side: THREE.BackSide }));
    curtain.position.y = 2;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), new THREE.MeshBasicMaterial({ color: PALETTE.lamp, transparent: true, opacity: 0.18, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.006;
    const key = new THREE.PointLight(PALETTE.lamp, 4, 9, 1.5);
    key.position.set(0.6, 2.4, 3.0);
    const fill = new THREE.PointLight(PALETTE.moon, 5, 9, 1.5);
    fill.position.set(-2.2, 1.6, 1.2);
    this.root.add(top, edge, curtain, pool, key, fill, this.jar, this.lid, this.paw.root, ...this.crates);
    this.wings[0].position.set(-1.25, 1.05, 0.4);
    this.wings[1].position.set(1.25, 1.05, 0.4);
    this.root.add(...this.wings);

    for (const role of ["kiwi", "mochi", "pip"] as Role[]) {
      const c = new Character(role);
      c.setRing(false);
      c.setMarker(false);
      c.root.visible = false;
      this.root.add(c.root);
      this.cast.set(role, c);
    }
  }

  get active(): boolean {
    return this.mode !== "off";
  }

  /** Spots at the sides of the stage for bubbles from friends who aren't in the scene. */
  private readonly wings = [new THREE.Object3D(), new THREE.Object3D()];

  /** A side spot for an off-stage speaker's bubble (0 = left, 1 = right). */
  offstageAnchor(i: number): THREE.Object3D {
    return this.wings[i % 2];
  }

  /** Who is on stage right now (bubbles over them move here too). */
  anchorFor(role: Role): THREE.Object3D | null {
    if (!this.active) return null;
    const c = this.cast.get(role);
    return c && c.root.visible ? c.root : null;
  }

  /** Play "caught": the paw drops this smuggler in the jar and screws the lid on. */
  playCaught(role: Role): void {
    this.jarred = role;
    this.helpers = [];
    this.start("caught");
  }

  /** Show the rescue: helpers either side shoving at the lid, which rises with progress (0..1). */
  setRescue(jarred: Role, helpers: Role[], progress: number): void {
    if (this.mode === "caught" || this.mode === "freed") return;
    this.jarred = jarred;
    this.helpers = helpers.slice(0, 2);
    this.progress = progress;
    if (this.mode !== "rescue") this.start("rescue");
  }

  /** The jar pops: lid off, out you hop. */
  playFreed(): void {
    if (this.mode !== "rescue") return;
    this.lidFly.set(0.8, 3.4, 0.4);
    this.start("freed");
  }

  stop(): void {
    this.mode = "off";
    this.root.visible = false;
  }

  /** Leave the rescue view (the helpers let go of F). The caught and freed scenes play out. */
  stopRescue(): void {
    if (this.mode === "rescue") this.stop();
  }

  /** True during the paw-and-lid scene (it gets letterbox bars). */
  get isCaughtScene(): boolean {
    return this.mode === "caught";
  }

  private start(mode: Mode): void {
    this.mode = mode;
    this.t = 0;
    this.cues.clear();
    this.root.visible = true;
    this.paw.root.visible = mode === "caught";
    for (const [role, c] of this.cast) c.root.visible = role === this.jarred || this.helpers.includes(role);
    this.placeCrates();
    if (mode !== "freed") this.lid.rotation.set(0, 0, 0);
  }

  /** Play a sound once per cutscene at a cue. */
  private cue(name: string, at: number, sfx: string, volume = 0.8): void {
    if (this.t < at || this.cues.has(name)) return;
    this.cues.add(name);
    this.sound?.sfx.play(sfx, undefined, volume, "ui");
  }

  /** Helpers stand on crates tall enough to reach the lid, left and right of the jar. */
  private placeCrates(): void {
    this.crates.forEach((slot, i) => {
      slot.clear();
      const role = this.helpers[i];
      slot.visible = !!role;
      if (!role) return;
      const h = Math.min(0.8, Math.max(0.15, LID_SEAT + 0.05 - HEIGHT[role] * 0.8));
      slot.add(crate(h));
      slot.userData.h = h;
      slot.position.set((i === 0 ? -1 : 1) * (JAR_RADIUS + 0.05 + HALF_LENGTH[role] + 0.06), 0, 0);
    });
  }

  update(dt: number): void {
    if (this.mode === "off") return;
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 3);
    const inJar = this.cast.get(this.jarred)!;
    if (this.mode === "caught") this.updateCaught(inJar, dt);
    else if (this.mode === "rescue") this.updateRescue(inJar, dt);
    else this.updateFreed(inJar, dt);
  }

  private updateCaught(c: Character, dt: number): void {
    const t = this.t;
    const g = this.paw.grip;
    const hang = HEIGHT[this.jarred];
    // Paw height over time: down with you, up, down with the lid, two taps, gone.
    const holdY = JAR_HEIGHT - 0.12 + hang - g.position.y;
    const lidY = LID_SEAT + LID_HEIGHT - g.position.y;
    let y = PAW_HIGH;
    if (t < 1.0) y = PAW_HIGH + (holdY - PAW_HIGH) * easeInOut(span(t, 0, 0.95));
    else if (t < 1.25) y = holdY + 0.05 * span(t, 1.0, 1.25);
    else if (t < 1.75) y = holdY + (PAW_HIGH - holdY) * easeInOut(span(t, 1.25, 1.75));
    else if (t < 2.55) y = PAW_HIGH + (lidY - PAW_HIGH) * easeInOut(span(t, 1.75, 2.55));
    else if (t < 3.05) y = lidY + Math.abs(Math.sin(span(t, 2.6, 3.05) * Math.PI * 2)) * 0.12;
    else y = lidY + (PAW_HIGH - lidY) * easeInOut(span(t, 3.1, 3.6));
    this.paw.root.position.set(0.06, y, 0.02);
    this.paw.root.rotation.y = Math.sin(t * 2) * 0.08;

    // You: dangling under the paw (wriggling), then dropped into the jar with a bump.
    if (t < 1.05) {
      place(c, 0.06, y + g.position.y - hang, 0.02, Math.sin(t * 9) * 0.3);
      c.root.rotation.z = Math.sin(t * 7) * 0.12;
      c.root.scale.setScalar(1);
    } else {
      const fall = span(t, 1.05, 1.4);
      const fromY = holdY + g.position.y - hang;
      place(c, 0, fromY + (GLASS_FLOOR - fromY) * fall * fall, 0, t > 3.1 ? Math.sin(t * 3) * 0.5 : 0);
      c.root.rotation.z = 0;
      const land = t - 1.4;
      const squash = land > 0 && land < 0.25 ? 1 - Math.sin((land / 0.25) * Math.PI) * 0.25 : 1;
      c.root.scale.set(2 - squash, squash, 2 - squash);
    }
    c.update(dt, { moving: t < 1.05, sneaking: false, speed: 2.5 });

    // The lid: off in the paw's grip until it seats with a clink.
    this.lid.visible = t > 1.6;
    this.lid.position.set(0.06 * (1 - span(t, 2.3, 2.55)), Math.max(LID_SEAT, y + g.position.y - LID_HEIGHT), 0.02 * (1 - span(t, 2.3, 2.55)));
    this.lid.rotation.y = t > 2.3 ? -easeOut(span(t, 2.3, 2.6)) * Math.PI : 0;

    this.cue("whoosh1", 0.05, "whoosh", 0.6);
    this.cue("drop", 1.05, "hup", 0.7);
    this.cue("bump", 1.4, "putdown", 0.9);
    this.cue("whoosh2", 1.75, "whoosh", 0.5);
    this.cue("clink", 2.55, "jarClink", 1);
    this.cue("tap1", 2.75, "pap", 1);
    this.cue("tap2", 2.98, "pap", 1);
    if (this.t >= 2.55 && !this.cues.has("shake")) { this.cues.add("shake"); this.shake = 1; }
    if (this.t >= CAUGHT_TIME) this.stop();
  }

  private updateRescue(c: Character, dt: number): void {
    const t = this.t;
    const pushing = this.helpers.length;
    // The lid twists and rises as progress fills, and rocks while anyone shoves.
    const p = this.progress;
    this.lid.visible = true;
    this.lid.position.set(0, LID_SEAT + p * 0.3 + (pushing ? Math.abs(Math.sin(t * 11)) * 0.02 : 0), 0);
    this.lid.rotation.set(0, -p * Math.PI * 3, pushing ? Math.sin(t * 13) * 0.05 * pushing : 0);
    place(c, 0, GLASS_FLOOR, 0, 0);
    c.root.scale.setScalar(1);
    c.root.rotation.z = 0;
    c.update(dt, { moving: p > 0.05, sneaking: false, speed: 1.5 });
    this.helpers.forEach((role, i) => {
      const h = this.cast.get(role)!;
      const side = i === 0 ? -1 : 1;
      const crateTop = (this.crates[i].userData.h as number | undefined) ?? 0.3;
      // Lean in and shove, in turns.
      const shove = Math.max(0, Math.sin(t * 9 + i * Math.PI));
      place(h, this.crates[i].position.x - side * shove * 0.05, crateTop, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2);
      h.root.scale.setScalar(1);
      h.update(dt, { moving: true, sneaking: true, speed: 1.8 });
    });
  }

  private updateFreed(c: Character, dt: number): void {
    const t = this.t;
    // The lid flies off, spinning.
    this.lidFly.y -= 9 * dt;
    this.lid.position.addScaledVector(this.lidFly, dt);
    this.lid.rotation.x += dt * 9;
    this.lid.rotation.z += dt * 5;
    this.cue("hup", 0.12, "hup", 0.8);
    // You hop out over the rim and land in front of the jar.
    const k = span(t, 0.15, 0.8);
    const arc = Math.sin(k * Math.PI) * (JAR_HEIGHT + 0.35);
    place(c, 0, GLASS_FLOOR * (1 - k) + arc, k * 0.62, 0);
    c.update(dt, { moving: k > 0 && k < 1, sneaking: false, speed: 2 });
    this.helpers.forEach((role, i) => {
      const h = this.cast.get(role)!;
      const crateTop = (this.crates[i].userData.h as number | undefined) ?? 0.3;
      place(h, this.crates[i].position.x, crateTop + Math.abs(Math.sin(t * 10 + i)) * 0.14, 0, 0);
      h.update(dt, { moving: false, sneaking: false, speed: 0 });
    });
    if (t >= FREED_TIME) this.stop();
  }

  /** The Renderer's manual-camera callback while the stage is showing. */
  readonly apply = (camera: THREE.PerspectiveCamera, dt: number): void => {
    if (camera.fov !== 42) { camera.fov = 42; camera.updateProjectionMatrix(); }
    const t = this.t;
    if (this.mode === "caught") {
      const k = easeInOut(span(t, 0, CAUGHT_TIME));
      this.camPos.set(0.35 - k * 0.2, 1.9 - k * 0.3, 3.1 - k * 0.55);
      this.camLook.set(0, 0.9 - k * 0.2, 0);
    } else {
      this.camPos.set(Math.sin(t * 0.3) * 0.25, 1.55, 3.2);
      this.camLook.set(0, 0.75, 0);
    }
    const s = this.shake * 0.04;
    camera.position.copy(this.camPos).add(STAGE_AT).add(new THREE.Vector3((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, 0));
    camera.lookAt(this.camLook.clone().add(STAGE_AT));
    void dt;
  };

  dispose(): void {
    for (const c of this.cast.values()) c.dispose();
    this.root.removeFromParent();
  }
}

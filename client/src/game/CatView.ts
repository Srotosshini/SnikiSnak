// Sir Crumbs on screen, plus his vision cone and the ? and ! marks

import * as THREE from "three";
import { type Grid, type OpenSet, ALL_CLOSED, blocksVision, raycast } from "@snikisnak/shared";
import { PALETTE } from "../render/palette";
import { blobShadowTexture } from "../render/textures";
import { Interp, INTERP_DELAY_MS, angleDiff } from "../net/Interp";
import type { CatView as CatSnapshot } from "../net/Net";
import { type WalkingCat, buildWalkingCat } from "./models/walkingCat";

// pale yellow while calm, orange while suspicious, red while chasing
// calm is a cool moonlight white so it stands out on the warm wooden floors
const CONE_CALM = 0xe6eeff;
const CONE_SUSPICIOUS = PALETTE.crumbs;
const CONE_CHASE = PALETTE.jam;
const CONE_RAYS = 48;
// the outline path: centre → arc → centre, as a ribbon (2 vertices per point)
const EDGE_POINTS = CONE_RAYS + 3;
const EDGE_VERTS = EDGE_POINTS * 2;
const EDGE_WIDTH = 0.07;

// where his head is when he's up, and when he's asleep on his paws
const HEAD_UP = new THREE.Vector3(0, 1.06, 0.74);
const HEAD_REST = new THREE.Vector3(0, 0.79, 0.82);
// steps per tile walked
const STRIDE = 5.5;
// how far his eyelids are open, and how much they droop when he is calm
const SOFT_SLANT = -0.14;
const LID = { sleepy: -0.5, awake: -0.75, wide: -1.5 };

// the cat plus his soft shadow, standing with his usual sleepy eyes
export function buildCat(): WalkingCat {
  const cat = buildWalkingCat();
  cat.head.position.copy(HEAD_UP);
  cat.eyes.forEach((e, i) => {
    e.shut.visible = false;
    e.lid.rotation.x = LID.sleepy;
    e.lidHolder.rotation.z = (i ? 1 : -1) * SOFT_SLANT;
  });
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 2.6),
    new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.009;
  cat.root.add(shadow);
  return cat;
}

// a sprite with one big hand-lettered character
function markSprite(text: string, color: number): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.font = "bold 104px 'Caveat Brush', 'Comic Sans MS', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 14;
  g.strokeStyle = `#${new THREE.Color(PALETTE.ink).getHexString()}`;
  g.strokeText(text, 64, 70);
  g.fillStyle = `#${new THREE.Color(color).getHexString()}`;
  g.fillText(text, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(0.9, 0.9, 1);
  s.renderOrder = 10;
  s.visible = false;
  return s;
}

export class CatView {
  readonly root = new THREE.Group();
  private readonly model = buildCat();
  private eyeGlow: THREE.MeshBasicMaterial | null = null;
  private readonly eyeBase = this.model.eyes.map((e) => [e.ball.material, e.shut.material] as THREE.Material[]);
  // 1 = lying down asleep, 0 = on his feet, and how fast he's going
  private rest = 1;
  private speed = 0;
  private steps = 0;
  private lid = LID.sleepy;
  private slant = 0;
  private glowing = false;
  private readonly interp = new Interp();
  private readonly cone: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly edge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly question = markSprite("?", PALETTE.cheese);
  private readonly alarm = markSprite("!", PALETTE.jam);
  private latest: CatSnapshot | null = null;
  private t = 0;
  private markPop = 0;
  private lastMark = "";
  private yaw = 0;

  // open doors, so the cone sees through them (set by GameScene)
  open: OpenSet = ALL_CLOSED;

  constructor(private readonly grid: Grid, private readonly fov: number) {
    this.root.name = "sir-crumbs";
    this.root.add(this.model.root);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((CONE_RAYS + 2) * 3), 3));
    const idx: number[] = [];
    for (let i = 1; i <= CONE_RAYS; i++) idx.push(0, i + 1, i);
    geo.setIndex(idx);
    this.cone = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: CONE_CALM, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.cone.frustumCulled = false;
    this.cone.renderOrder = 1;
    this.root.add(this.cone);

    // a bright outline around the cone: the arc plus both sides, as thin ribbons
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(EDGE_VERTS * 3), 3));
    const eidx: number[] = [];
    for (let i = 0; i < EDGE_VERTS / 2 - 1; i++) {
      const a = i * 2;
      eidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    edgeGeo.setIndex(eidx);
    this.edge = new THREE.Mesh(edgeGeo, new THREE.MeshBasicMaterial({ color: CONE_CALM, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    this.edge.frustumCulled = false;
    this.edge.renderOrder = 2;
    this.root.add(this.edge);

    this.question.position.y = 2.35;
    this.alarm.position.y = 2.35;
    this.model.root.add(this.question, this.alarm);
  }

  // record a server snapshot
  push(c: CatSnapshot, now: number): void {
    if (!this.latest) {
      this.interp.reset({ t: now, x: c.x, z: c.z, facing: c.facing, moving: false, sneaking: false });
      this.yaw = c.facing;
    } else {
      this.interp.push({ t: now, x: c.x, z: c.z, facing: c.facing, moving: false, sneaking: false });
    }
    this.latest = { ...c };
  }

  get position(): THREE.Vector3 { return this.model.root.position; }
  // what thought bubbles hang over
  get anchor(): THREE.Object3D { return this.model.root; }

  // lights out: his eyes glow yellow so players can still find him
  setLightsOut(on: boolean): void {
    if (on === this.glowing) return;
    this.glowing = on;
    this.eyeGlow ??= new THREE.MeshBasicMaterial({ color: PALETTE.cheese });
    this.model.eyes.forEach((e, i) => {
      e.ball.material = on ? this.eyeGlow! : this.eyeBase[i][0];
      e.shut.material = on ? this.eyeGlow! : this.eyeBase[i][1];
    });
  }

  // draw the cat. `suspicious` = some player's detection meter is over 0.35
  update(dt: number, suspicious: boolean): void {
    const c = this.latest;
    if (!c) return;
    this.t += dt;
    const pose = this.interp.sample(performance.now() - INTERP_DELAY_MS);
    if (pose) {
      const at = this.model.root.position;
      const went = Math.hypot(pose.x - at.x, pose.z - at.z);
      // (a big jump is him being put back at the start, not a step)
      if (dt > 0 && went < 1) { this.speed += (went / dt - this.speed) * Math.min(1, dt * 10); this.steps += went * STRIDE; }
      at.set(pose.x, 0, pose.z);
      this.yaw += angleDiff(this.yaw, pose.facing) * Math.min(1, dt * 12);
      this.model.root.rotation.y = this.yaw;
    }
    this.animate(c, suspicious, dt);
    this.updateCone(c, suspicious);
    this.updateMarks(c, suspicious, dt);
  }

  private animate(c: CatSnapshot, suspicious: boolean, dt: number): void {
    const { body, head, tail, legs, ears, eyes } = this.model;
    const s = c.state;
    const hunting = s === "CHASE" || s === "POUNCE";
    const curious = suspicious || s === "INVESTIGATE" || s === "SEARCH" || s === "HUNT" || s === "STIR";
    const ease = (from: number, to: number, rate: number): number => from + (to - from) * Math.min(1, dt * rate);
    const breathe = Math.sin(this.t * Math.PI);
    const go = Math.min(1, this.speed / 1.2);

    // asleep he's a loaf with his chin on his paws, and he gets up slowly
    this.rest = ease(this.rest, s === "SLEEP" ? 1 : s === "STIR" ? 0.45 : 0, s === "SLEEP" ? 3 : 6);
    const rest = this.rest;
    const tilt = s === "CATCH" ? -0.25 : s === "POUNCE" ? 0.1 : 0;
    body.rotation.x = ease(body.rotation.x, tilt, 12);
    body.rotation.y = s === "POUNCE" ? Math.sin(this.t * 40) * 0.1 : 0;
    body.rotation.z = Math.sin(this.steps) * 0.035 * go; // waddle
    const squash = (s === "POUNCE" ? 0.84 : 1) + breathe * (0.012 + 0.015 * rest);
    body.scale.set(2 - squash, squash, ease(body.scale.z, s === "CHASE" ? 1.08 : 1, 8));
    body.position.y = -0.17 * rest + Math.abs(Math.sin(this.steps)) * (s === "CHASE" ? 0.09 : 0.035) * go;

    // diagonal pairs swing together. lying down, they all tuck forward
    const swing = Math.sin(this.steps) * (s === "CHASE" ? 0.85 : 0.5) * go;
    legs.forEach((leg, i) => {
      const front = i < 2;
      leg.rotation.x = (i === 0 || i === 3 ? swing : -swing) * (1 - rest) - (front ? 1.45 : 1.3) * rest;
    });

    head.position.lerpVectors(HEAD_UP, HEAD_REST, rest);
    head.position.y += Math.sin(this.steps * 2) * 0.015 * go;
    head.rotation.set(0.1 * rest + (s === "POUNCE" ? -0.1 : 0), c.headYaw * (1 - rest), curious && !hunting ? Math.sin(this.t * 1.6) * 0.1 : 0.12 * rest);
    // ears: flat back in a chase, a little twitch now and then
    const twitch = Math.max(0, Math.sin(this.t * 0.9) - 0.97) * 8;
    ears.forEach((ear, i) => {
      const side = i ? 1 : -1;
      ear.rotation.x = ease(ear.rotation.x, hunting ? -0.5 : -0.08, 10);
      ear.rotation.y = side * 0.25 + (i ? Math.sin(this.t * 45) * twitch : 0);
    });

    // tail up and swaying. asleep it lies down round his side
    tail.rotation.set(0, Math.sin(this.t * (hunting ? 9 : 2.2)) * 0.35 * (1 - rest), Math.sin(this.t * 2.2) * 0.12 * (1 - rest) + (Math.PI / 2 + breathe * 0.03) * rest);
    tail.position.y = 0.8 - 0.46 * rest;

    // shut when he's asleep or pleased with himself, half shut when he's calm
    const shut = s === "SLEEP" || s === "CATCH";
    this.lid = ease(this.lid, hunting ? -0.5 : curious ? LID.wide : this.glowing ? LID.awake : LID.sleepy, 10);
    this.slant = ease(this.slant, hunting ? 0.45 : curious ? 0 : SOFT_SLANT, 10);
    const blink = !curious && !hunting && this.t % 4.3 < 0.13 ? 0.06 : 1;
    eyes.forEach((e, i) => {
      e.shut.visible = shut;
      e.open.visible = !shut;
      e.open.scale.y = blink;
      e.lid.rotation.x = this.lid;
      e.lidHolder.rotation.z = (i ? 1 : -1) * this.slant;
    });
  }

  // the vision cone, cut off by walls and furniture using the same raycast as the server
  private updateCone(c: CatSnapshot, suspicious: boolean): void {
    const range = c.vision;
    this.cone.visible = range > 0;
    this.edge.visible = range > 0;
    if (!this.cone.visible) return;
    const chasing = c.state === "CHASE" || c.state === "POUNCE";
    const color = chasing ? CONE_CHASE : suspicious ? CONE_SUSPICIOUS : CONE_CALM;
    this.cone.material.color.setHex(color);
    this.edge.material.color.setHex(color);
    this.cone.material.opacity = chasing ? 0.34 : 0.22;

    const origin = this.model.root.position;
    const look = this.yaw + c.headYaw;
    const half = (this.fov * Math.PI) / 360;
    const pos = this.cone.geometry.attributes.position as THREE.BufferAttribute;
    pos.setXYZ(0, origin.x, 0.025, origin.z);
    const blocks = (x: number, y: number): boolean => blocksVision(this.grid, x, y, this.open);
    for (let i = 0; i <= CONE_RAYS; i++) {
      const a = look - half + (i / CONE_RAYS) * half * 2;
      const ex = origin.x + Math.sin(a) * range, ez = origin.z + Math.cos(a) * range;
      const hit = raycast(origin.x, origin.z, ex, ez, blocks);
      const d = hit.hit ? hit.dist : range;
      pos.setXYZ(i + 1, origin.x + Math.sin(a) * d, 0.025, origin.z + Math.cos(a) * d);
    }
    pos.needsUpdate = true;
    this.cone.geometry.computeBoundingSphere();
    this.updateEdge(pos);
  }

  // rebuild the outline ribbon along the cone's edge
  private updateEdge(fan: THREE.BufferAttribute): void {
    const pts: THREE.Vector2[] = [];
    pts.push(new THREE.Vector2(fan.getX(0), fan.getZ(0)));
    for (let i = 1; i <= CONE_RAYS + 1; i++) pts.push(new THREE.Vector2(fan.getX(i), fan.getZ(i)));
    pts.push(pts[0].clone());
    const pos = this.edge.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < EDGE_POINTS; i++) {
      const p = pts[Math.min(i, pts.length - 1)];
      const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
      const dir = next.clone().sub(prev);
      if (dir.lengthSq() < 1e-8) dir.set(1, 0);
      dir.normalize();
      const nx = -dir.y * EDGE_WIDTH / 2, nz = dir.x * EDGE_WIDTH / 2;
      pos.setXYZ(i * 2, p.x + nx, 0.03, p.y + nz);
      pos.setXYZ(i * 2 + 1, p.x - nx, 0.03, p.y - nz);
    }
    pos.needsUpdate = true;
  }

  private updateMarks(c: CatSnapshot, suspicious: boolean, dt: number): void {
    const chasing = c.state === "CHASE" || c.state === "POUNCE";
    const curious = !chasing && (suspicious || c.state === "INVESTIGATE" || c.state === "STIR" || c.state === "SEARCH");
    const mark = chasing ? "!" : curious ? "?" : "";
    if (mark !== this.lastMark) { this.markPop = 0; this.lastMark = mark; }
    this.markPop = Math.min(1, this.markPop + dt * 6);
    // quick scale bounce when a mark appears
    const k = this.markPop;
    const bounce = 0.9 * (k < 0.6 ? k / 0.6 * 1.25 : 1.25 - (k - 0.6) / 0.4 * 0.25);
    this.alarm.visible = mark === "!";
    this.question.visible = mark === "?";
    for (const s of [this.alarm, this.question]) s.scale.set(bounce, bounce, 1);
  }

  dispose(): void {
    this.root.removeFromParent();
  }
}

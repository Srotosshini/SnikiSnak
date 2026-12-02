// The start screen's three little scripted moments (Start Screen Brief, Section 4):
//
//   shh()       The mouse moved too fast. Sir Crumbs' eye pops open, everyone
//               freezes mid-pose, Kiwi goes grey, the Queen leans in: "Shhh!".
//               The eye slowly closes, everyone relaxes with a little exhale.
//   exit(id)    Host or Join was clicked. All three smugglers stand up and tiptoe
//               off the cat in a line toward the front, the Queen flaps up and
//               away, and Sir Crumbs gives one smug ear twitch.
//   kiwiHop()   Settings was clicked. Kiwi hops off the tail onto the floor (and
//               back again when the card closes).
//
// These run after the idle motions and the hover reactions each frame, so they
// win wherever they move the same things.

import * as THREE from "three";
import { line } from "../content/script";
import { COLORS, EXIT, KIWI_HOP, LAYOUT, SHH } from "./startScreenConfig";
import type { ButtonId, StartScene } from "./StartScene";
import { glintSprite, paperSprite } from "./sprites";
import { reducedMotion } from "./motion";

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const easeOutBack = (x: number): number => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; };
const easeOut = (x: number): number => 1 - (1 - x) ** 3;
const easeInOut = (x: number): number => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const IDS: ButtonId[] = ["host", "join", "settings"];

interface Tinted { mat: THREE.MeshToonMaterial; color: THREE.Color; grey: THREE.Color }
type KiwiState = "home" | "out" | "away" | "back";

export class Moments {
  private shhT = -1;
  /** The full "Shhh!" (freeze, lean, grey, exhale), or just the eye with reduced motion. */
  private shhFull = true;
  /** Which of the "Shhh!" sounds have played. */
  private shhSounds = 0;
  private cooldown = 0;
  private grey = 0;
  private bubbleOpacity = 0;
  private readonly glint: THREE.Sprite;
  private readonly bubble: THREE.Sprite;
  private readonly bubbleSize: THREE.Vector2;
  private readonly kiwiTints: Tinted[] = [];
  private readonly catEyeR: THREE.Object3D | undefined;
  /** Resting sizes, so the exhale squash is always set from these (never multiplied frame after frame). */
  private readonly catScaleX: number;
  private readonly crowScale: THREE.Vector3;

  private exitT = -1;
  private exitOrder: ButtonId[] = [];
  private exitDone: (() => void) | null = null;
  private twitched = false;
  private readonly exitFrom = new Map<ButtonId, { pos: THREE.Vector3; rotY: number; scale: number }>();
  private crowFrom = { pos: new THREE.Vector3(), wings: [0, 0] };

  private kiwi: KiwiState = "home";
  private kiwiT = 0;
  private readonly kiwiFrom = new THREE.Vector3();
  private kiwiDone: (() => void) | null = null;

  constructor(private readonly s: StartScene) {
    this.glint = glintSprite(SHH.glint.size);
    s.root.add(this.glint);
    this.bubble = paperSprite(line("start_shh").text, SHH.bubble.height, { tail: true, size: 64 });
    this.bubble.visible = false;
    this.bubbleSize = new THREE.Vector2(this.bubble.scale.x, this.bubble.scale.y);
    s.root.add(this.bubble);
    // Kiwi gets her own copies of her greens, so she can go grey without touching anyone else.
    const greens: number[] = [COLORS.kiwi.green, COLORS.kiwi.belly];
    s.riders.settings.model.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const mat = mesh.material as THREE.MeshToonMaterial | undefined;
      if (!mesh.isMesh || !mat?.isMeshToonMaterial || !greens.includes(mat.color.getHex())) return;
      const mine = mat.clone();
      mesh.material = mine;
      const c = mine.color;
      const lum = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
      this.kiwiTints.push({ mat: mine, color: c.clone(), grey: new THREE.Color(lum, lum, lum * 1.05) });
    });
    // His closed right eye hides while the open one shows.
    this.catEyeR = s.cat.head.getObjectByName("eyeR");
    this.catScaleX = s.cat.body.scale.x;
    this.crowScale = s.crow.root.scale.clone();
  }

  /** Something is playing (the buttons and the "Shhh!" wait for it). */
  get busy(): boolean {
    return this.shhT >= 0 || this.exitT >= 0 || this.kiwi !== "home";
  }

  /** The "Shhh!" moment. Ignored while something else plays or during the cooldown. */
  shh(): void {
    if (this.busy || this.cooldown > 0) return;
    this.shhT = 0;
    this.shhFull = !reducedMotion();
    this.shhSounds = 0;
    this.s.interactions.frozen = true;
    this.s.sounds.bell();
    this.s.sounds.duck(true);
  }

  /** The tiptoe exit; resolves when the smugglers are off screen (then the screen fades). */
  exit(id: ButtonId): Promise<void> {
    return new Promise((resolve) => {
      const s = this.s;
      this.exitOrder = [id, ...IDS.filter((x) => x !== id)];
      for (const r of Object.values(s.riders)) {
        this.exitFrom.set(r.id, { pos: r.anchor.position.clone(), rotY: r.anchor.rotation.y, scale: r.model.root.scale.x });
      }
      this.crowFrom = { pos: s.crow.root.position.clone(), wings: [s.crow.wings[0].rotation.z, s.crow.wings[1].rotation.z] };
      this.exitT = 0;
      this.twitched = false;
      s.sounds.exit();
      this.exitDone = resolve;
    });
  }

  /** Kiwi hops off the tail (out = true) or back onto it; resolves when she lands. */
  kiwiHop(out: boolean): Promise<void> {
    return new Promise((resolve) => {
      this.kiwiFrom.copy(this.s.riders.settings.anchor.position);
      this.kiwi = out ? "out" : "back";
      this.kiwiT = 0;
      this.kiwiDone = resolve;
    });
  }

  update(dt: number): void {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.updateShh(dt);
    this.updateExit(dt);
    this.updateKiwi(dt);
  }

  // ---------------------------------------------------------------------------

  private updateShh(dt: number): void {
    if (this.shhT < 0) return;
    this.shhT += dt;
    const t = this.shhT, S = SHH, s = this.s, c = s.cat, crow = s.crow, full = this.shhFull;
    const tOpen = S.eyeOpen, tClose = tOpen + S.stare, tShut = tClose + S.eyeClose, tEnd = tShut + S.relax;

    // The sounds: the bell (already rung), her whisper as the bubble appears, his mumble as
    // the eye closes, and the music back up as everyone relaxes.
    const cue = (n: number, at: number, play: () => void): void => {
      if (this.shhSounds < n && t >= at) { this.shhSounds = n; play(); }
    };
    cue(1, tOpen, () => s.sounds.shh(line("start_shh").text));
    cue(2, tClose, () => s.sounds.mumble());
    cue(3, tShut, () => s.sounds.duck(false));

    // His eye pops open, stares, then slowly closes.
    let eye = 0;
    if (t < tOpen) eye = easeOutBack(t / tOpen);
    else if (t < tClose) eye = 1;
    else if (t < tShut) eye = 1 - easeInOut((t - tClose) / S.eyeClose);
    c.openEye.scale.setScalar(Math.max(0.0001, eye));
    if (this.catEyeR) this.catEyeR.visible = eye < 0.3;

    // A soft glint as it opens.
    const gk = full ? t / S.glint.duration : 1;
    this.glint.visible = gk < 1;
    if (gk < 1) {
      c.openEye.getWorldPosition(this.glint.position);
      this.glint.position.z += S.glint.toward;
      this.glint.material.opacity = Math.sin(gk * Math.PI);
      this.glint.scale.setScalar(S.glint.size * (0.6 + 0.6 * gk));
    }

    // Everyone freezes until the eye has shut; the hovers and clicks wait until they've relaxed.
    // (With reduced motion only the hovers and clicks pause; nothing else changes.)
    s.idle.frozen = full && t < tShut;
    s.interactions.frozen = t < tEnd;

    // Kiwi goes grey (quickly), then green again as everyone relaxes.
    this.grey = full && t < tShut ? Math.min(1, this.grey + dt / S.grey.fade) : Math.max(0, this.grey - dt / S.relax);
    this.tintKiwi();

    // The Queen leans in, then back as the eye closes.
    const lean = t < tClose ? easeOut(clamp01(t / S.leanTime)) : 1 - easeInOut(clamp01((t - tClose) / S.eyeClose));
    crow.root.rotation.x = full ? lean * S.crowLean : 0;

    // Her "Shhh!" bubble pops up while the eye is open.
    const showing = t > tOpen && t < tClose;
    this.bubbleOpacity = showing ? 1 : Math.max(0, this.bubbleOpacity - dt * 8);
    this.bubble.visible = this.bubbleOpacity > 0.01;
    if (this.bubble.visible) {
      const pop = showing && full ? easeOutBack(clamp01((t - tOpen) / S.bubble.pop)) : 1;
      this.bubble.scale.set(this.bubbleSize.x * pop, this.bubbleSize.y * pop, 1);
      this.bubble.material.opacity = this.bubbleOpacity;
      crow.head.getWorldPosition(this.bubble.position);
      const o = S.bubble.offset;
      this.bubble.position.add(new THREE.Vector3(o[0], o[1], o[2]));
    }

    // Everyone relaxes with a little exhale squash.
    // (Width and the Queen's size are set from their resting sizes: the hover code that
    // normally resets his width is still frozen here, so multiplying would pile up.
    // His height is safe to scale: the breathing has just set it fresh this frame.)
    const relaxing = full && t >= tShut && t < tEnd;
    const sq = relaxing ? Math.sin(((t - tShut) / S.relax) * Math.PI) * S.exhale : 0;
    if (relaxing) c.body.scale.y *= 1 - sq;
    c.body.scale.x = this.catScaleX * (1 + sq * 0.5);
    const rs = LAYOUT.riderScale;
    for (const r of Object.values(s.riders)) r.anchor.scale.set(rs * (1 + sq * 0.4), rs * (1 - sq), rs * (1 + sq * 0.4));
    if (relaxing) crow.root.scale.set(this.crowScale.x * (1 + sq * 0.4), this.crowScale.y * (1 - sq), this.crowScale.z * (1 + sq * 0.4));

    if (t >= tEnd) {
      this.shhT = -1;
      this.cooldown = S.cooldown;
      s.idle.frozen = false;
      s.interactions.frozen = false;
      crow.root.rotation.x = 0;
      this.glint.visible = false;
      this.bubble.visible = false;
      this.grey = 0;
      this.tintKiwi();
    }
  }

  private tintKiwi(): void {
    const k = this.grey * SHH.grey.amount;
    for (const t of this.kiwiTints) t.mat.color.copy(t.color).lerp(t.grey, k);
  }

  // ---------------------------------------------------------------------------

  private updateExit(dt: number): void {
    if (this.exitT < 0) return;
    this.exitT += dt;
    const t = this.exitT, E = EXIT, s = this.s;

    // All three stand up, then tiptoe off in a line: high knees, a rocking waddle, a hop down.
    this.exitOrder.forEach((id, n) => {
      const r = s.riders[id], from = this.exitFrom.get(id)!;
      const to = new THREE.Vector3(...E.to[id]);
      const up = easeOut(clamp01(t / E.standUp));
      r.model.root.scale.setScalar(from.scale + (1.15 - from.scale) * up);
      const k = clamp01((t - E.standUp - n * E.stagger) / E.walk);
      const walking = k > 0 && k < 1;
      const pos = from.pos.clone().lerp(to, easeInOut(k));
      pos.y += Math.sin(k * Math.PI) * 0.35 + (walking ? Math.abs(Math.sin(k * E.steps * Math.PI)) * E.stepHeight : 0);
      r.anchor.position.copy(pos);
      const face = Math.atan2(to.x - from.pos.x, to.z - from.pos.z);
      r.anchor.rotation.y = from.rotY + (face - from.rotY) * clamp01(k * 4);
      r.anchor.rotation.z = walking ? Math.sin(k * E.steps * Math.PI) * E.rock : 0;
    });

    // The Queen flaps up and away.
    const C = E.crow, crow = s.crow;
    const ck = clamp01((t - C.delay) / C.duration);
    crow.root.position.set(this.crowFrom.pos.x + C.drift * ck, this.crowFrom.pos.y + C.height * ck * ck, this.crowFrom.pos.z);
    const flap = ck > 0 ? Math.sin(t * Math.PI * 2 * C.flapHz) * C.flapAngle : 0;
    crow.wings[0].rotation.z = this.crowFrom.wings[0] - flap;
    crow.wings[1].rotation.z = this.crowFrom.wings[1] + flap;

    // Sir Crumbs stays asleep, with one smug ear twitch.
    if (!this.twitched && t >= E.earTwitchAt) { this.twitched = true; s.idle.force("ear"); }

    if (this.exitDone && t >= E.standUp + E.walk + 2 * E.stagger) {
      this.exitDone();
      this.exitDone = null;
    }
  }

  // ---------------------------------------------------------------------------

  private updateKiwi(dt: number): void {
    if (this.kiwi === "home") return;
    const a = this.s.riders.settings.anchor, K = KIWI_HOP;
    const floor = new THREE.Vector3(...K.to);
    if (this.kiwi === "away") { a.position.copy(floor); return; }
    this.kiwiT += dt;
    const k = clamp01(this.kiwiT / K.duration);
    // Back home = wherever the idle motion just put her on the tail this frame.
    const from = this.kiwi === "out" ? this.kiwiFrom : floor;
    const to = this.kiwi === "out" ? floor : a.position.clone();
    a.position.copy(from).lerp(to, easeInOut(k));
    a.position.y += Math.sin(k * Math.PI) * K.height;
    if (k >= 1) {
      this.kiwi = this.kiwi === "out" ? "away" : "home";
      this.kiwiDone?.();
      this.kiwiDone = null;
    }
  }
}

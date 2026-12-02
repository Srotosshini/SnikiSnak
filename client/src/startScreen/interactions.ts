// What the mouse can do on the sleeping-cat start screen (Start Screen Brief,
// Section 4): hover a smuggler and they stand up and wave their sign; click
// Sir Crumbs and he purrs and wiggles, everyone on him wobbles and hearts float
// up. Spots the mouse moving too fast (for the "Shhh!" moment), and tracks it
// for the camera's gentle parallax lean.
// Each smuggler gets a generous invisible hit box (bigger than the model and
// sign), so they're easy to hit. The cat is hit on his real shape.

import * as THREE from "three";
import { line } from "../content/script";
import { CAMERA, CLICK, HOVER, LAYOUT, SHH } from "./startScreenConfig";
import type { ButtonId, StartScene } from "./StartScene";
import { Floaters, heartTexture, hintSprite } from "./sprites";
import { reducedMotion } from "./motion";

type Target = ButtonId | "cat" | null;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
/** Overshoots a little past 1, then settles: the "pop". */
const easeOutBack = (x: number): number => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; };
const easeOutCubic = (x: number): number => 1 - (1 - x) ** 3;
const deg = THREE.MathUtils.degToRad;

interface HoverState {
  on: boolean;
  /** Time since the mouse arrived / left. */
  tIn: number;
  tOut: number;
  /** How "stood up" they were when the hover changed, and how stood up they are now (can overshoot 1). */
  from: number;
  amt: number;
  /** Clock for the sign wave and Mochi's bounce. */
  wave: number;
  hint: THREE.Sprite;
  hintOpacity: number;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  hit: THREE.Mesh;
  signRestZ: number;
  bodyRest: THREE.Vector3;
  mouth?: THREE.Object3D;
  mouthRest: THREE.Vector3;
  blush: Array<{ mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; scale: THREE.Vector3; opacity: number }>;
}

interface Wobbler { obj: THREE.Object3D; angle: number; vel: number; dir: number }

export class Interactions {
  readonly hearts = new Floaters(heartTexture(), CLICK.hearts);
  /** Off while the cat's eye is open (the "Shhh!" moment) or during the exit. */
  enabled = true;
  /** Everyone holds still mid-pose (the "Shhh!" moment): no hovers, no clicks, nothing moves. */
  frozen = false;
  /** The smuggler whose invisible button has keyboard focus (Tab): they react as if hovered. */
  keyboardHover: ButtonId | null = null;
  /** The last smuggler hovered, so each new one gets one boop. */
  private lastRider: ButtonId | null = null;
  /** Called when a smuggler is clicked. */
  onPick: ((id: ButtonId) => void) | null = null;
  /** Called when the mouse moves too fast for long enough. */
  onFast: (() => void) | null = null;
  /** Recent mouse positions (seconds, CSS pixels), for measuring speed. */
  private samples: Array<{ t: number; x: number; y: number }> = [];
  private fastSince: number | null = null;
  /** The smoothed mouse position, -1..1 across the canvas, for the camera lean. */
  readonly lean = new THREE.Vector2();
  private hovered: Target = null;
  private canvas: HTMLCanvasElement | null = null;
  private readonly ray = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private pointerIn = false;
  private readonly states: Record<ButtonId, HoverState>;
  private readonly wobblers: Wobbler[];
  private readonly catRest: { bodyX: number; headX: number; scaleX: number };
  private squashT = -1;
  private cooldown = 0;
  private heartQueue: number[] = [];
  private readonly blockers: THREE.Object3D[];

  constructor(private readonly s: StartScene) {
    s.root.add(this.hearts.root);
    const make = (id: ButtonId): HoverState => {
      const r = s.riders[id];
      // The hit box: measured with the anchor at rest (no position, turn or scale), then padded.
      const a = r.anchor;
      const saved = { p: a.position.clone(), q: a.quaternion.clone(), sc: a.scale.clone() };
      a.position.set(0, 0, 0); a.quaternion.identity(); a.scale.set(1, 1, 1);
      a.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(r.model.root).expandByScalar(HOVER.hitPad);
      a.position.copy(saved.p); a.quaternion.copy(saved.q); a.scale.copy(saved.sc);
      a.updateMatrixWorld(true);
      const size = box.getSize(new THREE.Vector3());
      const hit = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
      box.getCenter(hit.position);
      a.add(hit);
      // The warm ring under their feet.
      const R = HOVER.ring;
      const ring = new THREE.Mesh(new THREE.RingGeometry(R.inner, R.outer, 28), new THREE.MeshBasicMaterial({
        color: R.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      ring.visible = false;
      a.add(ring);
      // The tiny hint under the sign.
      const hint = hintSprite(line(`start_hint_${id}`).text, HOVER.hint.height);
      hint.visible = false;
      s.root.add(hint);
      // The label brightens by glowing its own picture a little.
      const lm = r.sign.label.material;
      lm.emissiveMap = lm.map;
      lm.emissive.setScalar(0);
      lm.needsUpdate = true;
      const mouth = r.model.head.getObjectByName("mouth");
      const blush: HoverState["blush"] = [];
      r.model.root.traverse((o) => {
        if (o.name !== "blush") return;
        const mesh = o as HoverState["blush"][number]["mesh"];
        blush.push({ mesh, scale: mesh.scale.clone(), opacity: mesh.material.opacity });
      });
      return {
        on: false, tIn: 0, tOut: 9, from: 0, amt: 0, wave: 0, hint, hintOpacity: 0, ring, hit,
        signRestZ: r.sign.root.rotation.z, bodyRest: r.model.body.scale.clone(),
        mouth, mouthRest: mouth ? mouth.scale.clone() : new THREE.Vector3(1, 1, 1), blush,
      };
    };
    this.states = { host: make("host"), join: make("join"), settings: make("settings") };
    this.wobblers = [
      { obj: s.riders.host.model.root, angle: 0, vel: 0, dir: 1 },
      { obj: s.riders.join.model.root, angle: 0, vel: 0, dir: -1 },
      { obj: s.riders.settings.model.root, angle: 0, vel: 0, dir: 1 },
      { obj: s.crow.root, angle: 0, vel: 0, dir: -1 },
    ];
    this.catRest = { bodyX: s.cat.body.position.x, headX: s.cat.head.position.x, scaleX: s.cat.body.scale.x };
    // The Crow sits on the cat; a click on her isn't a pat.
    this.blockers = [s.cat.root, s.crow.root];
  }

  bind(canvas: HTMLCanvasElement): void {
    this.unbind();
    this.canvas = canvas;
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointerleave", this.onLeave);
  }

  unbind(): void {
    const c = this.canvas;
    if (!c) return;
    c.removeEventListener("pointermove", this.onMove);
    c.removeEventListener("pointerdown", this.onDown);
    c.removeEventListener("pointerleave", this.onLeave);
    c.style.cursor = "";
    this.canvas = null;
  }

  private readonly onMove = (e: PointerEvent): void => {
    const c = this.canvas;
    if (!c) return;
    const r = c.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.pointerIn = true;
    if (e.type === "pointermove") this.measure(e.timeStamp / 1000, e.clientX, e.clientY);
  };

  /** Too fast = over SHH.speed px/s (measured over the last SHH.window seconds) for SHH.hold seconds. */
  private measure(t: number, x: number, y: number): void {
    this.samples.push({ t, x, y });
    while (this.samples.length > 2 && t - this.samples[0].t > SHH.window) this.samples.shift();
    const first = this.samples[0];
    const span = t - first.t;
    if (span < 0.012) return;
    let path = 0;
    for (let i = 1; i < this.samples.length; i++) path += Math.hypot(this.samples[i].x - this.samples[i - 1].x, this.samples[i].y - this.samples[i - 1].y);
    if (path / span < SHH.speed) { this.fastSince = null; return; }
    this.fastSince ??= t;
    if (t - this.fastSince >= SHH.hold) {
      this.fastSince = null;
      this.samples = [];
      if (this.enabled && !this.frozen) this.onFast?.();
    }
  }

  private readonly onLeave = (): void => { this.pointerIn = false; };

  private readonly onDown = (e: PointerEvent): void => {
    this.onMove(e);
    if (!this.enabled || this.frozen || !this.lastCamera) return;
    const target = this.pick(this.lastCamera);
    this.hovered = target;
    if (target === "cat") this.pet();
    else if (target) this.onPick?.(target);
  };

  private lastCamera: THREE.Camera | null = null;

  /** What's under the pointer: a smuggler (by their padded box), the cat, or nothing. */
  private pick(camera: THREE.Camera): Target {
    if (!this.pointerIn) return null;
    this.ray.setFromCamera(this.pointer, camera);
    let best: Target = null, bestD = Infinity;
    for (const id of Object.keys(this.states) as ButtonId[]) {
      const h = this.ray.intersectObject(this.states[id].hit, false)[0];
      if (h && h.distance < bestD) { best = id; bestD = h.distance; }
    }
    if (best) return best;
    // Only solid meshes count (lines and sprites would catch the ray from far around them).
    const first = this.ray.intersectObjects(this.blockers, true).find((h) => (h.object as THREE.Mesh).isMesh);
    if (!first) return null;
    let o: THREE.Object3D | null = first.object;
    while (o && o !== this.s.cat.root) o = o.parent;
    return o ? "cat" : null;
  }

  /** Pat the cat: purr-wiggle, everyone wobbles, hearts. Once a second at most. */
  private pet(): void {
    if (this.cooldown > 0) return;
    this.cooldown = CLICK.cooldown;
    this.squashT = 0;
    this.s.sounds.happyPurr();
    const W = CLICK.wobble;
    for (const w of this.wobblers) w.vel += w.dir * deg(W.degrees) * Math.sqrt(W.spring);
    const H = CLICK.hearts;
    const n = H.count[0] + Math.floor(Math.random() * (H.count[1] - H.count[0] + 1));
    for (let i = 0; i < n; i++) this.heartQueue.push(i * H.stagger);
  }

  /** Runs every frame after the idle motions (it adds on top of them). */
  update(dt: number, camera: THREE.Camera): void {
    this.lastCamera = camera;
    this.cooldown = Math.max(0, this.cooldown - dt);
    // The camera lean follows the mouse, easing; it drifts back to centre when the mouse leaves.
    const goal = this.pointerIn ? this.pointer : new THREE.Vector2();
    this.lean.lerp(goal, 1 - Math.exp(-CAMERA.parallaxEase * dt));
    // The mouse stopped: a fast streak is over.
    const last = this.samples[this.samples.length - 1];
    if (last && performance.now() / 1000 - last.t > 0.05) { this.samples = []; this.fastSince = null; }
    if (this.frozen) {
      if (this.canvas) this.canvas.style.cursor = "";
      return;
    }

    // The mouse wins over the keyboard, except that the cat under the mouse doesn't steal a Tab focus.
    const picked = this.pick(camera);
    this.hovered = !this.enabled ? null : picked && picked !== "cat" ? picked : this.keyboardHover ?? picked;
    const rider = this.hovered && this.hovered !== "cat" ? this.hovered : null;
    if (rider && rider !== this.lastRider) this.s.sounds.boop(rider);
    this.lastRider = rider;
    if (this.canvas) this.canvas.style.cursor = this.hovered ? "pointer" : "";

    for (const id of Object.keys(this.states) as ButtonId[]) this.hover(id, dt);
    this.wobble(dt);
    this.squash(dt);
    this.spawnHearts(dt);
    this.hearts.update(dt);
  }

  private hover(id: ButtonId, dt: number): void {
    const st = this.states[id], r = this.s.riders[id];
    const on = this.hovered === id;
    if (on !== st.on) {
      st.on = on;
      st.from = st.amt;
      if (on) st.tIn = 0; else st.tOut = 0;
    }
    if (on) {
      st.tIn += dt;
      st.wave += dt;
      st.amt = st.from + (1 - st.from) * easeOutBack(clamp01(st.tIn / HOVER.pop.duration));
    } else {
      st.tOut += dt;
      st.amt = st.from * (1 - easeOutCubic(clamp01(st.tOut / HOVER.settle)));
    }
    const a = Math.max(0, st.amt), a1 = Math.min(1, a);
    // Stand up: pop to 1.15x and rise a touch (the idle bob already set the height this frame).
    // With reduced motion there's no pop: the glow, the ring, the wave and the hint still say "this one".
    const pop = reducedMotion() ? 0 : a;
    r.model.root.scale.setScalar(1 + (HOVER.pop.scale - 1) * pop);
    r.model.root.position.y += HOVER.pop.rise * pop;
    // Wave the sign side to side.
    r.sign.root.rotation.z = st.signRestZ + Math.sin(st.wave * Math.PI * 2 * HOVER.wave.hz) * deg(HOVER.wave.degrees) * a1;
    r.sign.label.material.emissive.setScalar(HOVER.labelGlow * a1);
    st.ring.visible = a1 > 0.01;
    st.ring.material.opacity = HOVER.ring.opacity * a1;
    // Character touches.
    if (id === "host") {
      r.model.body.scale.set(st.bodyRest.x * (1 + HOVER.pip.chest * a1), st.bodyRest.y, st.bodyRest.z * (1 + HOVER.pip.chest * a1));
      st.mouth?.scale.copy(st.mouthRest).multiplyScalar(1 + HOVER.pip.grin * a1);
    } else if (id === "join") {
      if (!reducedMotion()) r.model.root.position.y += Math.abs(Math.sin(st.wave * Math.PI * HOVER.mochi.bounceHz)) * HOVER.mochi.bounceHeight * a1;
    } else {
      for (const b of st.blush) {
        b.mesh.scale.copy(b.scale).multiplyScalar(1 + HOVER.kiwi.blushScale * a1);
        b.mesh.material.opacity = b.opacity + (HOVER.kiwi.blushOpacity - b.opacity) * a1;
      }
    }
    // The hint fades in after a moment of hovering, under the smuggler's feet.
    const want = on && st.tIn > HOVER.hint.delay ? 1 : 0;
    const step = dt / HOVER.hint.fade;
    st.hintOpacity = want > st.hintOpacity ? Math.min(1, st.hintOpacity + step) : Math.max(0, st.hintOpacity - step * 2);
    st.hint.visible = st.hintOpacity > 0.01;
    if (st.hint.visible) {
      r.anchor.getWorldPosition(st.hint.position);
      const o = HOVER.hint.offset;
      st.hint.position.add(new THREE.Vector3(o[0], o[1], o[2]));
      st.hint.material.opacity = st.hintOpacity;
    }
  }

  /** Everyone on the cat tilts and settles on a spring after a pat. */
  private wobble(dt: number): void {
    const W = CLICK.wobble;
    for (const w of this.wobblers) {
      w.vel += (-W.spring * w.angle - W.damping * w.vel) * dt;
      w.angle += w.vel * dt;
      w.obj.rotation.z = w.angle;
    }
  }

  /** The purr-wiggle: a quick squash with a little side-to-side shimmy. */
  private squash(dt: number): void {
    const c = this.s.cat, S = CLICK.squash;
    let sx = 1, sy = 1, shimmy = 0;
    if (this.squashT >= 0) {
      this.squashT += dt;
      const k = this.squashT / S.duration;
      if (k >= 1) this.squashT = -1;
      else {
        const env = Math.sin(k * Math.PI);
        sx = 1 + (S.x - 1) * env;
        sy = 1 + (S.y - 1) * env;
        shimmy = Math.sin(k * Math.PI * 2 * S.shimmyWaves) * S.shimmy * (1 - k);
      }
    }
    c.body.scale.x = this.catRest.scaleX * sx;
    c.body.scale.y *= sy;
    c.body.position.x = this.catRest.bodyX + shimmy;
    c.head.position.x = this.catRest.headX + shimmy * 1.3;
  }

  private spawnHearts(dt: number): void {
    if (!this.heartQueue.length) return;
    const H = CLICK.hearts, cat = LAYOUT.cat;
    this.heartQueue = this.heartQueue.map((t) => t - dt).filter((t) => {
      if (t > 0) return true;
      this.hearts.spawn(new THREE.Vector3(
        cat.bodyCentre[0] + (Math.random() - 0.5) * 2 * H.spread,
        LAYOUT.cushionTop + cat.bodyCentre[1] + cat.bodyScale[1] + 0.15,
        cat.bodyCentre[2] + H.forward,
      ));
      return false;
    });
  }
}

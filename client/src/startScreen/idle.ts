// The start screen's idle life (Start Screen Brief, Section 4, "Idle"): Sir
// Crumbs breathes (everyone on him rides along), twitches an ear, flicks his
// tail (Kiwi wobbles), and puffs out "z"s; the LED sign hums; the Queen fixes
// her crown or ruffles her feathers; the smugglers bob and blink; Pip flips his
// bottle cap, Mochi's cheeks puff and Kiwi's eyes look around.
// Everything eases (sines and springs); nothing moves linearly.

import * as THREE from "three";
import { IDLE, LAYOUT } from "./startScreenConfig";
import type { ButtonId, StartScene } from "./StartScene";
import { Floaters, zTexture } from "./sprites";

const rand = ([a, b]: readonly [number, number]): number => a + Math.random() * (b - a);
/** Up and back down over k = 0..1, with a little overshoot. */
const flick = (k: number): number => Math.sin(k * Math.PI * 2) * (1 - k);
const bump = (k: number): number => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);

interface Timer { next: number; start: number; kind?: string }

export class Idle {
  private t = 0;
  /** While frozen (the "Shhh!" moment) the idle motions pause. */
  frozen = false;
  readonly zees = new Floaters(zTexture(), IDLE.zees);
  private readonly rest = new Map<THREE.Object3D, { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3 }>();
  private readonly timers = new Map<string, Timer>();
  private readonly tipRest = new THREE.Vector3();
  private nextZ = 0.5;
  private wobble = 0;
  private wobbleV = 0;
  private readonly kiwiLook = [0, 0];
  private readonly kiwiTarget = [0, 0];
  private readonly phases: Record<ButtonId, number> = { host: 0, join: 0.7, settings: 1.4 };
  /** Height of the top of the cat's back above the cushion (how far the riders rise per breath). */
  private readonly backTop = LAYOUT.cat.bodyCentre[1] + LAYOUT.cat.bodyScale[1];

  constructor(private readonly s: StartScene) {
    s.root.add(this.zees.root);
    const remember = (o: THREE.Object3D): void => {
      this.rest.set(o, { pos: o.position.clone(), rot: o.rotation.clone(), scale: o.scale.clone() });
    };
    const c = s.cat;
    [c.body, c.head, c.ears[0], c.ears[1], c.tailEnd, s.crow.root, s.crow.crown, s.crow.wings[0], s.crow.wings[1]].forEach(remember);
    for (const r of Object.values(s.riders)) {
      remember(r.anchor);
      remember(r.model.root);
      if (r.model.cap) remember(r.model.cap);
    }
    const mochi = s.riders.join.model as { cheeks?: [THREE.Object3D, THREE.Object3D] };
    mochi.cheeks?.forEach(remember);
    s.root.updateMatrixWorld(true);
    c.tailTip.getWorldPosition(this.tipRest);
    const now = 0;
    this.timers.set("ear", { next: now + rand(IDLE.earTwitch.every), start: -9 });
    this.timers.set("tail", { next: now + rand(IDLE.tailFlick.every), start: -9 });
    this.timers.set("crow", { next: now + rand(IDLE.crow.every), start: -9 });
    this.timers.set("flicker", { next: now + rand(IDLE.led.flickerEvery), start: -9 });
    this.timers.set("cap", { next: now + rand(IDLE.pipCap.every), start: -9 });
    this.timers.set("kiwiEyes", { next: now + rand(IDLE.kiwiEyes.every), start: -9 });
    for (const id of ["host", "join", "settings", "crow"]) this.timers.set(`blink-${id}`, { next: now + rand(IDLE.blink.every), start: -9 });
  }

  private restOf(o: THREE.Object3D): { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3 } {
    return this.rest.get(o)!;
  }

  /** Fire a timer when it's due; returns how far (0..1) through its action we are, or -1 when idle. */
  private run(name: string, every: readonly [number, number], duration: number, pick?: () => string): { k: number; kind?: string } {
    const tm = this.timers.get(name)!;
    if (this.t >= tm.next) { tm.start = this.t; tm.next = this.t + duration + rand(every); tm.kind = pick?.(); }
    const k = (this.t - tm.start) / duration;
    return { k: k >= 0 && k <= 1 ? k : -1, kind: tm.kind };
  }

  /** Make a timed action (like "ear") happen right now. */
  force(name: string): void {
    const tm = this.timers.get(name);
    if (tm) tm.next = this.t;
  }

  update(dt: number): void {
    if (this.frozen) return; // even the z's hang in mid-air
    this.zees.update(dt);
    this.t += dt;
    const s = this.s, c = s.cat;

    // Breathing: 1 → 1.04 → 1 over 3.5 s, everyone on him riding up and down.
    const B = IDLE.breath;
    const b = (1 - Math.cos((this.t / B.period) * Math.PI * 2)) / 2;
    c.body.scale.y = 1 + B.amount * b;
    const rise = this.backTop * B.amount * b;
    const headRise = rise * B.headShare;
    c.head.position.y = this.restOf(c.head).pos.y + headRise;
    s.crow.root.position.y = this.restOf(s.crow.root).pos.y + headRise;
    s.riders.host.anchor.position.y = this.restOf(s.riders.host.anchor).pos.y + rise;

    // An ear twitch every 4–8 s.
    const ear = this.run("ear", IDLE.earTwitch.every, IDLE.earTwitch.duration, () => (Math.random() < 0.5 ? "L" : "R"));
    for (const [i, e] of c.ears.entries()) {
      const twitching = ear.k >= 0 && ear.kind === (i === 0 ? "L" : "R");
      e.rotation.x = this.restOf(e).rot.x - (twitching ? flick(ear.k) * IDLE.earTwitch.angle : 0);
    }

    // A tail flick every 6–10 s; Kiwi rides the tip and wobbles.
    const tail = this.run("tail", IDLE.tailFlick.every, IDLE.tailFlick.duration);
    c.tailEnd.rotation.y = this.restOf(c.tailEnd).rot.y + (tail.k >= 0 ? flick(tail.k) * IDLE.tailFlick.angle : 0);
    c.tailEnd.rotation.z = this.restOf(c.tailEnd).rot.z + (tail.k >= 0 ? bump(tail.k) * 0.25 : 0);
    if (tail.k >= 0 && tail.k < dt / IDLE.tailFlick.duration + 0.001) this.wobbleV += 3;
    const tip = new THREE.Vector3();
    c.root.updateMatrixWorld(true);
    c.tailTip.getWorldPosition(tip);
    const kiwi = s.riders.settings.anchor, kr = this.restOf(kiwi).pos;
    kiwi.position.set(kr.x + (tip.x - this.tipRest.x), kr.y + (tip.y - this.tipRest.y) + rise * B.tailShare, kr.z + (tip.z - this.tipRest.z));
    const W = IDLE.kiwiWobble;
    this.wobbleV += (-W.spring * this.wobble - W.damping * this.wobbleV) * dt;
    this.wobble += this.wobbleV * dt;
    kiwi.rotation.z = this.restOf(kiwi).rot.z + this.wobble * W.angle;

    // "z"s from his nose every 2 s.
    this.nextZ -= dt;
    if (this.nextZ <= 0) {
      this.nextZ = IDLE.zees.every;
      const at = new THREE.Vector3();
      c.nose.getWorldPosition(at);
      this.zees.spawn(at.add(new THREE.Vector3(...IDLE.zees.offset)));
    }

    // The LED sign hums with a slow glow, and flickers twice now and then.
    const LED = IDLE.led;
    const fl = this.run("flicker", LED.flickerEvery, LED.flickerDuration);
    const flicker = fl.k >= 0 && (fl.k < 0.2 || (fl.k > 0.45 && fl.k < 0.6)) ? 0.45 : 1;
    const hum = (1 - LED.amount / 2 + (LED.amount / 2) * Math.sin((this.t / LED.period) * Math.PI * 2)) * flicker;
    s.wallSign.tubes.color.setScalar(hum);
    s.wallSign.halo.opacity = LAYOUT.wallSign.haloOpacity * hum;

    // The Queen fixes her crown or ruffles her feathers every 5–9 s.
    const crow = this.run("crow", IDLE.crow.every, IDLE.crow.duration, () => (Math.random() < 0.5 ? "crown" : "ruffle"));
    const cr = s.crow;
    const crownK = crow.kind === "crown" && crow.k >= 0 ? bump(crow.k) : 0;
    cr.crown.rotation.z = this.restOf(cr.crown).rot.z + crownK * 0.3;
    cr.wings[1].rotation.z = this.restOf(cr.wings[1]).rot.z - crownK * 1.6;
    const ruffle = crow.kind === "ruffle" && crow.k >= 0 ? Math.sin(crow.k * Math.PI * 7) * (1 - crow.k) : 0;
    const crs = this.restOf(cr.root).scale;
    cr.root.scale.set(crs.x * (1 + ruffle * 0.06), crs.y * (1 - ruffle * 0.03), crs.z * (1 + ruffle * 0.06));
    cr.wings[0].rotation.z = this.restOf(cr.wings[0]).rot.z + Math.abs(ruffle) * 0.6;
    if (crow.kind === "ruffle") cr.wings[1].rotation.z = this.restOf(cr.wings[1]).rot.z - Math.abs(ruffle) * 0.6;

    // Smugglers: a gentle bob and blinks.
    for (const r of Object.values(s.riders)) {
      const rest = this.restOf(r.model.root).pos;
      r.model.root.position.y = rest.y + Math.sin(((this.t + this.phases[r.id]) / IDLE.bob.period) * Math.PI * 2) * IDLE.bob.amount;
      this.blink(`blink-${r.id}`, r.model.root);
    }
    this.blink("blink-crow", cr.head);

    // Pip flips his bottle cap now and then.
    const cap = s.riders.host.model.cap;
    if (cap) {
      const capK = this.run("cap", IDLE.pipCap.every, IDLE.pipCap.duration);
      const rest = this.restOf(cap);
      const k = capK.k >= 0 ? capK.k : 0;
      cap.position.y = rest.pos.y + IDLE.pipCap.height * 4 * k * (1 - k);
      cap.rotation.x = rest.rot.x + k * Math.PI * 4;
    }

    // Mochi's cheeks puff in and out.
    const mochi = s.riders.join.model as { cheeks?: [THREE.Object3D, THREE.Object3D] };
    const puff = 1 + IDLE.mochiCheeks.amount * (1 - Math.cos((this.t / IDLE.mochiCheeks.period) * Math.PI * 2)) / 2;
    mochi.cheeks?.forEach((ch) => ch.scale.copy(this.restOf(ch).scale).multiplyScalar(puff));

    // Kiwi's turret eyes swivel to look around.
    const kiwiModel = s.riders.settings.model as { turrets?: [THREE.Object3D, THREE.Object3D] };
    const look = this.run("kiwiEyes", IDLE.kiwiEyes.every, 0.01);
    if (look.k >= 0) { this.kiwiTarget[0] = (Math.random() - 0.5) * IDLE.kiwiEyes.range; this.kiwiTarget[1] = (Math.random() - 0.5) * IDLE.kiwiEyes.range; }
    kiwiModel.turrets?.forEach((tt, i) => {
      this.kiwiLook[i] += (this.kiwiTarget[i] - this.kiwiLook[i]) * Math.min(1, dt * 6);
      tt.rotation.y = (i === 0 ? -0.25 : 0.25) + this.kiwiLook[i];
    });
  }

  /** Blink every 3–6 s: squash the eyes flat for a moment. */
  private blink(name: string, root: THREE.Object3D): void {
    const bl = this.run(name, IDLE.blink.every, IDLE.blink.duration);
    const y = bl.k >= 0 ? 1 - 0.9 * bump(bl.k) : 1;
    root.traverse((o) => { if (o.name === "eyeL" || o.name === "eyeR") o.scale.y = y; });
  }
}

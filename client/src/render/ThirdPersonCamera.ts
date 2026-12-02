// third-person camera. mouse looks around, wheel zooms, walls in the way get cut open

import * as THREE from "three";
import { type Grid, type OpenSet, charAt, doorIdAt, raycast, resolveCircle } from "@snikisnak/shared";
import { settings } from "../settings";

const FOV = 60;
// distance along the camera arm, in metres (1 tile = 1 m)
const DISTANCE = 3.4;
const MIN_DISTANCE = 1.4;
const MAX_DISTANCE = 6.5;
// how far the camera looks down (radians)
const PITCH = 0.36;
const MIN_PITCH = 0.05;
const MAX_PITCH = 1.25;
// radians per pixel of mouse movement
const SENSITIVITY = 0.0026;
// a wall this close behind the camera is cut away too, so the near plane never slices it
const WALL_PAD = 0.35;
// the cut sits this far inside the room from the wall's face
const CUT_INSET = 0.02;
// the camera stays under the ceiling
const CEILING = 2.7;
// inside the room, the camera keeps this far from every wall
const SIDE_PAD = 0.45;
// the closest the camera comes before it goes through the wall instead
const MIN_BACK = 1.8;
// how quickly the arm grows back out after a wall (1/seconds)
const ARM_RETURN = 3;
// how quickly the look point follows the character (1/seconds)
const FOLLOW = 14;
// how quickly the camera swings to a new yaw when snapped (1/seconds)
const TURN = 8;

const UP = new THREE.Vector3(0, 1, 0);
const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

// a wall face: the line x = face or z = face on the floor plan
export interface WallFace { axis: "x" | "z"; face: number; }

export class ThirdPersonCamera {
  // where the camera looks, horizontally (see the file comment)
  yaw = Math.PI;
  pitch = PITCH;
  private distance = DISTANCE;
  // cut away walls between the camera and the character (see the file comment)
  readonly clips = [new THREE.Plane(UP.clone(), 1e5), new THREE.Plane(UP.clone(), 1e5)];
  // which wall faces are cut right now (things hung on them hide too)
  private readonly cuts: Array<WallFace | null> = [null, null];
  private back = DISTANCE;
  private readonly target = new THREE.Vector3();
  private readonly goal = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private placed = false;
  private dragging = false;
  private turnTo: number | null = null;
  // only steers while true (the game is being played)
  private on = false;
  // the player pressed Esc this run
  private letGo = false;
  private unlocking = false;
  // the browser refused to capture the mouse
  private freeLook = false;
  // capture has worked before, so a refusal is just "too soon after Esc", not a browser that never
  // allows it
  private everLocked = false;
  private readonly cleanup: Array<() => void> = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly grid: Grid,
    private readonly openDoors: () => OpenSet,
  ) {
    const on = <K extends keyof WindowEventMap>(target: Window | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions): void => {
      target.addEventListener(type, fn as EventListener, opts);
      this.cleanup.push(() => target.removeEventListener(type, fn as EventListener, opts));
    };
    on(window, "mousedown", (e) => {
      if (!this.active) return;
      // any click in the game grabs the mouse, except on buttons, menus and text boxes
      const t = e.target instanceof Element ? e.target : null;
      const ui = !!t?.closest("button, input, select, textarea, a, label, .modal, .result-card, [data-free-mouse]");
      if (e.button === 0 && !this.locked && !this.freeLook && !ui) void this.lock();
      if (e.button === 2 && (t === canvas)) this.dragging = true;
    });
    // walking grabs the mouse too (a key press counts as permission for the browser)
    on(window, "keydown", (e) => {
      if (!this.active || this.locked || this.freeLook || this.letGo || e.repeat) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (MOVE_KEYS.has(e.code)) void this.lock();
    });
    const onLockChange = (): void => {
      // Esc (not the game) let go of the mouse: stop grabbing it on key presses this run
      if (!this.locked && this.active && !this.unlocking) this.letGo = true;
      if (this.locked) this.everLocked = true;
      this.unlocking = false;
    };
    const onLockError = (): void => { if (!this.everLocked) this.freeLook = true; };
    document.addEventListener("pointerlockerror", onLockError);
    this.cleanup.push(() => document.removeEventListener("pointerlockerror", onLockError));
    document.addEventListener("pointerlockchange", onLockChange);
    this.cleanup.push(() => document.removeEventListener("pointerlockchange", onLockChange));
    on(window, "mouseup", (e) => { if (e.button === 2) this.dragging = false; });
    on(canvas, "contextmenu", (e) => { if (this.active) e.preventDefault(); });
    on(window, "mousemove", (e) => {
      if (!this.active || (!this.locked && !this.dragging && !this.freeLook)) return;
      this.turn(e.movementX, e.movementY);
    });
    on(window, "wheel", (e) => {
      if (!this.active) return;
      this.distance = THREE.MathUtils.clamp(this.distance * Math.exp(e.deltaY * 0.0012), MIN_DISTANCE, MAX_DISTANCE);
    }, { passive: true });
  }

  get active(): boolean { return this.on; }
  set active(v: boolean) {
    if (v && !this.on) this.letGo = false; // a new run: keys may grab the mouse again
    this.on = v;
  }

  // true while moving the mouse turns the camera (captured, or the fallback)
  get looking(): boolean { return this.locked || this.freeLook; }

  // true while the mouse is captured by the game
  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  private async lock(): Promise<void> {
    try { await this.canvas.requestPointerLock(); } catch { /* the browser said no (too soon after Esc), a later click retries */ }
  }

  // give the mouse back (menus, the end of a run)
  unlock(): void {
    if (this.locked) { this.unlocking = true; document.exitPointerLock(); }
    this.dragging = false;
  }

  // turn by a mouse movement in pixels
  turn(dx: number, dy: number): void {
    this.turnTo = null;
    const k = SENSITIVITY * settings().mouseSpeed;
    this.yaw -= dx * k;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * k, MIN_PITCH, MAX_PITCH);
  }

  // swing smoothly round to look along this yaw (e.g. the way a character faces)
  swingTo(yaw: number): void {
    this.turnTo = yaw;
  }

  // follow a point (the character's feet) at a look height
  follow(x: number, z: number, lookHeight: number): void {
    this.goal.set(x, lookHeight, z);
    if (!this.placed) { this.target.copy(this.goal); this.placed = true; }
  }

  // jump straight to the next follow point
  jump(): void {
    this.placed = false;
    this.back = this.distance * Math.cos(this.pitch);
  }

  // solid for the camera: walls, closed doors and the outside of the map
  private solid = (x: number, y: number): boolean => {
    const ch = charAt(this.grid, x, y);
    if (ch === "#") return true;
    if (ch === "D") return !this.openDoors().has(doorIdAt(this.grid, x, y) ?? "");
    return false;
  };

  private shakeAmt = 0;

  // a quick camera jolt (0–1 strength) that dies away in about half a second
  shake(strength: number): void { this.shakeAmt = Math.max(this.shakeAmt, strength); }

  // the Renderer's manual-camera callback
  readonly apply = (camera: THREE.PerspectiveCamera, dt: number): void => {
    if (camera.fov !== FOV) { camera.fov = FOV; camera.updateProjectionMatrix(); }
    if (this.turnTo !== null) {
      const diff = Math.atan2(Math.sin(this.turnTo - this.yaw), Math.cos(this.turnTo - this.yaw));
      this.yaw += diff * Math.min(1, dt * TURN);
      if (Math.abs(diff) < 1e-3) this.turnTo = null;
    }
    this.target.lerp(this.goal, 1 - Math.exp(-FOLLOW * dt));

    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const t = this.target;
    const full = this.distance * Math.cos(this.pitch);
    // room behind the character before the first wall
    const hit = raycast(t.x, t.z, t.x - fx * (full + WALL_PAD), t.z - fz * (full + WALL_PAD), this.solid);
    const want = hit.hit ? Math.min(full, Math.max(MIN_BACK, hit.dist - WALL_PAD)) : full;
    // snap in at once, ease back out
    this.back = want < this.back ? want : this.back + (want - this.back) * Math.min(1, dt * ARM_RETURN);
    const back = Math.min(this.back, full);
    let x = t.x - fx * back, z = t.z - fz * back;
    const inside = !this.solid(Math.floor(x), Math.floor(z));
    if (inside) ({ x, z } = resolveCircle(x, z, SIDE_PAD, this.solid));
    camera.position.set(x, Math.min(CEILING, t.y + back * Math.tan(this.pitch)), z);
    camera.lookAt(t);
    if (this.shakeAmt > 0.001) {
      const s = this.shakeAmt * 0.06, n = performance.now() / 1000;
      camera.rotation.z += Math.sin(n * 61) * s * 0.6;
      camera.position.x += Math.sin(n * 47) * s; camera.position.y += Math.sin(n * 53) * s;
      this.shakeAmt *= Math.exp(-dt * 7);
    }
    this.updateClips(fx, fz, back, x, z);
  };

  // cut the first wall in the way, and the second one if we're in a corner
  private updateClips(fx: number, fz: number, back: number, cx: number, cz: number): void {
    const t = this.target;
    const [main, side] = this.clips;
    side.set(UP, 1e5);
    this.cuts[1] = null;
    const hit = raycast(t.x, t.z, t.x - fx * (back + WALL_PAD), t.z - fz * (back + WALL_PAD), this.solid);
    if (!hit.hit || !hit.tile) { main.set(UP, 1e5); this.cuts[0] = null; return; }
    // where the ray entered the wall tile, and which of its faces that was
    const ex = t.x - fx * hit.dist, ez = t.z - fz * hit.dist;
    const { x, y } = hit.tile;
    const faceX = Math.abs(ex - x) < Math.abs(ex - (x + 1)) ? x : x + 1;
    const faceZ = Math.abs(ez - y) < Math.abs(ez - (y + 1)) ? y : y + 1;
    const acrossX = Math.abs(ex - faceX) < Math.abs(ez - faceZ);
    if (acrossX) this.cutAt(0, "x", faceX, t.x);
    else this.cutAt(0, "z", faceZ, t.z);
    // the other axis: is there a wall between the character and the camera's line?
    const d = acrossX ? Math.sign(cz - t.z) : Math.sign(cx - t.x);
    if (!d) return;
    const reach = (acrossX ? Math.abs(cz - t.z) : Math.abs(cx - t.x)) + WALL_PAD;
    const h2 = acrossX ? raycast(t.x, t.z, t.x, t.z + d * reach, this.solid) : raycast(t.x, t.z, t.x + d * reach, t.z, this.solid);
    if (!h2.hit || !h2.tile) return;
    if (acrossX) this.cutAt(1, "z", d < 0 ? h2.tile.y + 1 : h2.tile.y, t.z);
    else this.cutAt(1, "x", d < 0 ? h2.tile.x + 1 : h2.tile.x, t.x);
  }

  // true while this wall face is cut away
  isCut(wall: WallFace): boolean {
    return this.cuts.some((c) => c !== null && c.axis === wall.axis && Math.abs(c.face - wall.face) < 1e-6);
  }

  // clip plane `i` keeps only the character's side of the wall face at `face` on this axis
  private cutAt(i: number, axis: "x" | "z", face: number, keep: number): void {
    const sign = Math.sign(keep - face) || 1;
    this.normal.set(axis === "x" ? sign : 0, 0, axis === "z" ? sign : 0);
    this.clips[i].set(this.normal, -sign * face - CUT_INSET);
    this.cuts[i] = { axis, face };
  }

  // cut nothing (the overview camera is outside the room on purpose)
  resetClip(): void {
    for (const c of this.clips) c.set(UP, 1e5);
    this.cuts.fill(null);
  }

  dispose(): void {
    this.unlock();
    for (const off of this.cleanup) off();
  }
}


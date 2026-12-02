// portraits, rendered from the actual 3D models

import * as THREE from "three";
import type { Role } from "@snikisnak/shared";
import { CHARACTER_SCALE, Character } from "../game/Characters";
import { buildCrow } from "../game/models/crow";
import { buildCat } from "../game/CatView";
import { PALETTE } from "./palette";

export type PortraitId = Role | "crow" | "crumbs";
export type PortraitShot = "face" | "full";

const SIZE = 256;
const FOV = 26;
// the camera looks from a little to the right and a little above
const YAW = 0.42;
const PITCH = 0.14;

// where each face close-up looks, and how tall the view is
const FACE: Record<PortraitId, { at: [number, number, number]; size: number }> = {
  kiwi: { at: [0, 0.26, 0.14], size: 0.44 },
  mochi: { at: [0, 0.33, 0.03], size: 0.52 },
  pip: { at: [0, 0.52, 0.04], size: 0.6 },
  crow: { at: [0, 0.45, 0.03], size: 0.42 },
  crumbs: { at: [0, 1.12, 0.78], size: 1.45 },
};

const IDS: PortraitId[] = ["kiwi", "mochi", "pip", "crow", "crumbs"];
const cache = new Map<string, string>();

function subject(id: PortraitId): { root: THREE.Object3D; scale: number; dispose(): void } {
  if (id === "crow") return { root: buildCrow().root, scale: 1, dispose: () => undefined };
  if (id === "crumbs") return { root: buildCat().root, scale: 1, dispose: () => undefined };
  const c = new Character(id);
  c.setRing(false);
  c.setMarker(false);
  return { root: c.root, scale: CHARACTER_SCALE, dispose: () => c.dispose() };
}

function aim(camera: THREE.PerspectiveCamera, at: THREE.Vector3, height: number): void {
  const dist = (height / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const dir = new THREE.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH));
  camera.position.copy(at).addScaledVector(dir, dist);
  camera.lookAt(at);
}

function takeAll(): void {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    return; // no WebGL: callers fall back to the initial letter
  }
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff2d6, PALETTE.darkWood, 1.7));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.4);
  key.position.set(1.6, 2.2, 2.4);
  const rim = new THREE.DirectionalLight(PALETTE.moon, 1.4);
  rim.position.set(-2, 1.2, -1.6);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 50);

  for (const id of IDS) {
    const s = subject(id);
    scene.add(s.root);
    s.root.updateMatrixWorld(true);
    const f = FACE[id];
    aim(camera, new THREE.Vector3(...f.at).multiplyScalar(s.scale), f.size * s.scale);
    renderer.render(scene, camera);
    cache.set(`${id}:face`, canvas.toDataURL("image/png"));

    // whole body: fit the model's bounds
    const box = new THREE.Box3();
    s.root.traverse((o) => { if (o instanceof THREE.Mesh && o.visible && o.geometry.type !== "PlaneGeometry") box.expandByObject(o); });
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    aim(camera, centre, Math.max(size.y, size.x, size.z * 0.8) * 1.15);
    renderer.render(scene, camera);
    cache.set(`${id}:full`, canvas.toDataURL("image/png"));

    scene.remove(s.root);
    s.dispose();
  }
  renderer.dispose();
  renderer.forceContextLoss();
}

// the photo of a character as a data URL, or "" if it couldn't be taken
export function portraitUrl(id: PortraitId, shot: PortraitShot = "face"): string {
  if (!cache.size) takeAll();
  return cache.get(`${id}:${shot}`) ?? "";
}

// an <img> of a character's photo, with their name as the alt text
export function portraitImg(id: PortraitId, shot: PortraitShot, alt: string, className = "portrait-img"): HTMLImageElement {
  const img = document.createElement("img");
  img.className = className;
  img.alt = alt;
  img.draggable = false;
  const url = portraitUrl(id, shot);
  if (url) img.src = url;
  return img;
}

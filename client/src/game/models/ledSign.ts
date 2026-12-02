// The "Midnight Sneaky Snacks" LED sign hanging on the back wall of the start
// screen: glowing tube lettering (lilac "Midnight" with a little crescent moon,
// strawberry-pink "Sneaky Snacks") on a clear acrylic plate, hung from a nail
// by two strings, with its power cord dangling off one corner and a soft glow
// spilling onto the wall behind. Origin at the centre of the plate; faces +Z.

import * as THREE from "three";
import { COLORS, LAYOUT } from "../../startScreen/startScreenConfig";
import { line } from "../../content/script";
import { part } from "./cuteFace";

const hex = (c: number): string => `#${c.toString(16).padStart(6, "0")}`;
const FONT = "'Shantell Sans', sans-serif";

export interface LedSignModel {
  root: THREE.Group;
  /** The glowing letters: fade their colour to dim or flicker the sign. */
  tubes: THREE.MeshBasicMaterial;
  /** The soft glow on the wall behind. */
  halo: THREE.MeshBasicMaterial;
}

/** Glowing tube text: a wide soft halo, the coloured tube, then a bright core. */
function tubeText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, maxWidth: number, tube: number, core: number): void {
  g.font = `700 ${size}px ${FONT}`;
  // Shrink to fit (leaving room for the glow).
  const w = g.measureText(text).width;
  if (w > maxWidth) { size *= maxWidth / w; g.font = `700 ${size}px ${FONT}`; }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.save();
  g.shadowColor = hex(tube);
  g.shadowBlur = size * 0.45;
  g.strokeStyle = hex(tube);
  g.lineWidth = size * 0.16;
  g.strokeText(text, x, y);
  g.strokeText(text, x, y);
  g.restore();
  g.fillStyle = hex(core);
  g.fillText(text, x, y);
}

/** A crescent moon and two tiny stars drawn as LED tubes. */
function moonAndStars(g: CanvasRenderingContext2D, x: number, y: number, r: number, tube: number, core: number): void {
  const crescent = (): void => {
    g.beginPath();
    g.arc(x, y, r, Math.PI * 0.35, Math.PI * 1.65, false);
    g.quadraticCurveTo(x - r * 0.15, y, x + r * Math.cos(Math.PI * 0.35), y + r * Math.sin(Math.PI * 0.35));
  };
  const star = (sx: number, sy: number, s: number): void => {
    g.moveTo(sx - s, sy); g.lineTo(sx + s, sy);
    g.moveTo(sx, sy - s); g.lineTo(sx, sy + s);
  };
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  g.shadowColor = hex(tube);
  g.shadowBlur = r * 0.6;
  g.strokeStyle = hex(tube);
  g.lineWidth = r * 0.24;
  crescent(); g.stroke();
  g.beginPath(); star(x + r * 1.15, y - r * 0.75, r * 0.22); star(x + r * 0.75, y + r * 0.9, r * 0.15); g.stroke();
  g.restore();
  g.strokeStyle = hex(core);
  g.lineWidth = r * 0.09;
  g.lineCap = "round";
  crescent(); g.stroke();
  g.beginPath(); star(x + r * 1.15, y - r * 0.75, r * 0.22); star(x + r * 0.75, y + r * 0.9, r * 0.15); g.stroke();
}

function letteringTexture(): THREE.CanvasTexture {
  const W = 1024, H = 460;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const L = COLORS.led;
  const draw = (): void => {
    const g = canvas.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, W, H);
    tubeText(g, line("start_wall_top").text, W * 0.56, H * 0.29, 128, W * 0.6, L.lilacTube, L.lilacCore);
    moonAndStars(g, W * 0.17, H * 0.28, 48, L.skyTube, L.skyCore);
    tubeText(g, line("start_wall_bottom").text, W * 0.5, H * 0.7, 140, W * 0.86, L.pinkTube, L.pinkCore);
    tex.needsUpdate = true;
  };
  draw();
  void document.fonts.load(`700 150px ${FONT}`).then(draw, () => undefined);
  return tex;
}

/** The maker's name under the sign: plain cream handwriting with a dark outline, no glow, so it reads clearly. */
function bylineTexture(): THREE.CanvasTexture {
  const W = 1024, H = 112;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const L = COLORS.led;
  const draw = (): void => {
    const g = canvas.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, W, H);
    const text = line("start_wall_byline").text;
    let size = 64;
    g.font = `600 ${size}px ${FONT}`;
    const w = g.measureText(text).width;
    if (w > W * 0.92) { size *= (W * 0.92) / w; g.font = `600 ${size}px ${FONT}`; }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.strokeStyle = hex(COLORS.outline);
    g.lineWidth = size * 0.22;
    g.strokeText(text, W / 2, H / 2);
    g.fillStyle = hex(L.byline);
    g.fillText(text, W / 2, H / 2);
    tex.needsUpdate = true;
  };
  draw();
  void document.fonts.load(`600 64px ${FONT}`).then(draw, () => undefined);
  return tex;
}

/** A soft round glow for the wall behind the sign. */
function haloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(128, 64, 0, 128, 64, 128);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.setTransform(1, 0, 0, 0.5, 0, 32);
    g.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

export function buildLedSign(): LedSignModel {
  const S = LAYOUT.wallSign, L = COLORS.led;
  const root = new THREE.Group();
  root.name = "ledSign";

  // The glow spilling onto the wall.
  const halo = new THREE.MeshBasicMaterial({ map: haloTexture(), color: L.halo, transparent: true, opacity: S.haloOpacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(S.width * 1.9, S.height * 2.2), halo);
  haloMesh.position.z = -0.04;
  root.add(haloMesh);

  // The clear acrylic plate with a faint edge.
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(S.width, S.height), new THREE.MeshBasicMaterial({ color: L.plate, transparent: true, opacity: 0.32, depthWrite: false }));
  root.add(plate);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(plate.geometry), new THREE.LineBasicMaterial({ color: L.plateEdge, transparent: true, opacity: 0.6 }));
  plate.add(edge);

  // The glowing letters, unlit so they stay bright (and the bloom picks them up).
  const tubes = new THREE.MeshBasicMaterial({ map: letteringTexture(), transparent: true, depthWrite: false, toneMapped: false });
  const letters = new THREE.Mesh(new THREE.PlaneGeometry(S.width * 0.96, S.width * 0.96 * (460 / 1024)), tubes);
  letters.position.z = 0.01;
  root.add(letters);

  // The maker's name, smaller, glowing on the wall just under the plate.
  const bylineWidth = S.width * S.bylineWidth;
  const byline = new THREE.Mesh(
    new THREE.PlaneGeometry(bylineWidth, bylineWidth * (112 / 1024)),
    // Toned down below white so the bloom pass leaves it crisp.
    new THREE.MeshBasicMaterial({ map: bylineTexture(), color: 0xc8c8c8, transparent: true, depthWrite: false }),
  );
  byline.name = "byline";
  byline.position.set(0, -S.height / 2 - S.bylineGap, 0.01);
  root.add(byline);

  // The nail and the two strings it hangs from.
  const hang = new THREE.Group();
  const nailY = S.height / 2 + S.hangHeight;
  hang.add(part(new THREE.SphereGeometry(0.04, 8, 6), L.hardware, 0, nailY, 0.01));
  for (const side of [-1, 1]) {
    const from = new THREE.Vector3(0, nailY, 0.01), to = new THREE.Vector3(side * S.width * 0.38, S.height / 2 - 0.02, 0.01);
    const len = from.distanceTo(to);
    const str = part(new THREE.CylinderGeometry(0.008, 0.008, len, 4), L.string, 0, 0, 0);
    str.position.copy(from).add(to).multiplyScalar(0.5);
    str.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    hang.add(str);
  }
  // The power cord curling down off the bottom-right corner.
  const cord = new THREE.CatmullRomCurve3([
    new THREE.Vector3(S.width * 0.44, -S.height / 2, 0.01),
    new THREE.Vector3(S.width * 0.47, -S.height / 2 - 0.3, 0.02),
    new THREE.Vector3(S.width * 0.4, -S.height / 2 - 0.6, 0.02),
    new THREE.Vector3(S.width * 0.46, -S.height / 2 - 1.1, 0.02),
    new THREE.Vector3(S.width * 0.44, -S.height / 2 - 1.8, 0.02),
  ]);
  hang.add(part(new THREE.TubeGeometry(cord, 24, 0.012, 4), L.hardware, 0, 0, 0));
  root.add(hang);

  return { root, tubes, halo };
}

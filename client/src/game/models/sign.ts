// A smuggler's little sign (Start Screen Brief, Section 3): a rounded wooden
// board on a stick with a paper label, the word hand-lettered on a canvas in
// soft round handwriting. Origin at the bottom of the stick; the board faces +Z.
// Also the canvas-text helper the banner uses.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { COLORS, SIZES } from "../../startScreen/startScreenConfig";
import { outline, part } from "./cuteFace";

export interface TextLine { text: string; font: string; weight?: number; size: number; color: number; y: number }

/**
 * A canvas texture with lines of text, redrawn once the web fonts have loaded
 * (the first draw may use a fallback font).
 */
export function textTexture(w: number, h: number, bg: number, lines: TextLine[]): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const draw = (): void => {
    const g = canvas.getContext("2d");
    if (!g) return;
    g.fillStyle = `#${bg.toString(16).padStart(6, "0")}`;
    g.fillRect(0, 0, w, h);
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const l of lines) {
      g.font = `${l.weight ?? 400} ${l.size}px ${l.font}`;
      g.fillStyle = `#${l.color.toString(16).padStart(6, "0")}`;
      g.fillText(l.text, w / 2, l.y * h);
    }
    tex.needsUpdate = true;
  };
  draw();
  const fonts = [...new Set(lines.map((l) => `${l.weight ?? 400} ${l.size}px ${l.font}`))];
  void Promise.all(fonts.map((f) => document.fonts.load(f))).then(draw, () => undefined);
  return tex;
}

export interface SignModel { root: THREE.Group; board: THREE.Group; label: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial> }

export function buildSign(word: string): SignModel {
  const S = SIZES.sign;
  const root = new THREE.Group();
  root.add(part(new THREE.CylinderGeometry(0.012, 0.014, S.stick, 6), COLORS.sign.wood, 0, S.stick / 2, -0.01));
  const board = new THREE.Group();
  board.position.y = S.stick + S.height / 2 - 0.03;
  board.add(part(new RoundedBoxGeometry(S.width, S.height, 0.035, 2, 0.03), COLORS.sign.wood));
  const tex = textTexture(256, 112, COLORS.sign.paper, [{ text: word, font: "'Shantell Sans', sans-serif", weight: 700, size: word.length > 6 ? 54 : 66, color: COLORS.sign.ink, y: 0.52 }]);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(S.width * 0.84, S.height * 0.72), new THREE.MeshLambertMaterial({ map: tex }));
  label.position.z = 0.019;
  label.rotation.z = -0.02;
  board.add(label);
  root.add(board);
  outline(root);
  return { root, board, label };
}

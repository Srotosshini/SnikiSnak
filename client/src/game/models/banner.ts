// The SnikiSnak banner (Start Screen Brief, Section 3): a cream cloth flag with
// chunky red lettering, flying from a little pole the Crow holds in her beak.
// The cloth has 12×2 segments so it can ripple. Origin at the bottom of the pole
// (the beak); the cloth hangs to the right (+X) and faces +Z.

import * as THREE from "three";
import { COLORS, LAYOUT } from "../../startScreen/startScreenConfig";
import { outline, part } from "./cuteFace";
import { textTexture } from "./sign";
import { line } from "../../content/script";

export interface BannerModel { root: THREE.Group; cloth: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshToonMaterial> }

export function buildBanner(): BannerModel {
  const B = LAYOUT.banner;
  const root = new THREE.Group();
  root.add(part(new THREE.CylinderGeometry(0.016, 0.016, B.poleHeight, 6), COLORS.banner.pole, 0, B.poleHeight / 2, 0));
  root.add(part(new THREE.SphereGeometry(0.035, 8, 6), COLORS.banner.pole, 0, B.poleHeight + 0.02, 0));
  outline(root);
  const tex = textTexture(1024, 296, COLORS.banner.cloth, [
    { text: line("start_banner").text, font: "'Caveat Brush', cursive", size: 200, color: COLORS.banner.ink, y: 0.44 },
    { text: line("start_banner_sub").text, font: "'Shantell Sans', sans-serif", weight: 700, size: 52, color: COLORS.outline, y: 0.86 },
  ]);
  const [wsx, wsy] = B.segments;
  const geo = new THREE.PlaneGeometry(B.width, B.height, wsx, wsy);
  geo.translate(B.width / 2, 0, 0);
  const mat = new THREE.MeshToonMaterial({ map: tex, side: THREE.DoubleSide, color: 0xe8e0d0 });
  const cloth = new THREE.Mesh(geo, mat);
  cloth.position.set(0.02, B.poleHeight - B.height / 2 - 0.04, 0);
  root.add(cloth);
  // A thin brown edge so the cloth reads against the dark background.
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(B.width, B.height).translate(B.width / 2, 0, 0)),
    new THREE.LineBasicMaterial({ color: COLORS.outline }));
  cloth.add(edge);
  return { root, cloth };
}

// The mason jar Sir Crumbs keeps his catches in: aqua glass with a straight
// body, a rounded shoulder and a threaded neck, closed by a two-piece lid (a
// flat disc under a ridged screw band). Used on the jar stage and in the room.
// Low-poly and flat-shaded like everything else. Sizes in metres; the jar
// stands on y = 0.

import * as THREE from "three";
import { PALETTE } from "../render/palette";
import { outlineFor, toonMesh } from "../render/Toon";

export const JAR_HEIGHT = 0.95;
export const JAR_RADIUS = 0.42;
export const NECK_RADIUS = 0.34;
/** Thickness of the glass base (the floor inside the jar). */
export const GLASS_FLOOR = 0.05;
/** Where the lid's bottom edge sits when it's screwed on. */
export const LID_SEAT = JAR_HEIGHT - 0.07;
export const LID_HEIGHT = 0.1;

const GLASS = 0x9fd8cc;      // the classic aqua tint
const BAND = 0xd9b04a;       // brass screw band
const DISC = 0xc29a35;

/** The glass jar, open at the top. */
export function buildMasonJar(): THREE.Group {
  const g = new THREE.Group();
  g.name = "mason-jar";
  // Body profile (radius, height), turned on a lathe: base, straight wall, shoulder, neck.
  const profile = [
    [JAR_RADIUS - 0.03, 0], [JAR_RADIUS, 0.035], [JAR_RADIUS, 0.68], [JAR_RADIUS - 0.012, 0.73],
    [JAR_RADIUS - 0.04, 0.78], [NECK_RADIUS + 0.02, 0.82], [NECK_RADIUS, 0.85], [NECK_RADIUS, JAR_HEIGHT],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.MeshLambertMaterial({
    color: GLASS, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide, flatShading: true,
  });
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 14), glass);
  body.renderOrder = 3;
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(JAR_RADIUS - 0.01, JAR_RADIUS - 0.03, GLASS_FLOOR, 14),
    new THREE.MeshLambertMaterial({ color: GLASS, transparent: true, opacity: 0.6, flatShading: true }),
  );
  base.position.y = GLASS_FLOOR / 2;
  g.add(base, body);
  // Screw threads round the neck, and the bead under them.
  for (const [y, r] of [[0.875, NECK_RADIUS + 0.006], [0.91, NECK_RADIUS + 0.006], [0.848, NECK_RADIUS + 0.018]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 4, 14), new THREE.MeshLambertMaterial({ color: GLASS, transparent: true, opacity: 0.65, flatShading: true }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    ring.rotation.z = y * 4;
    g.add(ring);
  }
  // A raised panel on the front where the maker's name would be embossed, and two highlight streaks.
  const panel = new THREE.Mesh(new THREE.CylinderGeometry(JAR_RADIUS + 0.008, JAR_RADIUS + 0.008, 0.26, 14, 1, true, -0.55, 1.1),
    new THREE.MeshLambertMaterial({ color: GLASS, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, flatShading: true }));
  panel.position.y = 0.42;
  panel.renderOrder = 4;
  g.add(panel);
  const shine = new THREE.MeshBasicMaterial({ color: PALETTE.paper, transparent: true, opacity: 0.75 });
  for (const [a, h, y] of [[-0.75, 0.46, 0.3], [-0.5, 0.2, 0.2]] as const) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.045, h), shine);
    s.position.set(Math.sin(a) * (JAR_RADIUS + 0.012), y + h / 2, Math.cos(a) * (JAR_RADIUS + 0.012));
    s.rotation.y = a;
    s.renderOrder = 5;
    g.add(s);
  }
  return g;
}

/** The two-piece lid, with its origin at the band's bottom edge. */
export function buildMasonLid(): THREE.Group {
  const g = new THREE.Group();
  g.name = "mason-lid";
  const outer = NECK_RADIUS + 0.035;
  // The screw band: an open ring with ridges all round (every other edge pushed out).
  const bandGeo = new THREE.CylinderGeometry(outer, outer, LID_HEIGHT, 24, 1, true);
  const pos = bandGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const seg = Math.round(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 24);
    const k = seg % 2 ? 1.025 : 1;
    pos.setXYZ(i, x * k, pos.getY(i), z * k);
  }
  bandGeo.computeVertexNormals();
  const band = new THREE.Mesh(bandGeo, new THREE.MeshLambertMaterial({ color: BAND, flatShading: true, side: THREE.DoubleSide }));
  band.add(outlineFor(band));
  band.position.y = LID_HEIGHT / 2;
  // The band's top lip, and the flat disc showing in the middle.
  const lip = toonMesh(new THREE.RingGeometry(outer - 0.075, outer + 0.004, 24), BAND, { outline: false });
  lip.rotation.x = -Math.PI / 2;
  lip.position.y = LID_HEIGHT;
  const disc = toonMesh(new THREE.CircleGeometry(outer - 0.07, 24), DISC, { outline: false });
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = LID_HEIGHT - 0.012;
  g.add(band, lip, disc);
  return g;
}

// Materials for the rooms: the low-poly "cute realism" look.
//
// Solid colours and flat shading (every facet catches the light on its own),
// on matte Lambert surfaces. No painted textures: variety comes from shape and
// from vertex colours (each floor plank gets its own shade of honey). The one
// pattern kept is the bakery's red gingham, drawn as big simple checks.
// Every material is made once and shared.

import * as THREE from "three";

const matCache = new Map<string, THREE.Material>();

function cachedMat<T extends THREE.Material>(key: string, make: () => T): T {
  let m = matCache.get(key) as T | undefined;
  if (!m) { m = make(); matCache.set(key, m); }
  return m;
}

/** The colours of the bakery's back room. */
export const ROOM = {
  floorShades: [0xc98d52, 0xbd8249, 0xd39a5d, 0xb57a43, 0xcf9455, 0xc4884e],
  floorGap: 0x4a2f1e,
  wainscot: 0x8fb3a2,   // soft sage boards below the rail
  groove: 0x6f9584,
  plaster: 0xecdcc0,    // warm cream above
  trim: 0x6b4430,       // walnut rail, baseboard, beams
  ceiling: 0x5a4030,
  cap: 0x2b1d16,
  oak: 0xc08850,
  walnut: 0x6b4430,
  pine: 0xdcb27a,
  painted: 0x7fa797,
  burlap: 0xd6c09a,
  wicker: 0xc28a4c,
  metal: 0xb4bac2,
  bread: 0xd08a45,
  flour: 0xf6efe2,
} as const;

/** A flat-shaded matte material in one colour. */
export function flat(color: number, opts: { side?: THREE.Side; vertexColors?: boolean } = {}): THREE.MeshLambertMaterial {
  return cachedMat(`flat-${color}-${opts.side ?? 0}-${opts.vertexColors ? 1 : 0}`, () => new THREE.MeshLambertMaterial({
    color, flatShading: true, side: opts.side ?? THREE.FrontSide, vertexColors: opts.vertexColors ?? false,
  }));
}

/** The plank floor: white, so each plank's vertex colour shows as it is. */
export function floorMaterial(): THREE.MeshLambertMaterial {
  return flat(0xffffff, { vertexColors: true });
}

export function tileWallMaterial(): THREE.MeshLambertMaterial { return flat(ROOM.wainscot); }
export function plasterMaterial(): THREE.MeshLambertMaterial { return flat(ROOM.plaster); }
export function ceilingMaterial(): THREE.MeshLambertMaterial { return flat(ROOM.ceiling); }
/** The dark top of a cut-away wall, like an architect's model (seen in the overview). */
export function wallCapMaterial(): THREE.MeshLambertMaterial { return flat(ROOM.cap); }

export function woodMaterial(kind: "oak" | "walnut" | "pine" | "painted" = "oak"): THREE.MeshLambertMaterial {
  return flat(ROOM[kind]);
}

export function burlapMaterial(): THREE.MeshLambertMaterial { return flat(ROOM.burlap); }
export function wickerMaterial(): THREE.MeshLambertMaterial { return flat(ROOM.wicker); }
export function metalMaterial(): THREE.MeshLambertMaterial { return flat(ROOM.metal); }
export function breadMaterial(): THREE.MeshLambertMaterial { return flat(ROOM.bread); }
export function flourMaterial(): THREE.MeshLambertMaterial { return flat(ROOM.flour); }
export function rubberMaterial(color: number): THREE.MeshLambertMaterial { return flat(color); }
/** A plain colour (the second argument is ignored: everything is matte now). */
export function plainMaterial(color: number, _roughness?: number): THREE.MeshLambertMaterial { return flat(color); }

/** Red and cream gingham in big, simple checks. */
export function ginghamMaterial(side: THREE.Side = THREE.FrontSide): THREE.MeshLambertMaterial {
  return cachedMat(`gingham-${side}`, () => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f3e7cf";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(217, 83, 79, 0.55)";
    for (let i = 0; i < 4; i += 2) { g.fillRect(i * 16, 0, 16, 64); g.fillRect(0, i * 16, 64, 16); }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.NearestFilter;
    map.repeat.set(2, 2);
    return new THREE.MeshLambertMaterial({ map, flatShading: true, side });
  });
}

export function glowMaterial(color: number): THREE.MeshBasicMaterial {
  return cachedMat(`glow-${color}`, () => new THREE.MeshBasicMaterial({ color }));
}

/** A soft dark blob for contact shadows under furniture (fakes ambient occlusion). */
export function contactShadowMaterial(): THREE.MeshBasicMaterial {
  return cachedMat("contact", () => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(20,12,8,0.7)");
    grad.addColorStop(0.65, "rgba(20,12,8,0.3)");
    grad.addColorStop(1, "rgba(20,12,8,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  });
}

/** Give every vertex of a geometry one colour (for merging into a vertex-coloured mesh). */
export function paint(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

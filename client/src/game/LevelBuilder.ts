// Turns a level map into meshes, in the low-poly "cute realism" style: a floor
// of separate honey-coloured planks (or a checker floor), walls with beadboard
// below a rail and plaster above, a beamed ceiling (close-up view only), loose
// squeaky planks, the way out (a door with a glowing cat flap and a doormat
// arrow), rugs, vents, latches and the furniture (game/Furniture.ts).
// Each room can have its own colours (THEMES below): the bakery shop is pastel.
// Everything that blocks you looks solid; hide spots are tables with open,
// shadowed space underneath.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type DoorDef, type Grid, type LevelDef, type SurfaceColor, type TileGroup, charAt, surfaceColorAt } from "@snikisnak/shared";
import { PALETTE, RUG_COLORS } from "../render/palette";
import { toon, toonGradient, toonMesh } from "../render/Toon";
import { rugTexture, seeded, ventTexture } from "../render/textures";
import {
  ROOM, flat, floorMaterial, glowMaterial, metalMaterial, paint, plainMaterial, wallCapMaterial, woodMaterial,
} from "../render/materials";
import { buildFurniturePiece } from "./Furniture";
import { buildDecor } from "./Decor";

const WALL_HEIGHT = 3;
/** The south wall (nearest the camera) is a low cut-away. */
const SOUTH_WALL_HEIGHT = 0.4;
/** Beadboard up to here, then plaster, with a wooden rail between. */
const TILE_HEIGHT = 1.1;
/** Floor planks: width across, the gap between them, and their length range (metres). */
const PLANK_WIDTH = 1 / 3;
const PLANK_GAP = 0.018;
const PLANK_MIN = 1.2;
const PLANK_MAX = 3;
/** Wallpaper stripe width (metres). */
const STRIPE = 0.18;
/** Beadboard grooves: one every this many metres along a wall. */
const GROOVE_EVERY = 0.15;

/** How a room is dressed: its floor and the colours of its walls, trim and ceiling. */
interface RoomTheme {
  floor: "planks" | "checker" | "parquet";
  /** A checker floor's two tile colours. */
  checker: [number, number];
  wainscot: number;
  groove: number;
  plaster: number;
  trim: number;
  ceiling: number;
  beams: number;
  /** Wallpaper above the rail: two stripe colours (or none, for plain plaster). */
  stripes?: [number, number];
  /** Plank colours for a plank floor (default: honey oak). */
  floorShades?: readonly number[];
  /** Wallpaper with little flower sprigs instead of stripes. */
  paper?: Sprigs;
}

/** Flowered wallpaper: the background, the petals, the leaves and each flower's middle. */
interface Sprigs { base: number; flower: number; leaf: number; heart: number; }

const DEFAULT_THEME: RoomTheme = {
  floor: "planks", checker: [0, 0], wainscot: ROOM.wainscot, groove: ROOM.groove, plaster: ROOM.plaster,
  trim: ROOM.trim, ceiling: ROOM.ceiling, beams: ROOM.trim,
};

/** Rooms that don't use the default look, by level key. */
const THEMES: Record<string, Partial<RoomTheme>> = {
  // Level 3, the bakery shop: blush-pink panelling, mint walls, white trim, a cream-and-latte checker floor.
  shop: {
    floor: "checker", checker: [0xe6d6b9, 0xc49a7c], wainscot: 0xe9ac9c, groove: 0xd8968a, plaster: 0xcde3d3,
    trim: 0xf7f0e3, ceiling: 0xece0c8, beams: 0xf7f0e3, stripes: [0xcde3d3, 0xf3ebdc],
  },
  // Level 4, the study: walnut panelling, green striped wallpaper, dark walnut floorboards.
  study: {
    wainscot: 0x7a5236, groove: 0x5e3e28, plaster: 0x7a9a7c, trim: 0x4a3324, ceiling: 0x4a3426, beams: 0x3b2a1e,
    stripes: [0x7d9e80, 0x6c8d70], floorShades: [0x9a6640, 0x8c5a38, 0xa36e46, 0x82532f, 0x946240],
  },
  // Level 7, the coquette bedroom: blush striped wallpaper, cream panelling, pale rosy floorboards.
  bedroom: {
    wainscot: 0xf8efe6, groove: 0xecdccf, plaster: 0xf7dbe0, trim: 0xfdf8f2, ceiling: 0xfbf1ee, beams: 0xf3dde0,
    stripes: [0xf7dbe0, 0xfcecef], floorShades: [0xead6c8, 0xf1dfd2, 0xe4cbbb, 0xeedad0, 0xe8d0c2],
  },
  // Level 6, the laundry room: white tiled panelling, pale aqua walls, a grey-blue checker floor.
  laundry: {
    floor: "checker", checker: [0xe4e9ea, 0xbccbd0], wainscot: 0xf1f3f0, groove: 0xcdd6d8, plaster: 0xbcdcd8,
    trim: 0xf7f7f2, ceiling: 0xe6eceb, beams: 0xd2dcda,
  },
  // Level 5, the living room: cream panelling, apricot wallpaper with little flowers, basket-weave parquet.
  living_room: {
    floor: "parquet", wainscot: 0xefe3cd, groove: 0xdccdb2, plaster: 0xe8b796, trim: 0xf8f1e4, ceiling: 0xf0e6d4, beams: 0xd9c2a0,
    paper: { base: 0xe8b796, flower: 0xfbf3e6, leaf: 0x93ab84, heart: 0xe0a33e },
    floorShades: [0xb07a4a, 0xa56f42, 0xb98552, 0x9c683e, 0xaa7647],
  },
};

export interface BuiltLevel {
  root: THREE.Group;
  /** Shown only in the close third-person view: the full south wall and the ceiling. */
  closeUp: THREE.Group;
  /** Shown only in the overview (intro, briefing): the low cut-away south wall. */
  overview: THREE.Group;
  width: number;
  depth: number;
  doors: Map<string, DoorView>;
}

/** How high a ledge's top is: where a boosted friend stands and the item sits (Level 6). */
export const LEDGE_TOP = 1.45;

/**
 * Ledges (^): a tall, narrow stacked washer-dryer whose flat top is the ledge,
 * with a step-stool look so the boost reads. Solid all the way down, like B.
 */
function buildLedges(grid: Grid): THREE.Group {
  const g = new THREE.Group();
  g.name = "ledges";
  const white = flat(0xf3f1ea), trim = flat(0xc9d2d4), glass = flat(0x7fa6c4), dark = flat(0x2b1d16);
  for (const l of grid.ledges) {
    const cx = l.x + 0.5, cz = l.y + 0.5;
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.94, LEDGE_TOP, 0.94, 2, 0.05), white);
    body.position.set(cx, LEDGE_TOP / 2, cz);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    // Two little round doors (a mini washer under a mini dryer), facing into the room.
    for (const y of [0.42, 1.05]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 16), trim);
      ring.position.set(cx, y, cz + 0.48);
      const pane = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), glass);
      pane.position.set(cx, y, cz + 0.475);
      g.add(ring, pane);
    }
    for (const dx of [-0.25, -0.12, 0.25]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), dx > 0 ? flat(0xd9534f) : dark);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(cx + dx, LEDGE_TOP - 0.12, cz + 0.48);
      g.add(knob);
    }
    // The top lip, so it reads as something you could stand on.
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.05, 0.98), trim);
    lip.position.set(cx, LEDGE_TOP + 0.01, cz);
    g.add(lip);
  }
  return g;
}

/** A wire (W): a power strip on the floor with a fat cable up to the wall socket. Mochi chews the cable. */
export class WireView {
  readonly root = new THREE.Group();
  private readonly cable: THREE.Mesh;
  private readonly bite: THREE.Mesh;
  private readonly spark: THREE.Mesh;
  private sparkT = 0;
  private chewed = false;

  constructor(grid: Grid, tile: { x: number; y: number }) {
    const cx = tile.x + 0.5, cz = tile.y + 0.5;
    // Which side is the wall? The cable runs to a socket on that wall.
    const sides: Array<[number, number]> = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    const [wx, wz] = sides.find(([dx, dz]) => charAt(grid, tile.x + dx, tile.y + dz) === "#") ?? [0, -1];
    const strip = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.09, 0.2, 1, 0.03), flat(0xf3f1ea));
    strip.position.set(cx, 0.045, cz);
    strip.rotation.y = wx !== 0 ? Math.PI / 2 : 0;
    strip.castShadow = true;
    this.root.add(strip);
    for (let i = -1; i <= 1; i++) {
      const plug = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.08), flat(0x2b1d16));
      plug.position.set(cx + (wx !== 0 ? 0 : i * 0.18), 0.12, cz + (wx !== 0 ? i * 0.18 : 0));
      this.root.add(plug);
    }
    // The socket on the wall and the cable up to it.
    const wallX = cx + wx * 0.5, wallZ = cz + wz * 0.5;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(wx !== 0 ? 0.02 : 0.16, 0.22, wz !== 0 ? 0.02 : 0.16), flat(0xf3f1ea));
    plate.position.set(wallX - wx * 0.01, 0.42, wallZ - wz * 0.01);
    this.root.add(plate);
    const len = 0.5;
    this.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 6), flat(0x2b1d16));
    this.cable.position.set(cx + wx * 0.3, 0.26, cz + wz * 0.3);
    this.cable.rotation.set(wz !== 0 ? -wz * 0.9 : 0, 0, wx !== 0 ? wx * 0.9 : 0);
    this.root.add(this.cable);
    // Once chewed: a bitten gap with frayed copper, and a spark.
    this.bite = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6), flat(0xc98a2e));
    this.bite.position.copy(this.cable.position);
    this.bite.rotation.copy(this.cable.rotation);
    this.bite.visible = false;
    this.spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), glowMaterial(0xf6dc7a));
    this.spark.position.copy(this.cable.position);
    this.spark.visible = false;
    this.root.add(this.bite, this.spark);
  }

  setChewed(chewed: boolean): void {
    if (chewed && !this.chewed) this.sparkT = 0.9;
    this.chewed = chewed;
    this.bite.visible = chewed;
  }

  update(dt: number): void {
    if (this.sparkT <= 0) { this.spark.visible = false; return; }
    this.sparkT -= dt;
    this.spark.visible = Math.sin(this.sparkT * 60) > 0;
    this.spark.scale.setScalar(0.6 + Math.random() * 0.8);
  }
}

export function buildLevel(level: LevelDef, grid: Grid): BuiltLevel {
  const root = new THREE.Group();
  root.name = `level-${level.key}`;
  const theme: RoomTheme = { ...DEFAULT_THEME, ...THEMES[level.key] };
  const shades = theme.floorShades ?? ROOM.floorShades;
  root.add(theme.floor === "checker" ? buildCheckerFloor(grid, theme)
    : theme.floor === "parquet" ? buildParquetFloor(grid, shades) : buildFloor(grid, shades));
  const south = grid.height - 1;
  root.add(buildWalls(grid, (y) => y !== south, WALL_HEIGHT, theme));
  const closeUp = new THREE.Group();
  closeUp.name = "close-up";
  closeUp.add(buildWalls(grid, (y) => y === south, WALL_HEIGHT, theme), buildCeiling(grid, theme));
  closeUp.visible = false;
  const overview = new THREE.Group();
  overview.name = "overview";
  overview.add(buildWalls(grid, (y) => y === south, SOUTH_WALL_HEIGHT, theme));
  root.add(closeUp, overview);
  root.add(buildTileDecals(grid));
  if (grid.ledges.length) root.add(buildLedges(grid));
  root.add(buildSqueakyPlanks(grid));
  root.add(buildExits(grid));
  for (const group of grid.groups) root.add(buildGroup(group, level));
  root.add(buildDecor(level, grid));
  grid.bells.forEach((b, i) => root.add(buildBell(b.x, level.bells?.[i]?.y ?? 1.02, b.z, i)));
  const doors = new Map<string, DoorView>();
  for (const d of grid.doors) {
    const view = new DoorView(grid, d);
    doors.set(d.id, view);
    root.add(view.root);
  }
  return { root, closeUp, overview, width: grid.width, depth: grid.height, doors };
}

/**
 * The floor: rows of planks running east-west, each its own length and shade,
 * with dark gaps between them. All planks are one merged, vertex-coloured mesh.
 */
function buildFloor(grid: Grid, shades: readonly number[]): THREE.Group {
  const g = new THREE.Group();
  g.name = "floor";
  const rand = seeded(grid.width * 131 + grid.height * 7);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(grid.width, grid.height), flat(ROOM.floorGap));
  under.rotation.x = -Math.PI / 2;
  under.position.set(grid.width / 2, -0.025, grid.height / 2);
  under.receiveShadow = true;
  const x0 = 1, x1 = grid.width - 1;
  const parts: THREE.BufferGeometry[] = [];
  for (let z = 1; z < grid.height - 1 - 1e-6; z += PLANK_WIDTH) {
    let x = x0 - rand() * PLANK_MAX * 0.6;
    while (x < x1) {
      const len = PLANK_MIN + rand() * (PLANK_MAX - PLANK_MIN);
      const a = Math.max(x, x0), b = Math.min(x + len, x1);
      if (b - a > 0.1) {
        const geo = new THREE.BoxGeometry(b - a - PLANK_GAP, 0.03, PLANK_WIDTH - PLANK_GAP);
        geo.translate((a + b) / 2, -0.015 + (rand() - 0.5) * 0.004, z + PLANK_WIDTH / 2);
        parts.push(paint(geo, shades[Math.floor(rand() * shades.length)]));
      }
      x += len;
    }
  }
  const planks = new THREE.Mesh(mergeGeometries(parts), floorMaterial());
  planks.receiveShadow = true;
  g.add(under, planks);
  return g;
}

/** Basket-weave parquet (the living room): three slats to a tile, turned 90° from tile to tile, so tiles are easy to count. */
function buildParquetFloor(grid: Grid, shades: readonly number[]): THREE.Group {
  const g = new THREE.Group();
  g.name = "floor";
  const rand = seeded(grid.width * 131 + grid.height * 7);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(grid.width, grid.height), flat(ROOM.floorGap));
  under.rotation.x = -Math.PI / 2;
  under.position.set(grid.width / 2, -0.025, grid.height / 2);
  under.receiveShadow = true;
  const parts: THREE.BufferGeometry[] = [];
  const slat = 1 / 3;
  for (let z = 1; z < grid.height - 1; z++) {
    for (let x = 1; x < grid.width - 1; x++) {
      const alongX = (x + z) % 2 === 0;
      for (let k = 0; k < 3; k++) {
        const off = (k + 0.5) * slat;
        const geo = alongX
          ? new THREE.BoxGeometry(1 - PLANK_GAP, 0.03, slat - PLANK_GAP)
          : new THREE.BoxGeometry(slat - PLANK_GAP, 0.03, 1 - PLANK_GAP);
        geo.translate(alongX ? x + 0.5 : x + off, -0.015 + (rand() - 0.5) * 0.003, alongX ? z + off : z + 0.5);
        parts.push(paint(geo, shades[Math.floor(rand() * shades.length)]));
      }
    }
  }
  const slats = new THREE.Mesh(mergeGeometries(parts), floorMaterial());
  slats.receiveShadow = true;
  g.add(under, slats);
  return g;
}

/** A checker floor (the shop): two tile colours, two squares to each grid tile, so you can count tiles by eye. */
function buildCheckerFloor(grid: Grid, theme: RoomTheme): THREE.Group {
  const g = new THREE.Group();
  g.name = "floor";
  const c = document.createElement("canvas");
  c.width = c.height = 2;
  const ctx = c.getContext("2d")!;
  const css = (hex: number): string => "#" + hex.toString(16).padStart(6, "0");
  ctx.fillStyle = css(theme.checker[0]);
  ctx.fillRect(0, 0, 2, 2);
  ctx.fillStyle = css(theme.checker[1]);
  ctx.fillRect(1, 0, 1, 1);
  ctx.fillRect(0, 1, 1, 1);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const w = grid.width - 2, d = grid.height - 2;
  map.repeat.set(w, d);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(grid.width / 2, 0, grid.height / 2);
  floor.receiveShadow = true;
  g.add(floor);
  return g;
}

/**
 * Walls: sage beadboard below (with grooves on the faces you can see), cream
 * plaster above, a walnut rail and baseboard, and a dark cap on top (seen in
 * the overview). Each material is one merged mesh.
 */
/**
 * Wall tiles grouped into long boxes: runs along each row first, then what is
 * left joined down each column. Long boxes have no faces between tiles, so the
 * camera's cutaway shows a clean cut instead of slices of wall.
 */
function wallRuns(grid: Grid, rows: (y: number) => boolean): Array<{ x: number; y: number; w: number; h: number }> {
  const used = new Set<number>();
  const isWall = (x: number, y: number): boolean => rows(y) && charAt(grid, x, y) === "#" && !used.has(y * grid.width + x);
  const out: Array<{ x: number; y: number; w: number; h: number }> = [];
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width;) {
      let n = 0;
      while (x + n < grid.width && isWall(x + n, y)) n++;
      if (n >= 2) {
        out.push({ x, y, w: n, h: 1 });
        for (let i = 0; i < n; i++) used.add(y * grid.width + x + i);
      }
      x += Math.max(1, n);
    }
  }
  for (let x = 0; x < grid.width; x++) {
    for (let y = 0; y < grid.height;) {
      let n = 0;
      while (y + n < grid.height && isWall(x, y + n)) n++;
      if (n >= 1) {
        out.push({ x, y, w: 1, h: n });
        for (let i = 0; i < n; i++) used.add((y + i) * grid.width + x);
      }
      y += Math.max(1, n);
    }
  }
  return out;
}

function buildWalls(grid: Grid, rows: (y: number) => boolean, height: number, theme: RoomTheme): THREE.Group {
  const lower: THREE.BufferGeometry[] = [], upper: THREE.BufferGeometry[] = [];
  const rails: THREE.BufferGeometry[] = [], caps: THREE.BufferGeometry[] = [];
  const grooves: THREE.BufferGeometry[] = [];
  const h = height;
  const box = (w: number, hh: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry =>
    new THREE.BoxGeometry(w, hh, d).translate(x, y, z);
  for (const r of wallRuns(grid, rows)) {
    const cx = r.x + r.w / 2, cz = r.y + r.h / 2;
    const lowH = Math.min(h, TILE_HEIGHT);
    lower.push(box(r.w, lowH, r.h, cx, lowH / 2, cz));
    if (h > TILE_HEIGHT) {
      upper.push(box(r.w, h - TILE_HEIGHT, r.h, cx, TILE_HEIGHT + (h - TILE_HEIGHT) / 2, cz));
      rails.push(box(r.w + 0.03, 0.07, r.h + 0.03, cx, TILE_HEIGHT, cz));
    }
    rails.push(box(r.w + 0.04, Math.min(h, 0.14), r.h + 0.04, cx, Math.min(h, 0.14) / 2, cz));
    caps.push(box(r.w, 0.03, r.h, cx, h + 0.015, cz));
  }
  // Beadboard grooves on each wall face that looks into the room.
  const gh = Math.min(h, TILE_HEIGHT) - 0.2;
  for (let y = 0; y < grid.height && gh > 0.2; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (charAt(grid, x, y) !== "#" || !rows(y)) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = y + dz;
        if (nx < 0 || nz < 0 || nx >= grid.width || nz >= grid.height || charAt(grid, nx, nz) === "#") continue;
        for (let t = GROOVE_EVERY / 2; t < 1; t += GROOVE_EVERY) {
          const [gx, gz] = dx ? [x + 0.5 + dx * 0.506, y + t] : [x + t, y + 0.5 + dz * 0.506];
          grooves.push(box(dx ? 0.012 : 0.018, gh, dx ? 0.018 : 0.012, gx, 0.14 + gh / 2, gz));
        }
      }
    }
  }
  const g = new THREE.Group();
  g.name = "walls";
  const add = (parts: THREE.BufferGeometry[], mat: THREE.Material, shadows = true): void => {
    if (!parts.length) return;
    const m = new THREE.Mesh(mergeGeometries(parts), mat);
    m.castShadow = shadows;
    m.receiveShadow = true;
    g.add(m);
  };
  add(lower, flat(theme.wainscot));
  if ((theme.paper || theme.stripes) && upper.length) {
    const geo = mergeGeometries(upper);
    worldUVs(geo);
    const m = new THREE.Mesh(geo, theme.paper ? sprigMaterial(theme.paper) : stripeMaterial(theme.stripes!));
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  } else {
    add(upper, flat(theme.plaster));
  }
  add(rails, flat(theme.trim));
  add(grooves, flat(theme.groove), false);
  add(caps, wallCapMaterial(), false);
  return g;
}

/** Striped wallpaper: a two-texel texture repeated so each stripe is STRIPE wide (UVs are in metres). */
function stripeMaterial(colors: [number, number]): THREE.MeshLambertMaterial {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 1;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#" + colors[0].toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 1, 1);
  ctx.fillStyle = "#" + colors[1].toString(16).padStart(6, "0");
  ctx.fillRect(1, 0, 1, 1);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.set(1 / (2 * STRIPE), 1);
  return new THREE.MeshLambertMaterial({ map });
}

/** Flowered wallpaper: a 0.5 m tile with two little sprigs, half-dropped (UVs are in metres, as for the stripes). */
function sprigMaterial(paper: Sprigs): THREE.MeshLambertMaterial {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const css = (hex: number): string => "#" + hex.toString(16).padStart(6, "0");
  g.fillStyle = css(paper.base);
  g.fillRect(0, 0, 128, 128);
  const k = 1.35; // sprig size
  const sprig = (x: number, y: number, flip: number): void => {
    g.fillStyle = g.strokeStyle = css(paper.leaf);
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2 * k * flip, y + 13 * k); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 6 * k, y + 8 * k, 5.5 * k, 2.6 * k, s * 0.6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = css(paper.flower);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      g.beginPath(); g.arc(x + Math.cos(a) * 4.4 * k, y - 3 * k + Math.sin(a) * 4.4 * k, 3.5 * k, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = css(paper.heart);
    g.beginPath(); g.arc(x, y - 3 * k, 2.1 * k, 0, Math.PI * 2); g.fill();
  };
  sprig(32, 34, 1);
  sprig(96, 98, -1);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map });
}

/** UVs in metres along each wall face, so stripes keep their width on walls of any length. */
function worldUVs(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const alongZ = Math.abs(nor.getX(i)) > Math.abs(nor.getZ(i));
    uv[i * 2] = alongZ ? pos.getZ(i) : pos.getX(i);
    uv[i * 2 + 1] = pos.getY(i);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/**
 * The ceiling (close-up view only): boards facing down, crossed by beams. It
 * never casts shadows, so the moon and lamps still light the room.
 */
function buildCeiling(grid: Grid, theme: RoomTheme): THREE.Group {
  const g = new THREE.Group();
  g.name = "ceiling";
  const w = grid.width, d = grid.height;
  const boards = new THREE.Mesh(new THREE.PlaneGeometry(w, d), flat(theme.ceiling));
  boards.rotation.x = Math.PI / 2; // faces down
  boards.position.set(w / 2, WALL_HEIGHT, d / 2);
  g.add(boards);
  const beams: THREE.BufferGeometry[] = [];
  for (let x = 2.5; x < w - 1; x += 3) {
    const b = new THREE.BoxGeometry(0.24, 0.28, d);
    b.translate(x, WALL_HEIGHT - 0.14, d / 2);
    beams.push(b);
  }
  if (beams.length) g.add(new THREE.Mesh(mergeGeometries(beams), flat(theme.beams)));
  return g;
}

/**
 * A counter bell (Level 3): a brass service bell with a little "ring me" card,
 * and a pink ribbon down the side of the counter so small paws can reach it.
 * The dome is named so GameScene can make it wobble when it rings.
 */
function buildBell(x: number, y: number, z: number, index: number): THREE.Group {
  const g = new THREE.Group();
  g.name = "shop-bell";
  g.userData.bell = index;
  g.position.set(x, y, z);
  const brass = plainMaterial(PALETTE.gold);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.03, 10), woodMaterial("walnut")).translateY(0.015));
  const dome = new THREE.Group();
  dome.name = "bell-dome";
  dome.position.y = 0.03;
  dome.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), brass));
  dome.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6), brass).translateY(0.1));
  dome.add(new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), brass).translateY(0.13));
  g.add(dome);
  // The ribbon hangs down the counter's side to the floor, with a bow at the bottom.
  const pink = plainMaterial(0xf2a0a8);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.012, y - 0.08, 0.07), pink);
  ribbon.position.set(-0.22, -(y - 0.08) / 2 + 0.02, 0);
  ribbon.name = "bell-ribbon";
  g.add(ribbon);
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 4, 8), pink);
    loop.position.set(-0.23, -y + 0.16, s * 0.05);
    loop.rotation.y = Math.PI / 2;
    g.add(loop);
  }
  // A tiny card: "ring for service".
  const c = document.createElement("canvas");
  c.width = 128; c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f3e7cf";
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = "#6b4430";
  ctx.textAlign = "center";
  ctx.font = "26px 'Caveat Brush', cursive";
  ctx.fillText("ring me!", 64, 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  card.position.set(0.05, 0.08, 0.2);
  card.rotation.set(-0.3, -0.6, 0);
  g.add(card);
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** Rugs, vents and latches. */
function buildTileDecals(grid: Grid): THREE.Group {
  const group = new THREE.Group();
  group.name = "decals";
  const ventMat = new THREE.MeshToonMaterial({ map: ventTexture(), gradientMap: toonGradient(), transparent: true });
  const tile = new THREE.PlaneGeometry(1, 1);
  const seen = new Set<string>();

  const add = (mat: THREE.Material, x: number, y: number, lift: number, size = 1): void => {
    const m = new THREE.Mesh(tile, mat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(size, size, 1);
    m.position.set(x + 0.5, lift, y + 0.5);
    m.receiveShadow = true;
    group.add(m);
  };

  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const ch = charAt(grid, x, y);
      const rug = surfaceColorAt(grid, x, y);
      if (rug) {
        if (!seen.has(x + "," + y)) group.add(buildRug(grid, x, y, rug, seen));
      } else if (ch === "V") {
        add(ventMat, x, y, 0.006, 0.8);
      } else if (ch === "l") {
        group.add(buildLatch(grid, x, y));
      }
    }
  }
  return group;
}

/**
 * One whole rug for the patch of same-coloured tiles around (x, y): drawn over the
 * patch's box (tiles in the box that aren't this rug are left see-through), with a
 * cream fringe on its two short ends. It lies below the light pools so they still show on it.
 */
function buildRug(grid: Grid, x: number, y: number, color: SurfaceColor, seen: Set<string>): THREE.Group {
  const tiles: Array<{ x: number; y: number }> = [];
  const todo = [{ x, y }];
  seen.add(x + "," + y);
  while (todo.length) {
    const t = todo.pop()!;
    tiles.push(t);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = t.x + dx, ny = t.y + dy, key = nx + "," + ny;
      if (!seen.has(key) && surfaceColorAt(grid, nx, ny) === color) { seen.add(key); todo.push({ x: nx, y: ny }); }
    }
  }
  const x0 = Math.min(...tiles.map((t) => t.x)), x1 = Math.max(...tiles.map((t) => t.x));
  const y0 = Math.min(...tiles.map((t) => t.y)), y1 = Math.max(...tiles.map((t) => t.y));
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const holes: Array<{ x: number; y: number }> = [];
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (surfaceColorAt(grid, tx, ty) !== color) holes.push({ x: tx - x0, y: ty - y0 });
  const g = new THREE.Group();
  g.name = "rug-" + color;
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshLambertMaterial({ map: rugTexture(RUG_COLORS[color], w, h, holes), alphaTest: holes.length ? 0.5 : 0 }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(x0 + w / 2, 0.006, y0 + h / 2);
  rug.receiveShadow = true;
  g.add(rug);
  // The fringe, on the ends of the long side (east and west for a square rug).
  const alongX = w >= h, len = alongX ? h : w, strands: THREE.BufferGeometry[] = [];
  for (let i = 0; i < Math.round(len * 14); i++) {
    const s = (i + 0.5) / 14;
    for (const end of [-1, 1]) {
      const geo = alongX ? new THREE.BoxGeometry(0.11, 0.004, 0.022) : new THREE.BoxGeometry(0.022, 0.004, 0.11);
      if (alongX) geo.translate(end < 0 ? x0 - 0.05 : x1 + 1.05, 0.004, y0 + s);
      else geo.translate(x0 + s, 0.004, end < 0 ? y0 - 0.05 : y1 + 1.05);
      strands.push(geo);
    }
  }
  const fringe = new THREE.Mesh(mergeGeometries(strands), flat(PALETTE.paper));
  fringe.receiveShadow = true;
  g.add(fringe);
  return g;
}

/** Furniture for a B or T group, from its name in the level's props. */
function buildGroup(group: TileGroup, level: LevelDef): THREE.Group {
  const name = level.props[group.key];
  const hide = group.kind === "T";
  const isRect = group.tiles.length === group.w * group.h;
  if (isRect) return buildFurniturePiece(name, { x: group.x, y: group.y, w: group.w, h: group.h }, hide);
  // Odd shapes (Level 3's counter with the flour sacks touching it, Level 7's bed frame): split into
  // rectangles. The biggest gets the named builder, the rest get "<name>_extra" (or a plain crate/table).
  const out = new THREE.Group();
  out.name = name ?? "furniture";
  const rects = splitIntoRects(group.tiles).sort((a, b) => b.w * b.h - a.w * a.h);
  rects.forEach((r, i) => out.add(buildFurniturePiece(name ? (i === 0 ? name : name + "_extra") : undefined, r, hide)));
  return out;
}

type Rect = { x: number; y: number; w: number; h: number };

/** Cover a set of tiles with rectangles: runs along each row, merged downward while the runs match. */
function splitIntoRects(tiles: readonly { x: number; y: number }[]): Rect[] {
  const rows = new Map<number, number[]>();
  for (const t of tiles) rows.set(t.y, [...(rows.get(t.y) ?? []), t.x]);
  const out: Rect[] = [];
  let open = new Map<string, Rect>();
  for (const y of [...rows.keys()].sort((a, b) => a - b)) {
    const xs = rows.get(y)!.sort((a, b) => a - b);
    const next = new Map<string, Rect>();
    for (let i = 0; i < xs.length;) {
      let j = i;
      while (j + 1 < xs.length && xs[j + 1] === xs[j] + 1) j++;
      const key = xs[i] + "-" + xs[j];
      const prev = open.get(key);
      if (prev && prev.y + prev.h === y) { prev.h++; next.set(key, prev); open.delete(key); }
      else next.set(key, { x: xs[i], y, w: xs[j] - xs[i] + 1, h: 1 });
      i = j + 1;
    }
    out.push(...open.values());
    open = next;
  }
  out.push(...open.values());
  return out;
}

/**
 * Squeaky floorboards (~): pale, loose planks that sit a little proud of the
 * floor, with dark gaps and nail heads, so you can spot them from anywhere.
 */
function buildSqueakyPlanks(grid: Grid): THREE.Group {
  const g = new THREE.Group();
  g.name = "squeaky-boards";
  const plank = new THREE.BoxGeometry(0.97, 0.035, 0.225);
  const pale = woodMaterial("pine");
  const gap = new THREE.PlaneGeometry(1, 1);
  const gapMat = plainMaterial(0x1a110b, 1);
  const nail = new THREE.CylinderGeometry(0.018, 0.018, 0.01, 6);
  const nailMat = metalMaterial();
  let k = 0;
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (charAt(grid, x, y) !== "~") continue;
      const under = new THREE.Mesh(gap, gapMat);
      under.rotation.x = -Math.PI / 2;
      under.position.set(x + 0.5, 0.003, y + 0.5);
      g.add(under);
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(plank, pale);
        const lift = 0.02 + ((k + i) % 3) * 0.008;
        m.position.set(x + 0.5, lift, y + 0.125 + i * 0.25);
        m.rotation.set(((k * 7 + i * 3) % 5 - 2) * 0.02, 0, ((k + i) % 2 ? 1 : -1) * 0.03);
        m.receiveShadow = true;
        m.castShadow = true;
        g.add(m);
        for (const sx of [-0.42, 0.42]) {
          const n = new THREE.Mesh(nail, nailMat);
          n.position.set(x + 0.5 + sx, lift + 0.02, y + 0.125 + i * 0.25);
          g.add(n);
        }
      }
      k++;
    }
  }
  return g;
}

/**
 * The way out: for each run of E tiles on the outer wall, a door frame with a
 * glowing cat flap, warm light spilling across the floor, and a doormat with
 * an arrow pointing out.
 */
function buildExits(grid: Grid): THREE.Group {
  const g = new THREE.Group();
  g.name = "exits";
  const seen = new Set<string>();
  for (const e of grid.exits) {
    if (seen.has(`${e.x},${e.y}`)) continue;
    // Collect this run of E tiles along the border.
    const run = grid.exits.filter((o) => (o.x === e.x && Math.abs(o.y - e.y) <= 2) || (o.y === e.y && Math.abs(o.x - e.x) <= 2));
    for (const o of run) seen.add(`${o.x},${o.y}`);
    const vertical = run.every((o) => o.x === e.x);
    const minX = Math.min(...run.map((o) => o.x)), maxX = Math.max(...run.map((o) => o.x)) + 1;
    const minY = Math.min(...run.map((o) => o.y)), maxY = Math.max(...run.map((o) => o.y)) + 1;
    const cx = (minX + maxX) / 2, cz = (minY + maxY) / 2;
    // Which way is "out": toward the nearest edge of the map.
    let out = new THREE.Vector2(0, 0);
    if (vertical) out = new THREE.Vector2(e.x === 0 ? -1 : 1, 0);
    else out = new THREE.Vector2(0, e.y === 0 ? -1 : 1);
    const len = vertical ? maxY - minY : maxX - minX;

    const exit = new THREE.Group();
    exit.position.set(cx, 0, cz);
    exit.rotation.y = Math.atan2(out.x, out.y); // local +Z points out of the room
    // Door frame and the outside door, with the cat flap opening glowing warm.
    const wood = woodMaterial("walnut");
    const frameH = e.y === grid.height - 1 ? SOUTH_WALL_HEIGHT : 2.6;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, frameH, 0.3), wood);
      post.position.set(side * (len / 2 + 0.02), frameH / 2, 0.3);
      post.castShadow = true;
      exit.add(post);
    }
    if (frameH > 1) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.14, 0.3), wood);
      lintel.position.set(0, frameH, 0.3);
      exit.add(lintel);
      const door = new THREE.Mesh(new THREE.BoxGeometry(len, frameH - 0.62, 0.08), woodMaterial("painted"));
      door.position.set(0, 0.62 + (frameH - 0.62) / 2, 0.45);
      door.castShadow = true;
      exit.add(door);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), metalMaterial());
      knob.position.set(len * 0.35, 1.2, 0.38);
      exit.add(knob);
    }
    // The opening itself: a warm glow, like a light left on outside.
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.92, 0.6), glowMaterial(0xffc27a));
    glow.position.set(0, 0.3, 0.49);
    glow.rotation.y = Math.PI;
    exit.add(glow);
    const flapLight = new THREE.PointLight(0xffb66b, 3, 3.5, 1.5);
    flapLight.position.set(0, 0.4, 0.2);
    exit.add(flapLight);
    // Light spilling onto the floor.
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(len + 0.6, 2.2), new THREE.MeshBasicMaterial({
      color: 0xffb66b, map: spillTexture(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0, 0.008, -0.6);
    spill.renderOrder = 1;
    exit.add(spill);
    // A doormat just inside, with a gold arrow pointing out.
    // On the exit tiles themselves, so it never covers a squeaky board.
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.95, 0.9), new THREE.MeshLambertMaterial({ map: doormatTexture() }));
    mat.rotation.set(-Math.PI / 2, 0, Math.PI); // the arrow (texture "up") points out of the room
    mat.position.set(0, 0.012, -0.05);
    mat.receiveShadow = true;
    exit.add(mat);
    g.add(exit);
  }
  return g;
}

let spillTex: THREE.CanvasTexture | null = null;
function spillTexture(): THREE.CanvasTexture {
  if (!spillTex) {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 128, 0, 0);
    grad.addColorStop(0, "rgba(255,255,255,0.9)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 128);
    spillTex = new THREE.CanvasTexture(c);
  }
  return spillTex;
}

let matTex: THREE.CanvasTexture | null = null;
function doormatTexture(): THREE.CanvasTexture {
  if (!matTex) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#7a5432";
    g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(40,25,10,0.25)" : "rgba(200,160,110,0.2)";
      g.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
    }
    g.strokeStyle = "#3b2516";
    g.lineWidth = 6;
    g.strokeRect(8, 8, 240, 112);
    // Arrow pointing toward the door (up in texture space = out of the room).
    g.fillStyle = "#e8b923";
    g.beginPath();
    g.moveTo(128, 18); g.lineTo(168, 62); g.lineTo(144, 62); g.lineTo(144, 108);
    g.lineTo(112, 108); g.lineTo(112, 62); g.lineTo(88, 62); g.closePath();
    g.fill();
    matTex = new THREE.CanvasTexture(c);
    matTex.colorSpace = THREE.SRGBColorSpace;
  }
  return matTex;
}

const DOOR_HEIGHT = 2.4;
const DOOR_THICK = 0.14;
/** How fast a door swings open (fraction per second). */
const DOOR_SWING = 2.5;

/**
 * A locked door: one wooden panel across its D tiles, hinged at one end. It
 * swings open when the server says so, and stays open.
 */
export class DoorView {
  readonly root = new THREE.Group();
  private readonly pivot = new THREE.Group();
  private openness = 0;
  private target = 0;
  /** Centre of the door, for the lock-pick ring. */
  readonly centre: THREE.Vector3;

  constructor(grid: Grid, door: DoorDef) {
    const xs = door.tiles.map((t) => t.x), ys = door.tiles.map((t) => t.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs) + 1, minY = Math.min(...ys), maxY = Math.max(...ys) + 1;
    // A door over several tiles spans them (Level 5's porch door stands in open floor). A one-tile
    // door spans Z if its wall runs north-south (walls above and below).
    const first = door.tiles[0];
    const tall = maxY - minY, wide = maxX - minX;
    const spansZ = tall !== wide ? tall > wide : charAt(grid, first.x, minY - 1) === "#" || charAt(grid, first.x, maxY) === "#";
    const length = spansZ ? maxY - minY : maxX - minX;
    const geo = new RoundedBoxGeometry(spansZ ? DOOR_THICK : length - 0.04, DOOR_HEIGHT, spansZ ? length - 0.04 : DOOR_THICK, 2, 0.03);
    const panel = toonMesh(geo, PALETTE.darkWood);
    // Hinge at the low end; the panel hangs off it.
    if (spansZ) {
      this.pivot.position.set((minX + maxX) / 2, 0, minY);
      panel.position.set(0, DOOR_HEIGHT / 2, length / 2);
    } else {
      this.pivot.position.set(minX, 0, (minY + maxY) / 2);
      panel.position.set(length / 2, DOOR_HEIGHT / 2, 0);
    }
    const knob = toonMesh(new THREE.SphereGeometry(0.06, 10, 8), PALETTE.gold);
    knob.position.set(spansZ ? DOOR_THICK : length * 0.4, -0.25, spansZ ? length * 0.4 : DOOR_THICK);
    panel.add(knob);
    this.pivot.add(panel);
    this.root.add(this.pivot);
    this.root.name = door.id;
    this.centre = new THREE.Vector3((minX + maxX) / 2, DOOR_HEIGHT + 0.3, (minY + maxY) / 2);
  }

  setOpen(open: boolean): void {
    this.target = open ? 1 : 0;
  }

  update(dt: number): void {
    if (this.openness === this.target) return;
    const step = DOOR_SWING * dt;
    this.openness = this.target > this.openness ? Math.min(this.target, this.openness + step) : Math.max(this.target, this.openness - step);
    // Ease out, swinging 100° away from the camera.
    const k = 1 - (1 - this.openness) * (1 - this.openness);
    this.pivot.rotation.y = -k * (100 * Math.PI) / 180;
  }
}

/** A small gold hook on the latch tile, on the side next to its door. */
function buildLatch(grid: Grid, x: number, y: number): THREE.Group {
  const g = new THREE.Group();
  const hook = toonMesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12, Math.PI * 1.4), PALETTE.gold);
  const post = toonMesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), PALETTE.gold);
  post.position.y = 0.15;
  hook.position.y = 0.32;
  g.add(post, hook);
  let dx = 0, dz = 0;
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (charAt(grid, x + ax, y + az) === "D") { dx = ax; dz = az; }
  }
  g.position.set(x + 0.5 + dx * 0.38, 0, y + 0.5 + dz * 0.38);
  return g;
}

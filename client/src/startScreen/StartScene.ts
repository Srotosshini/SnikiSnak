// The sleeping-cat start screen as one live Three.js diorama (Start Screen
// Brief, Section 2): a round pink cushion on a warm wooden floor, Sir Crumbs
// curled asleep on it, Queen Corvina on his head, and the three smugglers
// holding their menu signs. A glowing "Midnight Sneaky Snacks" LED sign hangs
// on the back wall; a floor lamp, a moon window and a plant sit dimly around it. It attaches to the game's Renderer the same way
// the rooftop does, and takes over the camera while it's shown.

import * as THREE from "three";
import type { Renderer } from "../render/Renderer";
import { line } from "../content/script";
import { CAMERA, COLORS, IDLE, LAYOUT, LIGHTS } from "./startScreenConfig";
import { Idle } from "./idle";
import { Interactions } from "./interactions";
import { Moments } from "./moments";
import { StartSounds } from "./sounds";
import { reducedMotion } from "./motion";
import { buildCat, type CatModel } from "../game/models/cat";
import { buildCrow, type CrowModel } from "../game/models/crow";
import { buildLedSign, type LedSignModel } from "../game/models/ledSign";
import { buildPip, type SmugglerModel } from "../game/models/pip";
import { buildMochi } from "../game/models/mochi";
import { buildKiwi } from "../game/models/kiwi";
import { buildSign, type SignModel } from "../game/models/sign";
import { ball, cuteMat, outline, part } from "../game/models/cuteFace";

/** The riders don't cast shadows: on the cat's back they read as dark scribbles. */
function noShadows(o: THREE.Object3D): void {
  o.traverse((m) => { m.castShadow = false; });
}

export type ButtonId = "host" | "join" | "settings";

export interface Rider { id: ButtonId; model: SmugglerModel; sign: SignModel; anchor: THREE.Group }

export class StartScene {
  readonly root = new THREE.Group();
  readonly cat: CatModel;
  readonly crow: CrowModel;
  readonly wallSign: LedSignModel;
  readonly riders: Record<ButtonId, Rider>;
  private attachedTo: Renderer | null = null;
  private savedBackground: THREE.Color | THREE.Texture | null = null;
  private savedFog: THREE.Fog | THREE.FogExp2 | null = null;
  private readonly look = new THREE.Vector3(...CAMERA.lookAt);
  readonly idle: Idle;
  readonly interactions: Interactions;
  readonly moments: Moments;
  readonly sounds = new StartSounds();
  private t = 0;

  constructor() {
    this.root.name = "startScene";
    this.root.add(this.lights(), this.floor(), this.cushion(), this.props());

    // Sir Crumbs on the cushion.
    this.cat = buildCat();
    this.cat.root.position.y = LAYOUT.cushionTop;
    this.root.add(this.cat.root);

    // Queen Corvina on his head.
    this.crow = buildCrow();
    const cp = LAYOUT.crow.position;
    this.crow.root.position.set(cp[0], LAYOUT.cushionTop + cp[1], cp[2]);
    this.crow.root.rotation.y = LAYOUT.crow.turn;
    this.crow.root.scale.setScalar(LAYOUT.riderScale);
    noShadows(this.crow.root);
    this.root.add(this.crow.root);
    // The LED sign on the back wall.
    this.wallSign = buildLedSign();
    this.wallSign.root.position.set(...LAYOUT.wallSign.centre);
    this.root.add(this.wallSign.root);

    // The three smugglers and their signs.
    const seat = (id: ButtonId, model: SmugglerModel, at: readonly [number, number, number], turn: number, word: string, tilt: number): Rider => {
      const anchor = new THREE.Group();
      anchor.position.set(at[0], LAYOUT.cushionTop + at[1], at[2]);
      anchor.rotation.y = turn;
      anchor.scale.setScalar(LAYOUT.riderScale);
      anchor.add(model.root);
      const sign = buildSign(word);
      sign.root.position.copy(model.hand.position);
      sign.root.rotation.set(0, -turn * 0.6, tilt);
      model.root.add(sign.root);
      noShadows(anchor);
      this.root.add(anchor);
      return { id, model, sign, anchor };
    };
    this.riders = {
      host: seat("host", buildPip(), LAYOUT.pip.position, LAYOUT.pip.turn, line("start_sign_host").text, 0.05),
      join: seat("join", buildMochi(), LAYOUT.mochi.position, LAYOUT.mochi.turn, line("start_sign_join").text, -0.06),
      settings: seat("settings", buildKiwi(), LAYOUT.kiwi.position, LAYOUT.kiwi.turn, line("start_sign_settings").text, 0.07),
    };
    this.idle = new Idle(this);
    this.interactions = new Interactions(this);
    this.moments = new Moments(this);
    this.interactions.onFast = () => this.moments.shh();
  }

  /** Show the diorama and take over the camera. */
  attach(renderer: Renderer): void {
    if (this.attachedTo) return;
    this.attachedTo = renderer;
    this.savedBackground = renderer.scene.background as THREE.Color | null;
    this.savedFog = renderer.scene.fog;
    renderer.scene.background = new THREE.Color(COLORS.background);
    renderer.scene.fog = null;
    renderer.scene.add(this.root);
    renderer.setManualCamera((camera, dt) => this.update(camera, dt), { tilt: CAMERA.tilt, band: CAMERA.tiltBand });
    this.interactions.bind(renderer.renderer.domElement);
    this.sounds.start();
  }

  detach(): void {
    const r = this.attachedTo;
    if (!r) return;
    r.setManualCamera(null);
    this.interactions.unbind();
    this.sounds.stop();
    r.scene.background = this.savedBackground;
    r.scene.fog = this.savedFog;
    this.root.removeFromParent();
    this.attachedTo = null;
  }

  /** Free the GPU memory (geometries, materials, textures). The scene can't be shown again after this. */
  dispose(): void {
    this.detach();
    const textures = new Set<THREE.Texture>();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) textures.add(v);
        mat.dispose();
      }
    });
    textures.forEach((t) => t.dispose());
  }

  private update(camera: THREE.PerspectiveCamera, dt: number): void {
    this.t += dt;
    this.idle.update(dt);
    // On narrow windows, back the camera off so the cat, the Crow and all three signs stay in view.
    const aspect = camera.aspect || 1;
    const back = Math.min(CAMERA.maxBackOff, Math.max(1, CAMERA.minAspect / aspect));
    const [px, py, pz] = CAMERA.position;
    // A very slow sway, side to side (none when the player asks for reduced motion).
    const still = reducedMotion();
    const sway = still ? 0 : THREE.MathUtils.degToRad(IDLE.camera.swayDegrees) * Math.sin((this.t / IDLE.camera.swayPeriod) * Math.PI * 2);
    const dz = (pz - this.look.z) * back;
    // And a gentle lean toward the mouse (parallax).
    const lean = this.interactions.lean, p = still ? 0 : CAMERA.parallax * dz;
    camera.position.set(px + Math.sin(sway) * dz + lean.x * p, this.look.y + (py - this.look.y) * back + lean.y * p, this.look.z + Math.cos(sway) * dz);
    camera.lookAt(this.look);
    if (camera.fov !== CAMERA.fov) { camera.fov = CAMERA.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    // Hover and click reactions go on top of the idle motions.
    this.interactions.update(dt, camera);
    // The scripted moments ("Shhh!", the exit, Kiwi's hop) go on top of everything.
    this.moments.update(dt);
  }

  // ---------------------------------------------------------------------------
  // Set pieces
  // ---------------------------------------------------------------------------

  private lights(): THREE.Group {
    const g = new THREE.Group();
    const H = LIGHTS.hemi;
    g.add(new THREE.HemisphereLight(H.sky, H.ground, H.intensity));
    const K = LIGHTS.key;
    const key = new THREE.DirectionalLight(K.color, K.intensity);
    key.position.set(...K.position);
    key.castShadow = true;
    key.shadow.mapSize.set(K.shadowMap, K.shadowMap);
    const cam = key.shadow.camera;
    cam.left = -4; cam.right = 4; cam.top = 4; cam.bottom = -4; cam.near = 1; cam.far = 20;
    key.shadow.bias = -0.0008;
    key.shadow.radius = 4;
    g.add(key);
    const M = LIGHTS.moon;
    const moon = new THREE.DirectionalLight(M.color, M.intensity);
    moon.position.set(...M.position);
    g.add(moon);
    return g;
  }

  /** Warm wood in the middle, fading to dark at the edges (vertex colours, not a texture). */
  private floor(): THREE.Group {
    const g = new THREE.Group();
    const { width, depth } = LAYOUT.floor;
    const geo = new THREE.PlaneGeometry(width, depth, 24, 16);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const wood = new THREE.Color(COLORS.floorWood), edge = new THREE.Color(COLORS.floorEdge), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const d = Math.hypot(pos.getX(i) / (width / 2), pos.getZ(i) / (depth / 2));
      c.copy(wood).lerp(edge, Math.min(1, Math.max(0, (d - 0.35) / 0.65)));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const floor = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    floor.receiveShadow = true;
    g.add(floor);
    // Faint plank lines.
    const lineMat = new THREE.MeshBasicMaterial({ color: COLORS.floorEdge, transparent: true, opacity: 0.25, depthWrite: false });
    for (let z = -depth / 2 + 0.6; z < depth / 2; z += 0.6) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.8, 0.015), lineMat);
      l.rotation.x = -Math.PI / 2;
      l.position.set(0, 0.002, z);
      g.add(l);
    }
    // The warm pool of lamp light under the cushion.
    const P = LIGHTS.pool;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
    const pool = new THREE.Mesh(new THREE.CircleGeometry(P.radius, 32), new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas), color: P.color, transparent: true, opacity: P.opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.005;
    g.add(pool);
    return g;
  }

  /** A squashed low-poly cushion with a darker rim and a button dimple. */
  private cushion(): THREE.Group {
    const g = new THREE.Group();
    const C = LAYOUT.cushion;
    const body = part(new THREE.CylinderGeometry(C.radius, C.radius * 0.96, C.height * 0.8, C.segments), COLORS.cushion, 0, C.height * 0.42, 0);
    g.add(body);
    const rim = part(new THREE.TorusGeometry(C.radius - 0.02, C.rimTube, 6, C.segments), COLORS.cushionRim, 0, C.height * 0.8, 0);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    const puff = part(ball(), COLORS.cushion, 0, C.height * 0.82, 0, C.radius * 0.97, 0.1, C.radius * 0.97);
    g.add(puff);
    const dimple = part(ball(0.07), COLORS.cushionRim, 0.0, C.height * 0.93, 1.9, 1, 0.3, 1);
    g.add(dimple);
    outline(g);
    return g;
  }

  /** Dim background pieces: a floor lamp, a window with a big soft moon, a tiny plant. */
  private props(): THREE.Group {
    const g = new THREE.Group();
    const P = COLORS.props;
    const L = LAYOUT.props;
    // Floor lamp.
    const lamp = new THREE.Group();
    lamp.position.set(...L.lamp);
    lamp.add(part(new THREE.CylinderGeometry(0.28, 0.32, 0.06, 10), P.lampPole, 0, 0.03, 0));
    lamp.add(part(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6), P.lampPole, 0, 1.3, 0));
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 0.55, 10, 1, true), new THREE.MeshBasicMaterial({ color: P.lampShade, side: THREE.DoubleSide }));
    shade.position.y = 2.65;
    lamp.add(shade);
    const bulb = new THREE.Mesh(ball(0.12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    bulb.position.y = 2.5;
    lamp.add(bulb);
    g.add(lamp);
    // Window with the moon.
    const win = new THREE.Group();
    win.position.set(...L.window);
    const night = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.0), new THREE.MeshBasicMaterial({ color: 0x1b1733 }));
    win.add(night);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(L.moonRadius, 24), new THREE.MeshBasicMaterial({ color: P.moon }));
    moon.position.set(0.25, 0.3, 0.01);
    win.add(moon);
    const frame = cuteMat(P.windowFrame);
    const bar = (w: number, h: number, x: number, y: number): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), frame);
      m.position.set(x, y, 0.04);
      win.add(m);
    };
    bar(1.95, 0.1, 0, 1.0); bar(1.95, 0.1, 0, -1.0); bar(0.1, 2.1, -0.95, 0); bar(0.1, 2.1, 0.95, 0);
    bar(1.9, 0.05, 0, 0); bar(0.05, 2.0, 0, 0);
    g.add(win);
    // A tiny plant.
    const plant = new THREE.Group();
    plant.position.set(...L.plant);
    plant.add(part(new THREE.CylinderGeometry(0.17, 0.13, 0.28, 8), P.pot, 0, 0.14, 0));
    for (const [x, z, r] of [[0, 0, 0], [0.09, 0.03, 0.6], [-0.08, 0.02, -0.6]]) {
      const leaf = part(ball(), P.plant, x, 0.42, z, 0.07, 0.17, 0.05);
      leaf.rotation.z = r;
      plant.add(leaf);
    }
    outline(plant);
    g.add(plant);
    return g;
  }
}

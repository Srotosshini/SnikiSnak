// Every number for the sleeping-cat start screen (the Start Screen Brief):
// positions, sizes, timings and colours, so it can be tuned without touching logic.
// World units; the cat is centred at the origin and the camera looks from +Z.

export const COLORS = {
  background: 0x2a2140,
  floorWood: 0x8a5a3b,
  floorEdge: 0x3a2a2a,
  cushion: 0xe8a0a8,
  cushionRim: 0xd98a94,
  outline: 0x4a3226,
  blush: 0xf4a3a8,
  eye: 0x241a22,
  highlight: 0xffffff,
  cat: { orange: 0xf0a35b, belly: 0xfbe3c4, stripes: 0xd9803a, pink: 0xf4a3a8, collar: 0xc94f5a, bell: 0xf2c14e },
  crow: { black: 0x2e2a3d, sheen: 0x6b5b95, beak: 0xf2c14e, cape: 0xc94f5a, crown: 0xf2c14e },
  kiwi: { green: 0x8fd17a, belly: 0xf4f1c9 },
  mochi: { cream: 0xf6d8a8, white: 0xfff7ec, pink: 0xf4a3a8 },
  pip: { grey: 0xa3a8b4, mask: 0x3b3846, rings: 0x5d5a68, scarf: 0xc94f5a, scarfStripe: 0xfff6e0 },
  sign: { wood: 0xc98f5a, paper: 0xfff6e0, ink: 0x4a3226 },
  banner: { cloth: 0xfff6e0, ink: 0xc94f5a, pole: 0xc98f5a },
  props: { lampPole: 0x5a4036, lampShade: 0xffd9a8, moon: 0xfff1d6, windowFrame: 0x4a3640, plant: 0x7cc26b, pot: 0xc9805a },
} as const;

/** The 3-step toon gradient (shadow, mid, lit). */
export const TOON_STEPS = [0.55, 0.8, 1.0];
export const OUTLINE_THICKNESS = 0.02;
/** Low-poly segment counts: facets should show. */
export const SEGMENTS = { sphere: [10, 8] as const, cylinder: 9 };

export const CAMERA = {
  fov: 30,
  position: [0, 4.5, 9] as const,
  /** Raised from the brief's 0.8 so the cat fills the lower two-thirds and the banner fits above. */
  lookAt: [0, 1.15, 0] as const,
  /** Below this aspect ratio (narrow windows) the camera backs off so everything stays in view. */
  minAspect: 1.55,
  /** How far it may back off on very narrow (phone) windows, as a multiple of the normal distance. */
  maxBackOff: 2.4,
};

export const LIGHTS = {
  /** Brighter than the brief's 0.7: every other light is behind the cat, so its front needs the fill. */
  hemi: { sky: 0x9db4ff, ground: 0x3a2a2a, intensity: 1.05 },
  key: { color: 0xffcf99, intensity: 2.4, position: [4.5, 6, -2.5] as const, shadowMap: 1024 },
  moon: { color: 0xb8c8ff, intensity: 0.4, position: [-5, 4, -4] as const },
  pool: { radius: 3.8, color: 0xffcf99, opacity: 0.35 },
};

export const LAYOUT = {
  floor: { width: 12, depth: 8 },
  cushion: { radius: 2.6, height: 0.5, rimTube: 0.13, segments: 18 },
  /** Cushion top: everything on the cat sits relative to this height. */
  cushionTop: 0.5,
  cat: {
    /** Body: a sphere of radius 1 scaled into a loaf (3.2 long, 1.4 tall, 2 deep). */
    bodyScale: [1.6, 0.7, 1.0] as const,
    bodyCentre: [0.15, 0.68, -0.1] as const,
    headRadius: 0.75,
    headCentre: [-1.3, 0.82, 0.55] as const,
    /** The head turns a little toward the camera. */
    headTurn: 0.45,
    paws: [[-1.6, 0.13, 1.15], [-0.42, 0.13, 1.3]] as const,
    /** The tail curls round the front, ending where Kiwi sits. */
    tail: [[1.6, 0.25, -0.2], [1.95, 0.22, 0.45], [1.75, 0.2, 1.05], [1.25, 0.2, 1.42], [0.75, 0.22, 1.55]] as const,
    tailRadius: [0.2, 0.13] as const,
  },
  /** The riders are drawn bigger than the brief's heights so the signs read from the camera. */
  riderScale: 1.7,
  /** Where each rider sits (world space, on top of the cushion). */
  crow: { position: [-1.38, 1.55, 0.6] as const, turn: 0.35 },
  pip: { position: [1.32, 1.12, -0.15] as const, turn: -0.35 },
  mochi: { position: [-0.62, 0.02, 1.85] as const, turn: 0.1 },
  kiwi: { position: [0.72, 0.38, 1.58] as const, turn: -0.45 },
  /** The banner flies from a little pole held in the Crow's beak. */
  banner: { width: 1.75, height: 0.62, poleHeight: 0.62, centre: [0.05, 2.7, 0.55] as const, segments: [12, 2] as const },
  props: {
    lamp: [4.2, 0, -2.8] as const,
    window: [-3.6, 2.3, -3.9] as const,
    moonRadius: 0.75,
    plant: [3.1, 0, -2.2] as const,
  },
};

export const SIZES = {
  crow: 0.55,
  pip: 0.5,
  mochi: 0.35,
  kiwi: 0.3,
  sign: { width: 0.44, height: 0.22, stick: 0.32 },
};

/** Idle life (Brief, Section 4): every period in seconds, every range as [min, max]. */
export const IDLE = {
  breath: { period: 3.5, amount: 0.04, headShare: 0.5, tailShare: 0.2 },
  earTwitch: { every: [4, 8] as const, duration: 0.35, angle: 0.35 },
  tailFlick: { every: [6, 10] as const, duration: 0.7, angle: 0.45 },
  zees: { every: 2, life: 3.2, rise: 0.9, drift: 0.45, size: [0.3, 0.46] as const, offset: [0.3, 0.35, 0.45] as const },
  banner: { amplitude: 0.045, waves: 2.2, speed: 2.4 },
  crow: { every: [5, 9] as const, duration: 1.1 },
  bob: { period: 2, amount: 0.012 },
  blink: { every: [3, 6] as const, duration: 0.14 },
  pipCap: { every: [6, 11] as const, duration: 1.0, height: 0.22 },
  mochiCheeks: { period: 2.6, amount: 0.12 },
  kiwiEyes: { every: [1.5, 3.5] as const, range: 0.7 },
  kiwiWobble: { angle: 0.12, spring: 9, damping: 4 },
  camera: { swayDegrees: 0.4, swayPeriod: 8 },
};

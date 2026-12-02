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
  crow: {
    black: 0x2e2a3d, sheen: 0x6b5b95, beak: 0xf2c14e, cape: 0xa8324f, crown: 0xf2c14e,
    gem: 0xe0507a, gemBlue: 0x7fb4e8, pearl: 0xfff6e0, ermine: 0xfff7ec, ermineSpot: 0x2e2a3d,
  },
  kiwi: { green: 0x8fd17a, belly: 0xf4f1c9 },
  mochi: { cream: 0xf6d8a8, white: 0xfff7ec, pink: 0xf4a3a8 },
  pip: { grey: 0xa3a8b4, mask: 0x3b3846, rings: 0x5d5a68, scarf: 0xc94f5a, scarfStripe: 0xfff6e0 },
  sign: { wood: 0xc98f5a, paper: 0xfff6e0, ink: 0x4a3226 },
  /** The LED wall sign: each tube has a bright core and a coloured glow. */
  led: {
    lilacTube: 0xb08ae6, lilacCore: 0xf3eaff, pinkTube: 0xf06e9a, pinkCore: 0xffe8ef, skyTube: 0x79aee8, skyCore: 0xeaf4ff,
    halo: 0xe58ab8, plate: 0x8a7fb0, plateEdge: 0xc9bde8, string: 0x8a6a5a, hardware: 0x3a2f3f,
    /** The maker's name under the sign (cream, no glow). */
    byline: 0xfbf3ea,
  },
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
  /** Raised from the brief's 0.8 so the cat fills the lower two-thirds and the wall sign shows above. */
  lookAt: [0, 1.15, 0] as const,
  /** Below this aspect ratio (narrow windows) the camera backs off so everything stays in view. */
  minAspect: 1.55,
  /** How far it may back off on very narrow (phone) windows, as a multiple of the normal distance. */
  maxBackOff: 2.4,
  /** The camera leans this fraction of its distance toward the mouse (gentle parallax), easing at this rate. */
  parallax: 0.01,
  /** Tilt-shift blur strength (pixels at the screen edges): subtle, so the wall sign stays readable. */
  tilt: 1.2,
  /** Half-height of the sharp middle band: 0.25 blurs only the top and bottom 25% (Brief, Section 2). */
  tiltBand: 0.25,
  parallaxEase: 3,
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
    /** Big soft ears: cone radius and height, the pink inside (radius, height), how far apart
     *  (fraction of the head radius) and how far they lean out, so they poke out past the Queen. */
    ears: { radius: 0.36, height: 0.6, inner: [0.21, 0.4] as const, spread: 0.7, tilt: 0.55 },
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
  /** The "Midnight Sneaky Snacks" LED sign hanging on the back wall, above the cat. */
  wallSign: { centre: [-0.1, 2.5, -3.85] as const, width: 3.1, height: 1.42, hangHeight: 0.38, haloOpacity: 0.32, bylineWidth: 0.78, bylineGap: 0.16 },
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
  zees: { every: 2, life: 3.2, rise: 0.9, drift: 0.45, driftBias: 0.3, size: [0.3, 0.46] as const, offset: [0.3, 0.35, 0.45] as const },
  /** The LED sign hums: a slow gentle glow, and now and then a quick double flicker. */
  led: { period: 4.5, amount: 0.06, flickerEvery: [9, 16] as const, flickerDuration: 0.35 },
  crow: { every: [5, 9] as const, duration: 1.1 },
  bob: { period: 2, amount: 0.012 },
  blink: { every: [3, 6] as const, duration: 0.14 },
  pipCap: { every: [6, 11] as const, duration: 1.0, height: 0.22 },
  mochiCheeks: { period: 2.6, amount: 0.12 },
  kiwiEyes: { every: [1.5, 3.5] as const, range: 0.7 },
  kiwiWobble: { angle: 0.12, spring: 9, damping: 4 },
  camera: { swayDegrees: 0.4, swayPeriod: 8 },
};

/** Hovering a smuggler (Brief, Section 4, "Hover a button"). */
export const HOVER = {
  /** Invisible hit areas: the smuggler-and-sign box grown by this much on every side (rider units). */
  hitPad: 0.08,
  /** A 0.25 s ease-out-back pop up to 1.15x, standing up a little. */
  pop: { duration: 0.25, scale: 1.15, rise: 0.04 },
  /** Settling back down when the mouse leaves. */
  settle: 0.3,
  /** Waving the sign side to side: plus or minus 15 degrees at 2 waves a second. */
  wave: { degrees: 15, hz: 2 },
  /** How much the sign's paper label brightens. */
  labelGlow: 0.22,
  /** The warm glow ring under the hovered smuggler (rider units). */
  ring: { inner: 0.14, outer: 0.22, color: 0xffcf99, opacity: 0.38 },
  /** Character touches. */
  pip: { chest: 0.12, grin: 0.7 },
  mochi: { bounceHeight: 0.05, bounceHz: 2.6 },
  kiwi: { blushScale: 0.6, blushOpacity: 0.95 },
  /** The tiny hint under the sign: fades in after 0.6 s. Offset is in world units from the smuggler's feet. */
  hint: { delay: 0.6, fade: 0.2, height: 0.3, offset: [0, -0.1, 0.4] as const },
};

/** Clicking Sir Crumbs (Brief, Section 4, "Click the cat"). */
export const CLICK = {
  cooldown: 1,
  /** A 0.6 s body squash with a small side-to-side shimmy. */
  squash: { duration: 0.6, x: 1.05, y: 0.95, shimmy: 0.035, shimmyWaves: 3 },
  /** Everyone on him tilts about 8 degrees and settles on a spring. */
  wobble: { degrees: 8, spring: 140, damping: 7 },
  /** 2 or 3 hearts float up from his back, a little apart in time. */
  hearts: { count: [2, 3] as const, stagger: 0.12, life: 1.6, rise: 0.9, drift: 0.4, driftBias: 0.5, size: [0.3, 0.42] as const, spread: 0.7, forward: 1.0 },
};

/** Moving the mouse too fast: the "Shhh!" moment (Brief, Section 4). Times in seconds. */
export const SHH = {
  /** Cursor speed (px/s) that counts as too fast, how long it has to last, and the cooldown after. */
  speed: 2500,
  hold: 0.1,
  cooldown: 6,
  /** Speed is measured over the mouse samples from this long ago. */
  window: 0.06,
  eyeOpen: 0.15,
  stare: 1.2,
  eyeClose: 0.6,
  relax: 0.55,
  /** The soft glint on the opened eye. */
  glint: { size: 0.45, duration: 0.4, toward: 0.25 },
  /** The Queen leans forward this much (radians), taking this long. */
  crowLean: 0.32,
  leanTime: 0.2,
  /** Her bubble: height in world units, where it sits from her head, how fast it pops. */
  bubble: { height: 0.62, offset: [0.55, 0.42, 0.3] as const, pop: 0.18 },
  /** How grey Kiwi goes (0..1) and how fast. */
  grey: { amount: 0.9, fade: 0.15 },
  /** The little exhale squash when everyone relaxes. */
  exhale: 0.07,
};

/** Clicking Host or Join: the tiptoe exit (Brief, Section 4). */
export const EXIT = {
  /** The other two stand up. */
  standUp: 0.15,
  /** All three tiptoe off the cat in a line toward the front, one after another. */
  walk: 0.8,
  stagger: 0.09,
  steps: 4,
  stepHeight: 0.16,
  rock: 0.2,
  /** Where each one tiptoes to (world), in order host, join, settings: off the bottom of the screen. */
  to: { host: [0.15, 0, 3.7] as const, join: [-0.35, 0, 3.4] as const, settings: [0.6, 0, 3.55] as const },
  /** The Queen flaps up and away. */
  crow: { delay: 0.15, duration: 0.6, height: 2.8, drift: 0.4, flapHz: 8, flapAngle: 0.9 },
  /** When Sir Crumbs does his smug ear twitch (from the start). */
  earTwitchAt: 0.85,
  /** Then the screen fades to plum. */
  fade: 0.4,
};

/** Clicking Settings: Kiwi hops off the tail onto the floor (and back when the card closes). */
export const KIWI_HOP = { to: [1.95, 0, 2.95] as const, duration: 0.45, height: 0.6 };

/** Sound (Brief, Section 5): all made in code. Volumes are 0..1 before the Settings sliders. */
export const SOUND = {
  /** The music-box lullaby (3/4 time). */
  lullaby: { bpm: 66, volume: 0.2, fadeIn: 2.5 },
  /** The slow sleeping purr: a low rumble that swells with each breath (IDLE.breath.period). */
  purr: { volume: 0.07, rate: 23, lowpass: 170 },
  /** Petting him: a louder, happier purr. */
  happyPurr: { volume: 0.3, rate: 27, lowpass: 230, duration: 1 },
  /** Hover boops, pitched per smuggler (Hz): Pip lowest, Mochi highest. */
  boop: { host: 330, settings: 440, join: 587, volume: 0.13 },
  /** The music and purr drop to this during the "Shhh!", and take this long to come back. */
  duck: { to: 0.2, back: 1 },
  bell: { volume: 0.07 },
  whisper: { volume: 0.05 },
  mumble: { volume: 0.13 },
  /** The exit: three tiptoe taps (seconds from the click), then a wing flap. */
  taps: { volume: 0.16, at: [0.25, 0.45, 0.65] as const },
  flap: { volume: 0.14, at: 0.15, count: 5, every: 0.1 },
};

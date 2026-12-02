// all the start screen numbers, tweak here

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
    black: 0x37324a, sheen: 0x6b5b95, sheenLight: 0x8a79b8, beak: 0xf2c14e, cape: 0xa8324f, crown: 0xf2c14e,
    gem: 0xe0507a, gemBlue: 0x7fb4e8, pearl: 0xfff6e0, ermine: 0xfff7ec, ermineSpot: 0x2e2a3d,
  },
  kiwi: { green: 0x8fd17a, belly: 0xf4f1c9, shade: 0xcfdcc8, bag: 0x9a6240, flap: 0x74452c, button: 0xf2c14e },
  mochi: { cream: 0xf5cb8e, white: 0xfff7ec, pink: 0xf4a3a8, stripe: 0xd79a5c, bag: 0x5b7fd6, pocket: 0x7f9ee6, button: 0xf2c14e },
  pip: { grey: 0xbdb3b3, mask: 0x78676f, rings: 0x78676f, cream: 0xfff3e2, scarf: 0xd2525f },
  sign: { wood: 0xc98f5a, paper: 0xfff6e0, ink: 0x4a3226 },
  // the LED wall sign: each tube has a bright core and a coloured glow
  led: {
    lilacTube: 0xb08ae6, lilacCore: 0xf3eaff, pinkTube: 0xf06e9a, pinkCore: 0xffe8ef, skyTube: 0x79aee8, skyCore: 0xeaf4ff,
    halo: 0xe58ab8, plate: 0x8a7fb0, plateEdge: 0xc9bde8, string: 0x8a6a5a, hardware: 0x3a2f3f,
    // the maker's name under the sign (cream, no glow)
    byline: 0xfbf3ea,
  },
  props: { lampPole: 0x5a4036, lampShade: 0xffd9a8, moon: 0xfff1d6, windowFrame: 0x4a3640, plant: 0x7cc26b, pot: 0xc9805a },
} as const;

// the 3-step toon gradient (shadow, mid, lit)
export const TOON_STEPS = [0.55, 0.8, 1.0];
export const OUTLINE_THICKNESS = 0.02;
// low-poly segment counts: facets should show
export const SEGMENTS = { sphere: [10, 8] as const, cylinder: 9 };

export const CAMERA = {
  fov: 30,
  position: [0, 4.5, 9] as const,
  // raised from 0.8 so the cat fills the lower two-thirds and the wall sign shows above
  lookAt: [0, 1.15, 0] as const,
  // below this aspect ratio the camera backs off so everything stays in view
  minAspect: 1.55,
  // how far it may back off on very narrow (phone) windows, as a multiple of the normal distance
  maxBackOff: 2.4,
  // the camera leans this fraction of its distance toward the mouse, easing at this rate
  parallax: 0.01,
  // tilt-shift blur strength: subtle, so the wall sign stays readable
  tilt: 1.2,
  // half-height of the sharp middle band
  tiltBand: 0.25,
  parallaxEase: 3,
};

export const LIGHTS = {
  // brighter than 0.7
  hemi: { sky: 0x9db4ff, ground: 0x3a2a2a, intensity: 1.05 },
  key: { color: 0xffcf99, intensity: 2.4, position: [4.5, 6, -2.5] as const, shadowMap: 1024 },
  moon: { color: 0xb8c8ff, intensity: 0.4, position: [-5, 4, -4] as const },
  pool: { radius: 3.8, color: 0xffcf99, opacity: 0.35 },
};

export const LAYOUT = {
  floor: { width: 12, depth: 8 },
  cushion: { radius: 2.6, height: 0.5, rimTube: 0.13, segments: 18 },
  // cushion top: everything on the cat sits relative to this height
  cushionTop: 0.5,
  cat: {
    // half sizes of the body loaf, and how far both ends curl toward us
    bodyScale: [1.55, 0.78, 0.98] as const,
    bodyCentre: [0.25, 0.7, -0.2] as const,
    curl: 0.28,
    // where the stripes go along his back
    stripes: [0.24, 0.36, 0.48, 0.6, 0.72] as const,
    haunch: { at: [0.82, 0.46, 0.72] as const, size: [0.62, 0.5, 0.44] as const, foot: [0.2, 0.14, 1.0] as const },
    headRadius: 0.82,
    // ears: cone size, the pink inside, how far apart, how high, how far they lean out
    ears: { radius: 0.34, height: 0.66, inner: [0.21, 0.46] as const, spread: 0.64, up: 0.88, tilt: 0.42 },
    headCentre: [-1.25, 0.88, 0.5] as const,
    // the head turns a little toward the camera
    headTurn: 0.32,
    headTip: 0.16,
    paws: [[-1.42, 0.17, 1.25], [-0.86, 0.17, 1.12]] as const,
    collar: { radius: 0.56, at: [-0.82, 0.6, 0.26] as const, facing: [-1, 0.1, 0.45] as const, bell: [-0.42, 0.2, 0.95] as const },
    // the tail curls round the front, ending where Kiwi sits
    tail: [[1.55, 0.3, -0.1], [2.0, 0.26, 0.4], [1.85, 0.24, 1.05], [1.3, 0.24, 1.45], [0.72, 0.24, 1.55]] as const,
    tailRadius: [0.22, 0.18] as const,
  },
  // the riders are drawn bigger than heights so the signs read from the camera
  riderScale: 1.7,
  // where each rider sits (world space, on top of the cushion)
  crow: { position: [-1.3, 1.64, 0.48] as const, turn: 0.35 },
  pip: { position: [1.32, 1.2, -0.1] as const, turn: -0.35 },
  mochi: { position: [-0.66, 0.02, 1.95] as const, turn: 0.1 },
  kiwi: { position: [0.82, 0.42, 1.56] as const, turn: -0.45 },
  // the "Midnight Sneaky Snacks" LED sign hanging on the back wall, above the cat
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

// idle life: every period in seconds, every range as [min, max]
export const IDLE = {
  breath: { period: 3.5, amount: 0.04, headShare: 0.5, tailShare: 0.2 },
  earTwitch: { every: [4, 8] as const, duration: 0.35, angle: 0.35 },
  tailFlick: { every: [6, 10] as const, duration: 0.7, angle: 0.45 },
  zees: { every: 2, life: 3.2, rise: 0.9, drift: 0.45, driftBias: 0.3, size: [0.3, 0.46] as const, offset: [0.3, 0.35, 0.45] as const },
  // the LED sign hums: a slow gentle glow, and now and then a quick double flicker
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

// hovering a smuggler
export const HOVER = {
  // invisible hit areas
  hitPad: 0.08,
  // a 0.25 s ease-out-back pop up to 1.15x, standing up a little
  pop: { duration: 0.25, scale: 1.15, rise: 0.04 },
  // settling back down when the mouse leaves
  settle: 0.3,
  // waving the sign side to side: plus or minus 15 degrees at 2 waves a second
  wave: { degrees: 15, hz: 2 },
  // how much the sign's paper label brightens
  labelGlow: 0.22,
  // the warm glow ring under the hovered smuggler (rider units)
  ring: { inner: 0.14, outer: 0.22, color: 0xffcf99, opacity: 0.38 },
  // character touches
  pip: { chest: 0.12, grin: 0.7 },
  mochi: { bounceHeight: 0.05, bounceHz: 2.6 },
  kiwi: { blushScale: 0.6, blushOpacity: 0.95 },
  // the tiny hint under the sign: fades in after 0.6 s
  hint: { delay: 0.6, fade: 0.2, height: 0.3, offset: [0, -0.1, 0.4] as const },
};

// clicking Sir Crumbs
export const CLICK = {
  cooldown: 1,
  // a 0.6 s body squash with a small side-to-side shimmy
  squash: { duration: 0.6, x: 1.05, y: 0.95, shimmy: 0.035, shimmyWaves: 3 },
  // everyone on him tilts about 8 degrees and settles on a spring
  wobble: { degrees: 8, spring: 140, damping: 7 },
  // 2 or 3 hearts float up from his back, a little apart in time
  hearts: { count: [2, 3] as const, stagger: 0.12, life: 1.6, rise: 0.9, drift: 0.4, driftBias: 0.5, size: [0.3, 0.42] as const, spread: 0.7, forward: 1.0 },
};

// moving the mouse too fast: the "Shhh!" moment. Times in seconds
export const SHH = {
  // cursor speed (px/s) that counts as too fast, how long it has to last, and the cooldown after
  speed: 2500,
  hold: 0.1,
  cooldown: 6,
  // speed is measured over the mouse samples from this long ago
  window: 0.06,
  eyeOpen: 0.15,
  stare: 1.2,
  eyeClose: 0.6,
  relax: 0.55,
  // the soft glint on the opened eye
  glint: { size: 0.45, duration: 0.4, toward: 0.25 },
  // the Queen leans forward this much (radians), taking this long
  crowLean: 0.32,
  leanTime: 0.2,
  // her bubble: height in world units, where it sits from her head, how fast it pops
  bubble: { height: 0.62, offset: [0.55, 0.42, 0.3] as const, pop: 0.18 },
  // how grey Kiwi goes (0..1) and how fast
  grey: { amount: 0.9, fade: 0.15 },
  // the little exhale squash when everyone relaxes
  exhale: 0.07,
};

// clicking Host or Join: the tiptoe exit
export const EXIT = {
  // the other two stand up
  standUp: 0.15,
  // all three tiptoe off the cat in a line toward the front, one after another
  walk: 0.8,
  stagger: 0.09,
  steps: 4,
  stepHeight: 0.16,
  rock: 0.2,
  // where each one tiptoes to (world), in order host, join, settings
  to: { host: [0.15, 0, 3.7] as const, join: [-0.35, 0, 3.4] as const, settings: [0.6, 0, 3.55] as const },
  // the Queen flaps up and away
  crow: { delay: 0.15, duration: 0.6, height: 2.8, drift: 0.4, flapHz: 8, flapAngle: 0.9 },
  // when Sir Crumbs does his smug ear twitch (from the start)
  earTwitchAt: 0.85,
  // then the screen fades to plum
  fade: 0.4,
};

// clicking Settings: Kiwi hops off the tail onto the floor
export const KIWI_HOP = { to: [1.95, 0, 2.95] as const, duration: 0.45, height: 0.6 };

// sound: all made in code. Volumes are 0..1 before the Settings sliders
export const SOUND = {
  // the music-box lullaby (3/4 time)
  lullaby: { bpm: 66, volume: 0.2, fadeIn: 2.5 },
  // the slow sleeping purr: a low rumble that swells with each breath
  purr: { volume: 0.07, rate: 23, lowpass: 170 },
  // petting him: a louder, happier purr
  happyPurr: { volume: 0.3, rate: 27, lowpass: 230, duration: 1 },
  // hover boops, pitched per smuggler (Hz): Pip lowest, Mochi highest
  boop: { host: 330, settings: 440, join: 587, volume: 0.13 },
  // the music and purr drop to this during the "Shhh!", and take this long to come back
  duck: { to: 0.2, back: 1 },
  bell: { volume: 0.07 },
  whisper: { volume: 0.05 },
  mumble: { volume: 0.13 },
  // the exit: three tiptoe taps (seconds from the click), then a wing flap
  taps: { volume: 0.16, at: [0.25, 0.45, 0.65] as const },
  flap: { volume: 0.14, at: 0.15, count: 5, every: 0.1 },
};

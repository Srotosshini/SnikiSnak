// The start screen's sounds (Start Screen Brief, Section 5), all made in code
// with the Web Audio API, like the rest of the game's audio. Nothing is
// downloaded.
//
//   always         a soft music-box lullaby (an original tune in 3/4) and a slow
//                  sleeping purr that swells with each of Sir Crumbs' breaths
//   hover          a tiny "boop", pitched per smuggler (Pip lowest, Mochi highest)
//   pat the cat    a louder, happier purr
//   "Shhh!"        the collar bell, the Queen's whispered "Shhh!" (her blip
//                  voice), then a sleepy mumble; the music dips to 20% meanwhile
//   start          three tiptoe taps, then a wing flap
//
// Browsers keep sound off until the first click or key press, so the lullaby
// starts as soon as the sound wakes up, and one-shots before then are skipped.

import { audio } from "../audio";
import { audioBus } from "../audio/AudioBus";
import { IDLE, SOUND } from "./startScreenConfig";
import type { ButtonId } from "./StartScene";

const midi = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

/** The lullaby, in F major, 8 bars of 3/4: melody notes as [MIDI note, beats]. */
const MELODY: Array<[number, number]> = [
  [69, 1], [72, 1], [69, 1], [67, 2], [65, 1], [70, 1], [69, 1], [67, 1], [64, 3],
  [65, 1], [69, 1], [72, 1], [74, 2], [72, 1], [70, 1], [67, 1], [64, 1], [65, 3],
];
/** One chord per bar: the root (MIDI) and the two notes above it. */
const CHORDS: Array<[number, number, number]> = [
  [53, 57, 60], [48, 55, 64], [46, 53, 62], [48, 55, 64], [53, 57, 60], [46, 53, 62], [48, 55, 64], [53, 57, 60],
];
const BEATS = 24;

export class StartSounds {
  private readonly bus = audioBus();
  private readonly ctx = this.bus.ctx;
  /** The lullaby and the sleeping purr each go through one of these, so they can be dipped and faded. */
  private readonly musicBed: GainNode;
  private readonly purrBed: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private readonly melody: Array<{ beat: number; note: number }> = [];
  private timer = 0;
  private nextTime = 0;
  private beat = 0;
  private playing = false;
  private stopped = false;
  private loops: AudioScheduledSourceNode[] = [];

  constructor() {
    this.musicBed = this.ctx.createGain();
    this.musicBed.connect(this.bus.bus("music"));
    this.purrBed = this.ctx.createGain();
    this.purrBed.connect(this.bus.bus("sfx"));
    let b = 0;
    for (const [note, len] of MELODY) { this.melody.push({ beat: b, note }); b += len; }
  }

  private get awake(): boolean {
    return this.ctx.state === "running" && !this.stopped;
  }

  /** Start the lullaby and the purr now, or as soon as the sound wakes up. */
  start(): void {
    if (this.ctx.state === "running") this.begin();
    else this.ctx.addEventListener("statechange", this.onState);
  }

  private readonly onState = (): void => {
    if (this.ctx.state !== "running") return;
    this.ctx.removeEventListener("statechange", this.onState);
    this.begin();
  };

  private begin(): void {
    if (this.playing || this.stopped) return;
    this.playing = true;
    const now = this.ctx.currentTime;
    for (const bed of [this.musicBed, this.purrBed]) {
      bed.gain.setValueAtTime(0, now);
      bed.gain.linearRampToValueAtTime(1, now + SOUND.lullaby.fadeIn);
    }
    this.nextTime = now + 0.3;
    this.beat = 0;
    this.timer = window.setInterval(() => this.schedule(), 50);
    this.startPurr();
  }

  /** Fade everything out and stop for good. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.ctx.removeEventListener("statechange", this.onState);
    window.clearInterval(this.timer);
    const now = this.ctx.currentTime;
    for (const bed of [this.musicBed, this.purrBed]) {
      bed.gain.cancelScheduledValues(now);
      bed.gain.setTargetAtTime(0, now, 0.15);
    }
    const loops = this.loops;
    window.setTimeout(() => {
      for (const n of loops) { try { n.stop(); } catch { /* already stopped */ } }
      this.musicBed.disconnect();
      this.purrBed.disconnect();
    }, 1500);
  }

  /** The "Shhh!" moment: the music and the purr dip to 20%, then come back over about a second. */
  duck(on: boolean): void {
    if (!this.playing || this.stopped) return;
    const now = this.ctx.currentTime;
    for (const bed of [this.musicBed, this.purrBed]) {
      bed.gain.cancelScheduledValues(now);
      bed.gain.setTargetAtTime(on ? SOUND.duck.to : 1, now, on ? 0.05 : SOUND.duck.back / 3);
    }
  }

  // ---------------------------------------------------------------------------
  // The lullaby

  private schedule(): void {
    const beatLen = 60 / SOUND.lullaby.bpm;
    while (this.nextTime < this.ctx.currentTime + 0.2) {
      this.playBeat(this.beat % BEATS, this.nextTime);
      this.nextTime += beatLen;
      this.beat++;
    }
  }

  private playBeat(beat: number, t: number): void {
    const out = this.musicBed, V = SOUND.lullaby.volume;
    for (const m of this.melody) if (m.beat === beat) this.tine(out, midi(m.note), t, V, 1.8);
    // A soft broken chord underneath: the root on beat 1, the other two notes on beats 2 and 3.
    const [root, a, b] = CHORDS[Math.floor(beat / 3)];
    const inBar = beat % 3;
    if (inBar === 0) this.tine(out, midi(root), t, V * 0.55, 2.4);
    else this.tine(out, midi(inBar === 1 ? a : b), t, V * 0.3, 1.2);
  }

  /** One music-box tine: a bright pluck that rings and fades, with two quiet overtones. */
  private tine(out: AudioNode, freq: number, t: number, gain: number, len: number): void {
    for (const [mult, g] of [[1, 1], [2, 0.22], [3.01, 0.07]] as const) {
      const osc = this.ctx.createOscillator();
      osc.frequency.value = freq * mult;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(gain * g, t + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, t + len / mult);
      osc.connect(env).connect(out);
      osc.start(t);
      osc.stop(t + len / mult + 0.05);
    }
  }

  // ---------------------------------------------------------------------------
  // Purrs

  private noise(): AudioBuffer {
    if (!this.noiseBuf) {
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuf;
  }

  /** A purr: low rumbling noise, pulsing `rate` times a second. Returns its parts and its output. */
  private purrVoice(rate: number, lowpass: number, out: AudioNode): { nodes: AudioScheduledSourceNode[]; level: GainNode } {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise();
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    const pulse = ctx.createGain();
    pulse.gain.value = 0.5;
    const am = ctx.createOscillator();
    am.frequency.value = rate;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    am.connect(depth).connect(pulse.gain);
    const level = ctx.createGain();
    src.connect(filter).connect(pulse).connect(level).connect(out);
    return { nodes: [src, am], level };
  }

  /** The slow sleeping purr, swelling with each breath. */
  private startPurr(): void {
    const P = SOUND.purr, ctx = this.ctx;
    const { nodes, level } = this.purrVoice(P.rate, P.lowpass, this.purrBed);
    level.gain.value = P.volume * 0.6;
    const breath = ctx.createOscillator();
    breath.frequency.value = 1 / IDLE.breath.period;
    const swell = ctx.createGain();
    swell.gain.value = P.volume * 0.4;
    breath.connect(swell).connect(level.gain);
    for (const n of [...nodes, breath]) n.start();
    this.loops.push(...nodes, breath);
  }

  /** Petting him: a louder, happier purr for a second. */
  happyPurr(): void {
    if (!this.awake) return;
    const H = SOUND.happyPurr, t = this.ctx.currentTime;
    const { nodes, level } = this.purrVoice(H.rate, H.lowpass, this.bus.bus("sfx"));
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(H.volume, t + 0.12);
    level.gain.setValueAtTime(H.volume, t + H.duration * 0.6);
    level.gain.linearRampToValueAtTime(0, t + H.duration);
    for (const n of nodes) { n.start(t); n.stop(t + H.duration + 0.05); }
  }

  // ---------------------------------------------------------------------------
  // Little one-shots

  /** A falling tone with a soft attack. */
  private tone(out: AudioNode, t: number, o: { from: number; to?: number; dur: number; gain: number; type?: OscillatorType; attack?: number }): void {
    const osc = this.ctx.createOscillator();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(o.from, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(o.gain, t + (o.attack ?? 0.006));
    env.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(env).connect(out);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  }

  /** Shaped noise: a click, a whisper, a wing beat. */
  private hush(out: AudioNode, t: number, o: { dur: number; gain: number; type: BiquadFilterType; freq: number; q?: number; attack?: number }): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = o.type;
    filter.frequency.value = o.freq;
    filter.Q.value = o.q ?? 0.8;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(o.gain, t + (o.attack ?? 0.004));
    env.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(filter).connect(env).connect(out);
    src.start(t, Math.random());
    src.stop(t + o.dur + 0.05);
  }

  /** Hovering a smuggler: a tiny soft boop at their own pitch. */
  boop(id: ButtonId): void {
    if (!this.awake) return;
    const f = SOUND.boop[id], v = SOUND.boop.volume, t = this.ctx.currentTime, out = this.bus.bus("ui");
    this.tone(out, t, { from: f, to: f * 0.78, dur: 0.16, gain: v });
    this.tone(out, t, { from: f * 2, to: f * 1.6, dur: 0.09, gain: v * 0.25, type: "triangle" });
  }

  /** His collar bell jingles. */
  bell(): void {
    if (!this.awake) return;
    const t = this.ctx.currentTime, out = this.bus.bus("sfx"), v = SOUND.bell.volume;
    [2350, 2950, 2600].forEach((f, i) => {
      this.tone(out, t + i * 0.045, { from: f, dur: 0.5, gain: v });
      this.tone(out, t + i * 0.045, { from: f * 2.76, dur: 0.18, gain: v * 0.3 });
    });
  }

  /** The Queen's whispered "Shhh!": her blip voice, with a breathy hiss under it. */
  shh(text: string): void {
    if (!this.awake) return;
    audio().blips.speak("crow", text.replace(/!/g, "")); // no "!": that would make her caw, not whisper
    this.hush(this.bus.bus("blips"), this.ctx.currentTime, { dur: 0.6, gain: SOUND.whisper.volume, type: "highpass", freq: 2800, attack: 0.08 });
  }

  /** A sleepy "mm-hm" as his eye closes. */
  mumble(): void {
    if (!this.awake) return;
    const t = this.ctx.currentTime, v = SOUND.mumble.volume;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    filter.connect(this.bus.bus("sfx"));
    this.tone(filter, t, { from: 175, to: 148, dur: 0.24, gain: v, type: "triangle", attack: 0.05 });
    this.tone(filter, t + 0.3, { from: 162, to: 128, dur: 0.34, gain: v, type: "triangle", attack: 0.05 });
    window.setTimeout(() => filter.disconnect(), 1200);
  }

  /** The exit: three tiny tiptoe taps, then the Queen's wing flap. */
  exit(): void {
    if (!this.awake) return;
    const t = this.ctx.currentTime, out = this.bus.bus("sfx");
    for (const at of SOUND.taps.at) {
      this.hush(out, t + at, { dur: 0.035, gain: SOUND.taps.volume, type: "bandpass", freq: 2600, q: 3 });
      this.tone(out, t + at, { from: 1300, to: 900, dur: 0.04, gain: SOUND.taps.volume * 0.3 });
    }
    const F = SOUND.flap;
    for (let i = 0; i < F.count; i++) {
      this.hush(out, t + F.at + i * F.every, { dur: 0.08, gain: F.volume * (1 - i / (F.count + 1)), type: "lowpass", freq: 900, attack: 0.02 });
    }
  }
}

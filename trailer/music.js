// The trailer soundtrack, made entirely in code (like the game's own audio).
// 120 BPM heist bop in D minor. Sound effects come from the cue list in trailer.js.
"use strict";

const BEAT = 0.5, BAR = 2;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
// chords: [bass root, triad]
const CH = { Dm: [38, [62, 65, 69]], Bb: [34, [58, 62, 65]], C: [36, [60, 64, 67]], A: [33, [57, 61, 64]] };
const CYCLE = ["Dm", "Bb", "C", "A"];
const INTRO = ["Dm", "Dm", "Bb", "A", "Dm", "Bb", "C", "A", "Bb", "A"]; // bars 0-9 (0-20 s)
const chordAt = (bar) => (bar < 10 ? INTRO[bar] : CYCLE[(bar - 10) % 4]);
const HOOK = {
  Dm: [69, null, 65, 69, 74, null, 69, null],
  Bb: [70, null, 65, 70, 74, null, 72, 70],
  C: [72, null, 67, 72, 76, null, 74, 72],
  A: [73, null, 76, null, 69, null, null, null],
  A2: [73, 74, 76, 79, 81, null, 79, null],
};
const BOX = { Dm: [74, 77, 81, 77], Bb: [74, 77, 82, 77], C: [76, 79, 84, 79], A: [73, 76, 81, 76] };

async function renderMusic(sampleRate = 48000) {
  const DURS = window.DUR ?? 118;
  const ctx = new OfflineAudioContext(2, Math.ceil(DURS * sampleRate), sampleRate);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  const master = ctx.createGain(); master.gain.value = 0.85;
  master.connect(comp); comp.connect(ctx.destination);
  // a little room
  const verb = ctx.createConvolver(); {
    const len = sampleRate * 1.6, b = ctx.createBuffer(2, len, sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    verb.buffer = b;
  }
  const verbIn = ctx.createGain(); verbIn.gain.value = 0.22; verbIn.connect(verb); verb.connect(master);
  const noiseBuf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
  { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  function env(g, t, a, peak, dur, rel = 0.08) {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur - rel)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(type, f, t, dur, vol, { a = 0.005, rel = 0.08, lp, wet = 0, f1, pan = 0, decay } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    if (decay) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + decay); }
    else env(g, t, a, vol, dur, rel);
    let n = o;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = lp; n.connect(fl); n = fl; }
    n.connect(g);
    const pn = ctx.createStereoPanner(); pn.pan.value = pan; g.connect(pn); pn.connect(master);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(verbIn); }
    o.start(t); o.stop(t + (decay ?? dur) + 0.05);
  }
  function noise(t, dur, vol, { type = "highpass", f = 6000, f1, q = 1, a = 0.002, wet = 0, pan = 0 } = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const pn = ctx.createStereoPanner(); pn.pan.value = pan;
    s.connect(fl); fl.connect(g); g.connect(pn); pn.connect(master);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(verbIn); }
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  // instruments
  const kick = (t, v = 0.9) => { tone("sine", 150, t, 0.32, v, { f1: 42, decay: 0.32 }); noise(t, 0.02, 0.25, { f: 3000 }); };
  const snare = (t, v = 0.45) => { noise(t, 0.18, v, { type: "bandpass", f: 1900, q: 0.7, wet: 0.5 }); tone("triangle", 220, t, 0.1, v * 0.5, { f1: 160, decay: 0.1 }); };
  const clap = (t, v = 0.35) => { for (let i = 0; i < 3; i++) noise(t + i * 0.011, 0.12, v, { type: "bandpass", f: 1400, q: 1.2, wet: 0.6 }); };
  const hat = (t, v = 0.12, open = false) => noise(t, open ? 0.2 : 0.045, v, { f: 8000, pan: 0.25 });
  const crash = (t, v = 0.3) => noise(t, 1.8, v, { f: 5000, wet: 0.8 });
  const bass = (t, m, dur, v = 0.32) => { tone("square", mtof(m), t, dur, v * 0.55, { lp: 520, rel: 0.03 }); tone("sine", mtof(m), t, dur, v, { rel: 0.03 }); };
  const pluck = (t, m, v = 0.2, pan = 0) => tone("triangle", mtof(m), t, 0.4, v, { decay: 0.35, pan, wet: 0.3 });
  const box = (t, m, v = 0.16) => { tone("sine", mtof(m), t, 1.2, v, { decay: 1.1, wet: 0.7, pan: 0.15 }); tone("sine", mtof(m + 12), t, 0.6, v * 0.35, { decay: 0.5, wet: 0.7, pan: -0.15 }); };
  const lead = (t, m, dur, v = 0.13) => { tone("square", mtof(m), t, dur, v, { lp: 2600, rel: 0.05, pan: -0.1, wet: 0.25 }); tone("sawtooth", mtof(m) * 1.004, t, dur, v * 0.45, { lp: 1800, rel: 0.05, pan: 0.15 }); };
  const pad = (t, notes, dur, v = 0.05) => notes.forEach((m, i) => tone("triangle", mtof(m - 12), t, dur, v, { a: 0.4, rel: 0.5, wet: 0.6, pan: i - 1 }));
  const stab = (t, notes, v = 0.12) => notes.forEach((m) => { tone("sawtooth", mtof(m), t, 0.35, v, { lp: 3000, wet: 0.5 }); tone("square", mtof(m - 12), t, 0.35, v * 0.7, { lp: 1500 }); });

  // ---- arrangement ----
  const groove = (bar, { leadOn = true, drums = true, variant = 0, light = false } = {}) => {
    const t = bar * BAR, ch = chordAt(bar), [root, tri] = CH[ch];
    const bl = [0, 0, 12, 0, 7, 0, 12, 10];
    for (let s = 0; s < 8; s++) bass(t + s * 0.25, root + bl[s], light ? 0.12 : 0.2, light ? 0.22 : 0.32);
    pad(t, tri, BAR, 0.035);
    if (light) {
      kick(t, 0.6); kick(t + 1, 0.6);
      for (let s = 0; s < 4; s++) hat(t + s * 0.5 + 0.25, 0.06);
      noise(t + 0.5, 0.05, 0.12, { type: "bandpass", f: 2500, q: 2 }); noise(t + 1.5, 0.05, 0.12, { type: "bandpass", f: 2500, q: 2 });
      const hk = HOOK[ch]; hk.forEach((m, s) => { if (m) pluck(t + s * 0.25, m + 12, 0.13, 0.2); });
      return;
    }
    if (drums) {
      kick(t); kick(t + 1); kick(t + 1.75, 0.7);
      clap(t + 0.5); clap(t + 1.5);
      for (let s = 0; s < 8; s++) hat(t + s * 0.25, s % 2 ? 0.07 : 0.12, s === 7);
    }
    if (leadOn) {
      const hk = ch === "A" && variant % 2 ? HOOK.A2 : HOOK[ch];
      hk.forEach((m, s) => { if (m) lead(t + s * 0.25, m, 0.22); });
    }
  };

  // intro 0-12 s: music box + pizzicato
  for (let bar = 0; bar < 6; bar++) {
    const t = bar * BAR, ch = chordAt(bar), [root, tri] = CH[ch];
    if (bar >= 1) BOX[ch].forEach((m, i) => box(t + i * BEAT, m, 0.12));
    if (bar >= 2) [0, 7, 12, 7].forEach((d, i) => pluck(t + i * BEAT, root + 12 + d, 0.18, -0.2));
    pad(t, tri, BAR, 0.03);
  }
  // queen 12-20 s: tiptoe groove
  for (let bar = 6; bar < 10; bar++) {
    const t = bar * BAR, ch = chordAt(bar), [root, tri] = CH[ch];
    [0, 7, 12, 7, 0, 7, 12, 10].forEach((d, i) => pluck(t + i * 0.25, root + 12 + d, 0.16, -0.2));
    for (let s = 0; s < 8; s++) hat(t + s * 0.25, s % 2 ? 0.04 : 0.07);
    BOX[ch].forEach((m, i) => box(t + i * BEAT, m, 0.1));
    pad(t, tri, BAR, 0.035);
    if (bar === 8 || bar === 9) kick(t, 0.5);
  }
  for (let i = 0; i < 16; i++) snare(19 + i * (1 / 16), 0.08 + i * 0.015);

  // 20-34.5: drop + crew
  for (let bar = 10; bar < 17; bar++) groove(bar, { variant: bar });
  crash(20, 0.35); stab(20, [62, 65, 69, 74]);
  crash(22.5, 0.2); crash(26.5, 0.15); crash(30.5, 0.15);
  // 34.5-37: NOBODY WINS ALONE stabs
  [[34.5, CH.Dm[1]], [35.25, CH.Bb[1]], [36.0, CH.A[1]]].forEach(([t, n]) => { stab(t, n.map((m) => m + 12), 0.14); kick(t, 1); crash(t, 0.25); bass(t, n[0] - 24, 0.6, 0.4); });
  for (let i = 0; i < 8; i++) snare(36.5 + i * 0.0625, 0.06 + i * 0.03);
  // 37-60: crew photo + montage
  for (let bar = 18; bar < 30; bar++) groove(bar, { variant: bar });
  crash(37, 0.3); crash(40, 0.3); crash(48, 0.2); crash(56, 0.2);
  // 60-70 guard: heartbeat + drone
  for (let bar = 30; bar < 35; bar++) {
    const t = bar * BAR;
    kick(t, 0.75); kick(t + 0.3, 0.5); kick(t + 1, 0.75); kick(t + 1.3, 0.5);
    tone("sawtooth", mtof(26), t, BAR, 0.12, { lp: 300, a: 0.1, rel: 0.2 });
    tone("sine", mtof(38), t, BAR, 0.2, { a: 0.1, rel: 0.2 });
    [74, 80, 77, 73].forEach((m, i) => box(t + i * BEAT, m, bar < 33 ? 0.09 : 0.06));
    for (let s = 0; s < 4; s++) hat(t + s * 0.5 + 0.25, 0.05);
  }
  for (let i = 0; i < 16; i++) snare(69 + i * (1 / 16), 0.05 + i * 0.02);
  // 70-88: rooms + controls
  for (let bar = 35; bar < 44; bar++) groove(bar, { variant: bar });
  crash(70, 0.3); crash(78, 0.25);
  // 88-104: design notes, a lighter bounce
  crash(88, 0.2);
  for (let bar = 44; bar < 52; bar++) groove(bar, { light: true });
  for (let i = 0; i < 8; i++) snare(103 + i * 0.125, 0.05 + i * 0.03);
  // 104-112: end card
  crash(104, 0.35); stab(104, [62, 65, 69, 74]);
  for (let bar = 52; bar < 56; bar++) groove(bar, { variant: bar });
  // the big finish
  [[112, CH.Bb[1]], [112.5, CH.C[1]]].forEach(([t, n]) => { stab(t, n.map((m) => m + 12), 0.13); kick(t); bass(t, n[0] - 24, 0.4, 0.4); });
  stab(113, [62, 65, 69, 74, 81], 0.14); kick(113); crash(113, 0.4); bass(113, 26, 1.0, 0.45); pad(113, [62, 65, 69], 1.0, 0.06);
  // 114-118: button
  [74, 77, 81].forEach((m, i) => box(114.4 + i * 0.6, m, 0.13));
  box(117.2, 74, 0.1);

  // ---- sound effects from the picture ----
  for (const [t, k] of window.cues ?? []) {
    if (k === "whoosh") noise(t - 0.12, 0.38, 0.22, { type: "bandpass", f: 500, f1: 4000, q: 1.5, a: 0.2 });
    else if (k === "pop") tone("sine", 900, t, 0.09, 0.22, { f1: 320, decay: 0.09 });
    else if (k === "type") noise(t, 0.018, 0.12, { f: 3500 });
    else if (k === "key") { noise(t, 0.03, 0.2, { f: 2500 }); tone("square", 140, t, 0.04, 0.05, { decay: 0.04 }); }
    else if (k === "ping") tone("sine", 1320, t, 0.8, 0.14, { decay: 0.7, wet: 0.8 });
    else if (k === "boom") { kick(t, 1); noise(t, 0.6, 0.2, { type: "lowpass", f: 900, wet: 0.5 }); }
    else if (k === "riser") noise(t, 2.0, 0.16, { type: "bandpass", f: 300, f1: 6000, q: 2, a: 1.9 });
    else if (k === "question") { tone("sine", 600, t, 0.18, 0.18, { f1: 900, decay: 0.2 }); tone("sine", 700, t + 0.2, 0.2, 0.18, { f1: 1100, decay: 0.25 }); }
    else if (k === "alarm") { stab(t, [63, 69, 75], 0.16); crash(t, 0.4); kick(t, 1); }
    else if (k === "mrrp") {
      // a small, offended cat
      const o = ctx.createOscillator(); o.type = "sawtooth";
      o.frequency.setValueAtTime(420, t); o.frequency.linearRampToValueAtTime(720, t + 0.18); o.frequency.linearRampToValueAtTime(560, t + 0.55);
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1800, t + 0.25); f.Q.value = 3;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.06); g.gain.setValueAtTime(0.35, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(f); f.connect(g); g.connect(master); const w = ctx.createGain(); w.gain.value = 0.4; g.connect(w); w.connect(verbIn);
      o.start(t); o.stop(t + 0.65);
    }
    else if (k === "drop") { /* handled by the arrangement */ }
  }
  return ctx.startRendering();
}

// 16-bit WAV, base64, for the video renderer
async function renderWavBase64() {
  const buf = await renderMusic(48000);
  const n = buf.length, ch = 2, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); out.setUint32(4, 36 + n * ch * 2, true); w(8, "WAVE"); w(12, "fmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, ch, true); out.setUint32(24, 48000, true); out.setUint32(28, 48000 * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  w(36, "data"); out.setUint32(40, n * ch * 2, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let i = 0; i < n; i++) { out.setInt16(44 + i * 4, clampS(L[i]) * 32767, true); out.setInt16(46 + i * 4, clampS(R[i]) * 32767, true); }
  const bytes = new Uint8Array(out.buffer); let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  window.__wav = btoa(s);
  return window.__wav.length;
}
const clampS = (v) => Math.max(-1, Math.min(1, v));
window.renderMusic = renderMusic;
window.renderWavBase64 = renderWavBase64;

// Weekly update video: demo 1 (the very first playable) vs this week's build (the LAN party build).
// Uses real screen recordings of both builds (trailer/rec/), with the trailer's look.
"use strict";
const IMG = "../docs/";
const REC = "rec/";
const stage = document.getElementById("stage");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const E = { out: (x) => 1 - (1 - x) ** 3, in: (x) => x * x * x, back: (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; } };
const p = (t, a, b, e = E.out) => e(clamp((t - a) / (b - a)));
function el(parent, cls, html = "", style = {}) { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; Object.assign(d.style, style); parent.appendChild(d); return d; }
const at = (parent, cls, html, x, y, style = {}) => el(parent, "a " + cls, html, { left: x + "px", top: y + "px", ...style });
function pop(e, lt, t0, r = 0) { const k = p(lt, t0, t0 + 0.4, E.back); e.style.transform = `translate(-50%,-50%) rotate(${r * k}deg) scale(${Math.max(0, k)})`; e.style.opacity = lt >= t0 ? 1 : 0; }

const SECTIONS = ["", "1. designs for collaboration + competition", "2. what works now (vs demo 1)", "3. what i changed or fixed this week", "4. still broken + my next step"];
const BG = ["var(--midnight)", "var(--mint)", "var(--sky)", "var(--cheese)", "var(--blush)"];
// media: "rec/x.mp4@start" plays a real recording from that second; anything else is a still
const SLIDES = [
  { sec: 0, d: 5, kind: "title" },
  { sec: 1, d: 7, title: "Roles that need each other", media: ["v1_level1.mp4@8.2"], lines: ["Kiwi covers friends (hold Q)", "Mochi: vents + latches", "Pip: locks + heavy loot, but LOUD. see his noise ring?"] },
  { sec: 1, d: 6, title: "Caught? You go in a jar", media: ["v2_level1.mp4@9"], lines: ["the cat jars you, you're not out", "TWO friends hold F to free you", "nobody wins until all 3 reach the cat flap"] },
  { sec: 1, d: 6, title: "The team vs Sir Crumbs", media: ["v2_level1.mp4@13"], lines: ["3 stars: everyone home, nobody jarred", "2 stars: someone got jarred", "1 star: 2 of you “call it a night” and leave a friend behind"] },
  { sec: 1, d: 6, title: "Talk to win", media: ["v2_start_lobby.mp4@8.5"], lines: ["voice chat is built in: hold V", "your voice gets muffled inside a jar", "test your mic in the lobby"] },
  { sec: 2, d: 8, title: "Same room, one week apart", media: ["v1_level1.mp4@1.5", "v2_level1.mp4@1.5"], labels: ["demo 1", "now"], lines: ["grey boxes → a real bakery back room"] },
  { sec: 2, d: 7, title: "A real way in", media: ["v2_start_lobby.mp4@2.2"], lines: ["3D rooftop start screen", "host a heist, share the 4-letter code", "claim a role, then GO!"] },
  { sec: 3, d: 6, title: "Level 1 art + readability pass", media: ["v2_level1.mp4@4"], lines: ["characters 35% bigger, toy-like", "outlined vision cone", "a ring + “you” arrow for your smuggler", "a glowing cat flap so the exit is clear"] },
  { sec: 3, d: 6, title: "Story, sound + a link", media: ["v2_start_lobby.mp4@4.2"], lines: ["opening cutscene “The Royal Errand”", "blip voices, sound + music, all in code", "results receipt with stamped stars", "hosted online, so anyone can join"] },
  { sec: 4, d: 6, title: "It looks like a board game", media: ["rec/v1_L2_a.jpg"], lines: ["top-down makes the giant house feel tiny", "next: a third-person camera", "and a low-poly look"] },
  { sec: 4, d: 6, title: "Level 1 is too busy to read", media: ["v2_level1.mp4@15"], lines: ["realistic props hide the important stuff", "next: simpler, cozier rooms", "that read at a glance"] },
  { sec: 4, d: 6, title: "Getting caught is just a card", media: ["v1_level1.mp4@11"], lines: ["no drama, no funny moment", "next: a jar scene where a paw drops you in", "and friends free you on stage"] },
  { sec: 4, d: 6, title: "Levels 3-8 are empty boxes", media: ["rec/v1_L2_a.jpg"], lines: ["and voice chat is only tested on one wifi", "next: build every room out,", "and make voice work across networks"] },
  { sec: 0, d: 4, kind: "end" },
];

const media = (parent, src, x, y, w, h, r) => {
  const box = at(parent, "frame", "", x, y, { width: w + "px", height: h + "px" });
  let v = null, start = 0;
  if (src.includes(".mp4@")) {
    const [f, s] = src.split("@"); start = Number(s);
    v = document.createElement("video"); v.src = REC + f; v.muted = true; v.playsInline = true; v.preload = "auto";
    Object.assign(v.style, { width: "100%", height: "100%", objectFit: "cover", display: "block" });
    box.appendChild(v);
  } else box.innerHTML = `<img src="${src.startsWith("rec/") ? src : IMG + src}">`;
  return { box, v, start, r };
};

let T = 0;
const scenes = SLIDES.map((s) => {
  const t0 = T; T += s.d;
  const special = s.kind === "title" || s.kind === "end";
  const root = el(stage, "scene", "", { background: special ? "var(--midnight)" : BG[s.sec] });
  const items = [], vids = [];
  if (special) {
    let seed = s.kind === "title" ? 3 : 9; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 80; i++) el(root, "star", "", { left: r() * 1920 + "px", top: r() * 1080 + "px", opacity: 0.3 + r() * 0.7 });
    const logo = at(root, "logo", [..."SnikiSnak"].map((c, i) => `<span class="${i === 0 || i === 5 ? "c0" : ""}">${c}</span>`).join(""), 960, 360);
    items.push([logo, 0]);
    if (s.kind === "title") {
      items.push([at(root, "tape", "weekly update: after demo 1", 960, 620), 0.5, -2],
        [at(root, "stat", "demo 1 (the very first playable) → this week (the LAN party build)", 960, 760), 0.9],
        [at(root, "show", "real screen recordings of both builds", 960, 840, { fontSize: "30px" }), 1.1],
        [at(root, "show", "Maliha Nahiyan Srotosshini · CGDD-2026 FA", 960, 920), 1.3]);
    } else {
      items.push([at(root, "tape", "come play it next class!", 960, 620), 0.4, -2], [at(root, "url", "snikisnak.onrender.com", 960, 790), 0.8]);
    }
  } else {
    el(root, "dots");
    items.push([at(root, "show", SECTIONS[s.sec], 960, 64, { color: "var(--ink)", fontSize: "30px", letterSpacing: "5px" }), 0]);
    items.push([at(root, "sticker", s.title, 960, 160, { fontSize: "70px" }), 0.1, -1.5]);
    if (s.media.length === 2) {
      s.media.forEach((src, i) => {
        const m = media(root, src, 490 + i * 940, 560, 880, 495, i ? 1.5 : -1.5); vids.push(m); items.push([m.box, 0.3 + i * 0.4, m.r]);
        items.push([at(root, "tape", s.labels[i], 490 + i * 940, 300, { fontSize: "40px", background: i ? "var(--cheese)" : "var(--paper)" }), 0.5 + i * 0.4, i ? 3 : -3]);
      });
      items.push([at(root, "caption", s.lines[0], 960, 930, { fontSize: "48px" }), 1.2]);
    } else {
      const m = media(root, s.media[0], 640, 600, 1120, 630, -1.5); vids.push(m); items.push([m.box, 0.25, m.r]);
      items.push([at(root, "credits", s.lines.map((l) => `<div class="roles" style="margin:0 0 14px;font-size:38px">${l}</div>`).join(""), 1570, 600, { width: "620px", padding: "38px 40px 26px" }), 0.6, 2]);
    }
  }
  return { t0, t1: T, root, vids, update: (lt) => { for (const [e, st, r = 0] of items) pop(e, lt, st, r); } };
});
const DUR = T;

const rendering = new URLSearchParams(location.search).has("render");
let active = null;
function seek(t, live = false) {
  const waits = [];
  for (const s of scenes) {
    const on = t >= s.t0 && t < s.t1;
    s.root.style.display = on ? "block" : "none";
    if (!on) { if (live) s.vids.forEach((m) => m.v && m.v.pause()); continue; }
    s.update(t - s.t0);
    for (const m of s.vids) {
      if (!m.v) continue;
      const want = Math.min(m.v.duration || 99, m.start + (t - s.t0)) - 0.001;
      if (live) { if (active !== s) { m.v.currentTime = want; m.v.play().catch(() => {}); } }
      else if (Math.abs(m.v.currentTime - want) > 0.001) {
        waits.push(new Promise((r) => { m.v.addEventListener("seeked", r, { once: true }); m.v.currentTime = want; }));
      }
    }
    if (live) active = s;
  }
  return Promise.all(waits);
}
window.seek = seek; window.DUR = DUR;
const frame = document.getElementById("frame");
function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); frame.style.transform = `translate(-50%,-50%) scale(${s})`; frame.style.transformOrigin = "50% 50%"; }
addEventListener("resize", fit); fit();
window.ready = (async () => {
  await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  await Promise.all([...document.querySelectorAll("video")].map((v) => (v.readyState >= 2 ? 0 : new Promise((r) => v.addEventListener("loadeddata", r, { once: true })))));
  await Promise.all(["700 20px Fredoka", "800 20px Nunito", "900 20px Nunito"].map((f) => document.fonts.load(f)));
  return true;
})();
if (rendering) document.body.classList.add("render");
seek(0.01);
document.getElementById("play").onclick = (e) => {
  e.target.style.display = "none"; const s0 = performance.now(); active = null;
  const loop = () => { const t = (performance.now() - s0) / 1000; seek(t, true); if (t < DUR) requestAnimationFrame(loop); else e.target.style.display = "block"; };
  loop();
};

// SnikiSnak trailer. Every frame is a pure function of time, so it can be played live
// or rendered frame by frame (render.mjs) into a video.
"use strict";

const DUR = 118;
const IMG = "../docs/";
const stage = document.getElementById("stage");

// ---------- little helpers ----------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const E = {
  lin: (x) => x,
  out: (x) => 1 - (1 - x) ** 3,
  in: (x) => x * x * x,
  inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
  back: (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; },
  elastic: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-10 * x) * Math.sin(((x * 10 - 0.75) * 2 * Math.PI) / 3) + 1),
};
const p = (t, a, b, e = E.out) => e(clamp((t - a) / (b - a)));
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function el(parent, cls, html = "", style = {}) {
  const d = document.createElement("div"); d.className = cls; d.innerHTML = html; Object.assign(d.style, style); parent.appendChild(d); return d;
}
const at = (parent, cls, html, x, y, style = {}) => el(parent, "a " + cls, html, { left: x + "px", top: y + "px", ...style });
function tf(e, { x = 0, y = 0, s = 1, sx, sy, r = 0, o } = {}) {
  e.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) rotate(${r}deg) scale(${sx ?? s},${sy ?? s})`;
  if (o !== undefined) e.style.opacity = o;
}
// pop in with a bouncy overshoot, starting at t0
function pop(e, lt, t0, { r = 0, x = 0, y = 0, d = 0.4, out } = {}) {
  const k = p(lt, t0, t0 + d, E.back);
  let s = k, o = lt >= t0 ? 1 : 0;
  if (out !== undefined) { const q = p(lt, out, out + 0.2, E.in); s *= 1 - q; }
  tf(e, { x, y, s: Math.max(0, s), r: r * (0.4 + 0.6 * k), o });
}
function photo(parent, src, dim = 0) {
  const d = el(parent, "photo"); const img = document.createElement("img"); img.src = IMG + src; d.appendChild(img);
  const dm = dim ? el(d, "dim", "", { opacity: dim }) : null; return { d, img, dm };
}
function kb(ph, k, { s0 = 1.04, s1 = 1.16, x0 = 0, x1 = 0, y0 = 0, y1 = 0, r0 = 0, r1 = 0, origin } = {}) {
  if (origin) ph.img.style.transformOrigin = origin;
  ph.img.style.transform = `translate(${mix(x0, x1, k)}px,${mix(y0, y1, k)}px) scale(${mix(s0, s1, k)}) rotate(${mix(r0, r1, k)}deg)`;
}
const shake = (lt, t0, dur, amp) => {
  const k = clamp((lt - t0) / dur); if (lt < t0 || k >= 1) return { x: 0, y: 0 };
  const a = amp * (1 - k); return { x: Math.sin(lt * 97) * a, y: Math.cos(lt * 71) * a };
};
function starfield(parent, n, seed) {
  const r = rng(seed); const stars = [];
  for (let i = 0; i < n; i++) {
    const s = el(parent, "star", "", { left: r() * 1920 + "px", top: r() * 760 + "px" });
    const z = 0.5 + r() * 1.3; s.style.width = s.style.height = 6 * z + "px";
    stars.push({ s, ph: r() * 6.28, sp: 1 + r() * 2.5 });
  }
  return (t) => { for (const st of stars) st.s.style.opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph)); };
}

// The sleepy orange guard, drawn in code. Eyes can open.
const CAT_SVG = `<svg viewBox="0 0 400 330" width="100%" height="100%" style="overflow:visible">
<g class="tail"><path d="M325 262 Q392 250 382 196 Q376 166 350 172" fill="none" stroke="#4a2e2b" stroke-width="36" stroke-linecap="round"/>
<path d="M325 262 Q392 250 382 196 Q376 166 350 172" fill="none" stroke="#e8893a" stroke-width="22" stroke-linecap="round"/></g>
<g class="body" style="transform-box:fill-box;transform-origin:50% 100%">
<ellipse cx="205" cy="245" rx="160" ry="70" fill="#e8893a" stroke="#4a2e2b" stroke-width="8"/>
<path d="M262 190 q12 26 0 50 M290 192 q12 24 0 46 M318 200 q10 20 0 38" stroke="#c96f2a" stroke-width="11" fill="none" stroke-linecap="round"/>
<ellipse cx="140" cy="306" rx="36" ry="19" fill="#fbf3ea" stroke="#4a2e2b" stroke-width="7"/>
<ellipse cx="222" cy="309" rx="36" ry="19" fill="#fbf3ea" stroke="#4a2e2b" stroke-width="7"/></g>
<g class="head" style="transform-box:fill-box;transform-origin:50% 90%">
<path d="M95 152 L100 66 L152 110 Z" fill="#e8893a" stroke="#4a2e2b" stroke-width="8" stroke-linejoin="round"/>
<path d="M245 152 L240 66 L188 110 Z" fill="#e8893a" stroke="#4a2e2b" stroke-width="8" stroke-linejoin="round"/>
<path d="M108 122 L111 86 L136 106 Z M232 122 L229 86 L204 106 Z" fill="#f4c6cf"/>
<ellipse cx="170" cy="166" rx="96" ry="80" fill="#e8893a" stroke="#4a2e2b" stroke-width="8"/>
<path d="M158 92 v20 M170 89 v25 M182 92 v20" stroke="#c96f2a" stroke-width="8" stroke-linecap="round"/>
<ellipse cx="170" cy="198" rx="42" ry="27" fill="#fbf3ea"/>
<g class="closed" fill="none" stroke="#4a2e2b" stroke-width="7" stroke-linecap="round"><path d="M113 165 Q129 179 145 165"/><path d="M195 165 Q211 179 227 165"/></g>
<g class="open" style="transform-box:fill-box;transform-origin:50% 50%">
<ellipse cx="129" cy="162" rx="19" ry="22" fill="#fbf3ea" stroke="#4a2e2b" stroke-width="6"/><ellipse cx="131" cy="164" rx="10" ry="15" fill="#4a2e2b"/><circle cx="135" cy="157" r="4.5" fill="#fbf3ea"/>
<ellipse cx="211" cy="162" rx="19" ry="22" fill="#fbf3ea" stroke="#4a2e2b" stroke-width="6"/><ellipse cx="209" cy="164" rx="10" ry="15" fill="#4a2e2b"/><circle cx="213" cy="157" r="4.5" fill="#fbf3ea"/></g>
<path d="M161 184 h18 l-9 10 Z" fill="#e08aa2" stroke="#4a2e2b" stroke-width="4" stroke-linejoin="round"/>
<path d="M154 201 Q162 209 170 201 Q178 209 186 201" stroke="#4a2e2b" stroke-width="5" fill="none" stroke-linecap="round"/>
<ellipse cx="106" cy="192" rx="15" ry="9" fill="#e08aa2"/><ellipse cx="234" cy="192" rx="15" ry="9" fill="#e08aa2"/>
<path d="M92 196 L56 190 M92 207 L58 213 M248 196 L284 190 M248 207 L282 213" stroke="#4a2e2b" stroke-width="4" stroke-linecap="round"/></g>
</svg>`;
function makeCat(parent, x, y, w) {
  const c = at(parent, "", CAT_SVG, x, y, { width: w + "px", height: w * 0.825 + "px" });
  const q = (s) => c.querySelector(s);
  const zs = [0, 1, 2].map((i) => at(parent, "", "z", x + w * 0.2, y - w * 0.3, { font: `700 ${70 - i * 8}px Fredoka`, color: "var(--paper)" }));
  return {
    c,
    update(t, { open = 0, zzz = 1 } = {}) {
      const br = Math.sin(t * 2.4);
      q(".body").style.transform = `scale(1, ${1 + br * 0.025})`;
      q(".head").style.transform = `rotate(${br * 1.2}deg) translateY(${br * 2}px)`;
      q(".tail").style.transform = `rotate(${Math.sin(t * 1.3) * 2}deg)`;
      q(".closed").style.opacity = open > 0.05 ? 0 : 1;
      q(".open").style.transform = `scaleY(${open})`;
      zs.forEach((z, i) => {
        const k = (t * 0.35 + i / 3) % 1;
        tf(z, { x: k * 90 + Math.sin(k * 9) * 12, y: -k * 170, s: 0.6 + k * 0.6, r: -12 + k * 18, o: zzz * Math.sin(k * Math.PI) });
      });
    },
  };
}

// ---------- scenes ----------
const scenes = [];
const cues = []; // sound cues the music builder reads: [time, kind]
function scene(t0, t1, bg, build) {
  const root = el(stage, "scene", "", { background: bg });
  const update = build(root);
  scenes.push({ t0, t1, root, update });
}
const cue = (t, k) => cues.push([t, k]);

// 1. cold open: night, a sleeping cat  (0 - 7)
scene(0, 7, "var(--midnight)", (root) => {
  const tw = starfield(root, 90, 7);
  const moon = at(root, "moon", "", 1700, 330);
  const cat = makeCat(root, 960, 720, 760);
  const pres = at(root, "presents", "Maliha Nahiyan Srotosshini presents", 960, 150);
  const line = at(root, "whisper", "Somewhere, a house is fast asleep.", 960, 150);
  return (lt) => {
    tw(lt);
    tf(moon, { y: -lt * 6, o: p(lt, 0, 1.5) });
    tf(cat.c, { y: (1 - p(lt, 0, 1.6)) * 60, o: p(lt, 0, 1.2) });
    cat.update(lt);
    tf(pres, { y: (1 - p(lt, 0.4, 1.2)) * 20, o: p(lt, 0.4, 1.2) * (1 - p(lt, 3.0, 3.4)) });
    tf(line, { y: (1 - p(lt, 3.6, 4.4)) * 20, o: p(lt, 3.6, 4.4) });
  };
});

// 2. the guard  (7 - 12)
scene(7, 12, "#000", (root) => {
  const a = photo(root, "reflection/j08_cat_asleep_L1.jpg");
  const b = photo(root, "reflection/j01_cat_eyes.jpg");
  const cap = at(root, "caption", "Except for one <b>very</b> fluffy guard.", 960, 930);
  const st = at(root, "sticker", "Sir Crumbs", 1330, 250, { fontSize: "120px", background: "var(--cheese)" });
  const sub = at(root, "sub", "light sleeper. heavy judgement.", 1350, 400);
  cue(7, "whoosh"); cue(9.5, "boom"); cue(10.0, "pop"); cue(10.4, "pop");
  return (lt) => {
    const second = lt >= 2.5;
    a.d.style.display = second ? "none" : "block"; b.d.style.display = second ? "block" : "none";
    kb(a, p(lt, 0, 2.5, E.lin), { s0: 1.05, s1: 1.2, x0: 40, x1: -30 });
    const sh = shake(lt, 2.5, 0.5, 18);
    kb(b, p(lt, 2.5, 5, E.out), { s0: 1.5, s1: 1.18, x0: sh.x, x1: sh.x, y0: 60 + sh.y, y1: 20 + sh.y });
    pop(cap, lt, 0.4, { y: 0 }); if (second) cap.style.opacity = 0;
    pop(st, lt, 3.0, { r: -5 }); pop(sub, lt, 3.4, { r: 3 });
  };
});

// 3. the queen and her list  (12 - 20)
const LIST = ["One silver thimble", "A jar of honey", "The golden pen nib", "The blue button", "One sparkly sock", "THE GOLDEN CROISSANT"];
scene(12, 20, "var(--sky)", (root) => {
  const q = photo(root, "slides/03_cutscene_queen.png");
  const cap = at(root, "caption", "Up on the roof, Queen Corvina is <b>peckish.</b>", 960, 940);
  const listLayer = el(root, "layer", "", { background: "var(--lilac)" });
  el(listLayer, "dots");
  const qs = at(listLayer, "frame", `<img src="${IMG}slides/03_cutscene_queen.png" style="transform:scale(1.7);transform-origin:50% 40%">`, 470, 560, { width: "640px", height: "640px", borderRadius: "50%" });
  const label = at(listLayer, "sticker", "Her order:", 470, 190, { fontSize: "70px", background: "var(--cheese)" });
  const list = at(listLayer, "list", `<h2>The Royal Shopping List</h2>` + LIST.map((s, i) => `<div class="item${i === 5 ? " gold" : ""}"><div class="box"></div><span></span>${i === 5 ? `<div class="underline"></div>` : ""}</div>`).join(""), 1300, 560);
  el(list, "tapebit", "", { left: "-50px", top: "-20px", transform: "rotate(-30deg)" });
  el(list, "tapebit", "", { right: "-50px", top: "-20px", transform: "rotate(30deg)" });
  const ul = list.querySelector(".underline");
  const spans = [...list.querySelectorAll(".item span")];
  const items = [...list.querySelectorAll(".item")];
  cue(12, "whoosh"); cue(15.5, "whoosh");
  LIST.forEach((s, i) => { for (let c = 0; c < s.length; c += 2) cue(16.1 + i * 0.42 + c * 0.012, "type"); });
  cue(18.75, "pop"); cue(18.0, "riser");
  return (lt) => {
    const second = lt >= 3.5;
    q.d.style.display = second ? "none" : "block"; listLayer.style.display = second ? "block" : "none";
    kb(q, p(lt, 0, 3.5, E.lin), { s0: 1.25, s1: 1.08, y0: -40, y1: 0 });
    pop(cap, lt, 0.3);
    const l2 = lt - 3.5;
    pop(qs, l2, 0.0, { r: -6 }); pop(label, l2, 0.25, { r: -8 });
    const k = p(l2, 0, 0.45, E.back);
    tf(list, { x: (1 - k) * 900, r: mix(14, 3, k) });
    items.forEach((it, i) => { it.style.opacity = l2 >= 0.55 + i * 0.42 ? 1 : 0; });
    spans.forEach((sp, i) => {
      const n = Math.floor(clamp((l2 - 0.6 - i * 0.42) / 0.012 / LIST[i].length, 0, 1) * LIST[i].length);
      sp.textContent = LIST[i].slice(0, Math.max(0, n));
    });
    ul.style.transform = `scaleX(${p(l2, 3.25, 3.6)})`;
    const sh = shake(l2, 3.25, 0.4, 10);
    listLayer.style.transform = `translate(${sh.x}px,${sh.y}px) scale(${1 + p(l2, 3.6, 4.5, E.in) * 0.08})`;
  };
});

// 4. TITLE DROP  (20 - 22.5)
scene(20, 22.5, "var(--rose)", (root) => {
  const rays = at(root, "", `<svg width="2600" height="2600" viewBox="-100 -100 200 200">${Array.from({ length: 16 }, (_, i) => {
    const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 0.5) / 16) * Math.PI * 2;
    return `<path d="M0 0 L${Math.cos(a0) * 150} ${Math.sin(a0) * 150} L${Math.cos(a1) * 150} ${Math.sin(a1) * 150} Z" fill="#e8a0b4"/>`;
  }).join("")}</svg>`, 960, 540);
  const r = rng(3);
  const bits = Array.from({ length: 40 }, () => {
    const b = at(root, "", "", 960, 500, { width: 16 + r() * 26 + "px", height: 16 + r() * 26 + "px", background: ["var(--cheese)", "var(--paper)", "var(--mint)", "var(--lilac)"][Math.floor(r() * 4)], border: "4px solid var(--ink)", borderRadius: r() > 0.5 ? "50%" : "6px" });
    return { b, a: r() * Math.PI * 2, v: 500 + r() * 900, sp: (r() - 0.5) * 900 };
  });
  const word = "SnikiSnak";
  const logo = at(root, "logo", [...word].map((c, i) => `<span class="${i === 0 || i === 5 ? "c0" : ""}">${c}</span>`).join(""), 960, 470);
  const letters = [...logo.children];
  const sub = at(root, "tape", "Midnight Sneaky Snack", 960, 720);
  cue(20, "drop");
  return (lt) => {
    rays.style.transform = `translate(-50%,-50%) rotate(${lt * 12}deg)`;
    bits.forEach(({ b, a, v, sp }) => {
      const k = p(lt, 0.05, 1.6, E.out);
      tf(b, { x: Math.cos(a) * v * k, y: Math.sin(a) * v * k + k * k * 300, r: sp * k, o: 1 - p(lt, 1.4, 2.0) });
    });
    letters.forEach((s, i) => {
      const k = p(lt, 0.03 * i, 0.03 * i + 0.45, E.back);
      const hop = Math.max(0, Math.sin((lt - 0.8) * 6 - i * 0.6)) * 18 * (lt > 0.8 ? 1 : 0);
      s.style.transform = `translateY(${(1 - k) * -500 - hop}px) rotate(${(1 - k) * (i % 2 ? 20 : -20)}deg)`;
      s.style.opacity = lt >= 0.03 * i ? 1 : 0;
    });
    const sh = shake(lt, 0.25, 0.4, 14);
    tf(logo, { x: sh.x, y: sh.y, s: 1 + Math.sin(lt * 3) * 0.01 });
    pop(sub, lt, 0.6, { r: -3 });
  };
});

// 5. the crew  (22.5 - 34.5), 4 s each
const CREW = [
  { name: "Kiwi", kind: "THE CHAMELEON", tag: "Professional Worrier", bg: "var(--mint)", col: "var(--leaf)", img: "slides/05_portrait_kiwi_now.png", scrawl: "kiwi :)",
    can: [["Q", "hides the whole crew"], ["", "stand still = invisible"], ["", "turns blue on blueberries"]] },
  { name: "Mochi", kind: "THE HAMSTER", tag: "Will Eat That", bg: "var(--cheese)", col: "var(--mochi)", img: "slides/05_portrait_mochi_now.png", scrawl: "mochi <3",
    can: [["E", "crawls through vents"], ["", "chews the wires"], ["", "rings the bell (then runs)"]] },
  { name: "Pip", kind: "THE RACCOON", tag: "“Professional”", bg: "var(--sky)", col: "var(--pip)", img: "slides/05_portrait_pip_now.png", scrawl: "pip (pro)",
    can: [["E", "picks the locks"], ["", "carries the heavy stuff"], ["F", "boosts friends up"]] },
];
CREW.forEach((c, ci) => {
  const T0 = 22.5 + ci * 4;
  scene(T0, T0 + 4, c.bg, (root) => {
    const dots = el(root, "dots");
    const pol = at(root, "polaroid", `<div class="pic"><img src="${IMG}${c.img}"></div><div class="scrawl">${c.scrawl}</div>`, 520, 560);
    const kick = at(root, "kicker", c.kind, 1000, 165, { transform: "none" });
    const name = at(root, "name", c.name, 990, 235, { color: c.col, transform: "none" });
    const tag = at(root, "tape", c.tag, 1000, 570, { transform: "none", background: "var(--paper)" });
    const chips = c.can.map(([k, s], i) => at(root, "chip", (k ? `<span class="key">${k}</span>` : `<span class="key" style="background:var(--blush)">+</span>`) + s, 1000, 700 + i * 108, { transform: "none" }));
    cue(T0, "whoosh"); cue(T0 + 0.35, "pop"); cue(T0 + 0.9, "pop"); chips.forEach((_, i) => cue(T0 + 1.5 + i * 0.5, "pop"));
    const left = (e, lt, t0, dx) => { const k = p(lt, t0, t0 + 0.4, E.back); e.style.transform = `translate(${(1 - k) * dx}px,0)`; e.style.opacity = lt >= t0 ? 1 : 0; };
    return (lt) => {
      dots.style.transform = `translate(${-lt * 30}px,${-lt * 20}px)`;
      const k = p(lt, 0, 0.5, E.back);
      tf(pol, { y: (1 - k) * 900 + Math.sin(lt * 2) * 8, r: mix(-25, ci % 2 ? 4 : -5, k) + Math.sin(lt * 1.6) * 1.2 });
      left(kick, lt, 0.2, 700); left(name, lt, 0.3, 1000);
      const kt = p(lt, 0.9, 1.25, E.back); tag.style.transform = `rotate(${-3 * kt}deg) scale(${kt})`; tag.style.transformOrigin = "0 50%";
      chips.forEach((ch, i) => { const kc = p(lt, 1.5 + i * 0.5, 1.85 + i * 0.5, E.back); ch.style.transform = `scale(${kc})`; ch.style.transformOrigin = "0 50%"; });
      const ex = p(lt, 3.8, 4, E.in); root.style.transform = `translateX(${-ex * 300}px)`;
    };
  });
});

// 6. NOBODY WINS ALONE  (34.5 - 40)
scene(34.5, 40, "var(--midnight)", (root) => {
  const tw = starfield(root, 70, 11);
  const words = ["NOBODY", "WINS", "ALONE."].map((w, i) => at(root, "big", w, 960, 250 + i * 270));
  const crew = el(root, "layer"); const ph = photo(crew, "reflection/j05_crew_lineup.jpg");
  const st = at(crew, "sticker", "Grab 2 friends", 960, 170, { background: "var(--cheese)" });
  const sub = at(crew, "sub", "3 players. 1 cat. Voice chat built in.", 960, 330);
  [34.5, 35.25, 36.0].forEach((t) => cue(t, "stab")); cue(37.0, "whoosh");
  return (lt) => {
    tw(lt);
    words.forEach((w, i) => {
      const t0 = i * 0.75; const k = p(lt, t0, t0 + 0.25, E.out);
      const sh = shake(lt, t0 + 0.2, 0.35, 16);
      tf(w, { x: sh.x, y: sh.y, s: mix(2.6, 1, k), o: lt >= t0 ? 1 : 0, r: i === 1 ? -2 : 2 });
    });
    const second = lt >= 2.5; crew.style.display = second ? "block" : "none";
    kb(ph, p(lt, 2.5, 5.5, E.out), { s0: 1.4, s1: 1.05, y0: 80, y1: 30 });
    pop(st, lt, 2.75, { r: -4 }); pop(sub, lt, 3.1, { r: 2 });
  };
});

// 7. gameplay montage  (40 - 60)
const MONTAGE = [
  ["slides/13_kiwi_hide_circle.png", "Hide together", "Kiwi holds Q. The whole crew vanishes.", 2.5, { s0: 1.25, s1: 1.05 }],
  ["reflection/f06_L3_ring_bell.jpg", "Ring the bell", "Mochi lures the cat away...", 2.5, { s0: 1.05, s1: 1.25, x0: 60, x1: -60 }],
  ["reflection/f07_L3_cat_comes.jpg", "...then RUN", null, 1.5, { s0: 1.5, s1: 1.15, r0: -3, r1: 0 }],
  ["reflection/f16_L6_boost.jpg", "Boost a friend", "Pip lifts. Kiwi climbs.", 2.5, { s0: 1.05, s1: 1.22, y0: 50, y1: -30 }],
  ["reflection/f17_L6_lights_out.jpg", "Lights out!", "Mochi chews the wires. Crunch.", 2.5, { s0: 1.2, s1: 1.04, x0: -50, x1: 40 }],
  ["reflection/f14_L5_kiwi_blue.jpg", "Feed Kiwi a blueberry", "she turns blue. it's part of the plan.", 2, { s0: 1.06, s1: 1.22 }],
  ["slides/07_jar_scene.png", "Get caught?", "you go in a jar. not dead. just jarred.", 1.75, { s0: 1.3, s1: 1.1 }],
  ["reflection/d03_jar_freed.jpg", "Get rescued!", "two friends pop the lid", 1.75, { s0: 1.08, s1: 1.25 }],
  ["slides/18_L7_roomba.png", "Dodge the Roomba", "and steal THE GOLDEN CROISSANT", 3, { s0: 1.3, s1: 1.04, y0: -40, y1: 10 }],
];
{
  let T = 40;
  MONTAGE.forEach(([src, label, sub, d, mv], i) => {
    const T0 = T; T += d;
    scene(T0, T0 + d, "#000", (root) => {
      const ph = photo(root, src);
      const st = at(root, "sticker", label, i % 2 ? 1380 : 560, sub ? 800 : 880, { background: ["var(--paper)", "var(--cheese)", "var(--mint)", "var(--blush)"][i % 4] });
      const sb = sub ? at(root, "sub", sub, i % 2 ? 1400 : 560, 945, { background: "var(--paper)" }) : null;
      cue(T0, "whoosh"); cue(T0 + 0.15, "pop");
      return (lt) => {
        kb(ph, p(lt, 0, d, E.out), mv);
        pop(st, lt, 0.12, { r: i % 2 ? 4 : -4 });
        if (sb) pop(sb, lt, 0.4, { r: i % 2 ? -2 : 2 });
        const fl = 1 - p(lt, 0, 0.12, E.lin); ph.img.style.filter = `brightness(${1 + fl * 0.8})`;
      };
    });
  });
}

// 8. Sir Crumbs hears everything  (60 - 70)
scene(60, 70, "var(--midnight)", (root) => {
  const bgA = photo(root, "reflection/f02_L2_staircase.jpg", 0.72);
  const title = at(root, "sticker", "Sir Crumbs hears EVERYTHING", 960, 130, { fontSize: "78px", background: "var(--cheese)" });
  const cx = 960, cy = 640, tile = 46;
  const RINGS = [[0.8, "a sneaky step: < 1 tile", 0.6], [7, "a squeaky floorboard: 7 tiles", 1.6], [8, "Mochi's bell: 8 tiles", 2.8]];
  const rings = RINGS.map(([r]) => { const e = el(root, "ring" + (r < 2 ? "" : " dash"), "", { left: cx + "px", top: cy + "px", width: r * tile * 2 + "px", height: r * tile * 2 + "px" }); return e; });
  const paw = at(root, "paw", "", cx, cy);
  const labels = RINGS.map(([r, s], i) => at(root, "ringlabel", s, i === 0 ? cx + 260 : i === 1 ? cx - 520 : cx + 520, i === 0 ? cy - 60 : i === 1 ? cy - 250 : cy + 300));
  const moodL = el(root, "layer"); const face = photo(moodL, "slides/17_crumbs_now.png");
  const mood = at(moodL, "mood", `<div class="face">z</div><span>asleep</span>`, 960, 140);
  const qb = at(moodL, "bubble", "?", 1440, 330); const xb = at(moodL, "bubble alarm", "!", 1440, 330);
  cue(60, "whoosh"); RINGS.forEach(([, , t]) => cue(60 + t, "ping")); cue(65, "whoosh"); cue(66.2, "question"); cue(67.8, "alarm");
  return (lt) => {
    kb(bgA, p(lt, 0, 5, E.lin), { s0: 1.1, s1: 1.2 });
    pop(title, lt, 0.15, { r: -2 });
    RINGS.forEach(([r, , t], i) => {
      const k = p(lt, t, t + 0.9, E.out);
      const pulse = lt > t + 0.9 ? 1 + Math.sin((lt - t) * 5) * 0.015 : 1;
      rings[i].style.transform = `translate(-50%,-50%) scale(${k * pulse})`; rings[i].style.opacity = lt >= t ? 1 : 0;
      rings[i].style.borderColor = i === 2 ? "var(--rose)" : i === 1 ? "var(--cheese)" : "var(--mint)";
      pop(labels[i], lt, t + 0.4, { r: i === 1 ? -3 : 3 });
    });
    tf(paw, { s: 1 + Math.sin(lt * 8) * 0.06 });
    const second = lt >= 5; moodL.style.display = second ? "block" : "none";
    const l2 = lt - 5;
    const sh = shake(l2, 2.8, 0.8, 26);
    kb(face, p(l2, 0, 5, E.lin) + p(l2, 2.8, 3.2, E.out) * 0.6, { s0: 1.02, s1: 1.25, x0: sh.x, x1: sh.x, y0: sh.y, y1: sh.y, origin: "50% 6%" });
    const stage2 = l2 < 1.2 ? 0 : l2 < 2.8 ? 1 : 2;
    mood.innerHTML = [`<div class="face">z</div><span>asleep</span>`, `<div class="face">?</div><span>suspicious...</span>`, `<div class="face">!</div><span>CHASING!</span>`][stage2];
    mood.style.background = stage2 === 2 ? "var(--berry)" : "var(--paper)"; mood.style.color = stage2 === 2 ? "var(--paper)" : "var(--ink)";
    tf(mood, { s: 1 + (stage2 ? p(l2, stage2 === 1 ? 1.2 : 2.8, (stage2 === 1 ? 1.2 : 2.8) + 0.3, E.back) * 0 : 0), x: sh.x * 0.5 });
    pop(qb, l2, 1.2, { r: 8, out: 2.75 }); pop(xb, l2, 2.8, { r: -8 });
  };
});

// 9. seven rooms  (70 - 78)
const ROOMS = [
  ["reflection/j08_cat_asleep_L1.jpg", "The Mudroom"], ["reflection/f02_L2_staircase.jpg", "The Hallway"], ["reflection/f05_L3_bakery.jpg", "The Bakery Shop"],
  ["reflection/f08_L4_study.jpg", "The Study"], ["reflection/f12_L5_couch_skylight.jpg", "The Living Room"], ["reflection/j07_cute_cat_laundry.jpg", "The Laundry Room"],
  ["reflection/f18_L7_overview.jpg", "The Bedroom"],
];
scene(70, 78, "var(--lilac)", (root) => {
  const dots = el(root, "dots");
  const head = at(root, "sticker", "7 rooms. 1 very long night.", 960, 120, { fontSize: "78px" });
  const tw = 440, th = 248;
  const pos = ROOMS.map((_, i) => (i < 4 ? [960 + (i - 1.5) * 480, 400] : [960 + (i - 5) * 480, 750]));
  const tiles = ROOMS.map(([src, name], i) => {
    const g = at(root, "", "", pos[i][0], pos[i][1], { width: tw + "px", height: th + "px" });
    el(g, "frame", `<img src="${IMG}${src}">`, { position: "absolute", inset: "0", borderRadius: "20px" });
    g.extras = [];
    g.extras.push(el(g, "tile-label", name, { position: "absolute", left: "50%", bottom: "-34px", transform: "translateX(-50%)", whiteSpace: "nowrap" }));
    g.extras.push(el(g, "tile-num", String(i + 1), { position: "absolute", left: "-22px", top: "-22px" }));
    return g;
  });
  ROOMS.forEach((_, i) => cue(70.6 + i * 0.4, "pop")); cue(70, "whoosh"); cue(75.6, "whoosh");
  return (lt) => {
    dots.style.transform = `translate(${lt * 25}px,0)`;
    pop(head, lt, 0.1, { r: -2 });
    tiles.forEach((g, i) => {
      const t0 = 0.6 + i * 0.4; const k = p(lt, t0, t0 + 0.45, E.back);
      const z = p(lt, 5.6, 6.6, E.inOut);
      if (i === 6) {
        tf(g, { s: k * mix(1, 4.9, z), x: mix(0, 960 - pos[6][0], z), y: mix(0, 540 - pos[6][1], z) + Math.sin(lt * 2 + i) * 6 * (1 - z), r: mix(i % 2 ? 3 : -3, 0, z), o: lt >= t0 ? 1 : 0 });
        g.style.zIndex = 5; g.extras.forEach((x) => (x.style.opacity = 1 - p(lt, 5.6, 5.8)));
      } else tf(g, { s: k, y: Math.sin(lt * 2 + i) * 6, r: i % 2 ? 3 : -3, o: (lt >= t0 ? 1 : 0) * (1 - z) });
    });
    head.style.opacity = lt >= 0.1 ? 1 - p(lt, 5.6, 6.0) : 0;
  };
});

// 10. how to sneak: animated WASD, a cute mouse, then the trick keys  (78 - 88)
const MOUSE_SVG = `<svg viewBox="0 0 220 330" width="100%" height="100%" style="overflow:visible">
<path d="M110 40 C110 -10 170 10 150 -40" fill="none" stroke="#4a2e2b" stroke-width="9" stroke-linecap="round"/>
<rect x="20" y="40" width="180" height="270" rx="90" fill="#fbf3ea" stroke="#4a2e2b" stroke-width="10"/>
<path d="M110 45 V150 M25 150 H195" stroke="#4a2e2b" stroke-width="8" stroke-linecap="round"/>
<rect x="96" y="78" width="28" height="48" rx="14" fill="#e08aa2" stroke="#4a2e2b" stroke-width="7"/>
<ellipse cx="75" cy="215" rx="13" ry="8" fill="#f4c6cf"/><ellipse cx="145" cy="215" rx="13" ry="8" fill="#f4c6cf"/>
<circle cx="88" cy="196" r="7" fill="#4a2e2b"/><circle cx="132" cy="196" r="7" fill="#4a2e2b"/>
<path d="M100 222 Q110 232 120 222" fill="none" stroke="#4a2e2b" stroke-width="6" stroke-linecap="round"/></svg>`;
const TRICKS = [["E", "grab, open, ring"], ["Q", "hide the crew"], ["F", "rescue + boost"], ["V", "talk (voice chat)"], ["T", "type to your team"]];
scene(78, 88, "var(--blush)", (root) => {
  const dots = el(root, "dots");
  const head = at(root, "sticker", "How to sneak", 960, 110, { fontSize: "80px", background: "var(--cheese)" });
  const head2 = at(root, "sticker", "+ a few tricks", 960, 110, { fontSize: "80px", background: "var(--mint)" });
  // part 1: WASD and a smuggler on a rug
  const p1 = el(root, "layer");
  const kx = 480, ky = 500, K = 150;
  const mk = (lab, x, y, w = K) => at(p1, "key", lab, x, y, { minWidth: w + "px", height: K + "px", fontSize: "70px", borderRadius: "28px", boxShadow: "0 12px 0 var(--ink)", background: "var(--paper)" });
  const keys = { W: mk("W", kx, ky - 175), A: mk("A", kx - 175, ky), S: mk("S", kx, ky), D: mk("D", kx + 175, ky), Shift: mk("Shift", kx, ky + 185, 340) };
  const lab1 = at(p1, "tape", "WASD to sneak around", 480, 880, { background: "var(--paper)" });
  const lab2 = at(p1, "tape", "hold Shift to tiptoe", 480, 880, { background: "var(--mint)" });
  const rug = at(p1, "", "", 1330, 600, { width: "860px", height: "600px", background: "var(--mint)", border: "9px solid var(--ink)", borderRadius: "48px",
    boxShadow: "14px 16px 0 var(--ink)", outline: "6px dashed rgba(74,46,43,0.3)", outlineOffset: "-30px" });
  const cat = makeCat(p1, 1600, 470, 280);
  const prints = Array.from({ length: 22 }, () => at(p1, "", "", 0, 0, { width: "22px", height: "22px", borderRadius: "50%", background: "var(--ink)" }));
  const shadow = at(p1, "", "", 0, 0, { width: "130px", height: "34px", borderRadius: "50%", background: "rgba(74,46,43,0.25)" });
  const tok = at(p1, "", `<img src="${IMG}slides/05_portrait_kiwi_now.png" style="width:100%;height:100%;object-fit:cover;transform:scale(1.9);transform-origin:50% 48%">`, 0, 0,
    { width: "160px", height: "160px", borderRadius: "50%", overflow: "hidden", border: "8px solid var(--ink)", background: "#e9e6e3", boxShadow: "0 8px 0 var(--ink)" });
  // [t0, t1, keys held, x, y at the end]
  const PATH = [[0.5, 1.1, ["S"], 1040, 800], [1.1, 1.8, ["D"], 1270, 800], [1.8, 2.4, ["W"], 1270, 590], [2.4, 2.9, ["A"], 1110, 590], [3.1, 4.4, ["Shift", "D"], 1390, 590]];
  const START = [1040, 610];
  const posAt = (t) => {
    let [x, y] = START;
    for (const [a, b, , x1, y1] of PATH) { if (t <= a) break; const k = p(t, a, b, E.inOut); x = mix(x, x1, k); y = mix(y, y1, k); }
    return [x, y];
  };
  const held = (t) => { for (const [a, b, k] of PATH) if (t >= a && t < b) return k; return []; };
  // part 2: the mouse looks around
  const p2 = el(root, "layer");
  const pad = at(p2, "", "", 480, 590, { width: "560px", height: "460px", background: "var(--lilac)", border: "8px solid var(--ink)", borderRadius: "40px", boxShadow: "12px 14px 0 var(--ink)" });
  const mouse = at(p2, "", MOUSE_SVG, 480, 610, { width: "200px", height: "300px" });
  const view = at(p2, "frame", `<img src="${IMG}reflection/f12_L5_couch_skylight.jpg" style="width:150%;height:100%;object-fit:cover;max-width:none">`, 1340, 580, { width: "880px", height: "495px" });
  const arrowL = at(p2, "", "&larr;", 290, 380, { font: "700 90px Fredoka", color: "var(--ink)" });
  const arrowR = at(p2, "", "&rarr;", 670, 380, { font: "700 90px Fredoka", color: "var(--ink)" });
  const lab3 = at(p2, "tape", "move the mouse to look around", 960, 940, { background: "var(--paper)" });
  // part 3: the trick keys
  const p3 = el(root, "layer");
  const rows = TRICKS.map(([k, what], i) => at(p3, "ctrl-row", `<div class="keys"><span class="key">${k}</span></div><span class="what">${what}</span>`,
    i < 3 ? 260 : 1060, 320 + (i < 3 ? i : i - 3) * 190, { transform: "none", fontSize: "60px" }));
  const cat3 = makeCat(p3, 1450, 850, 420);
  PATH.forEach(([a]) => cue(78 + a, "key")); cue(82.5, "whoosh"); cue(85.2, "whoosh"); TRICKS.forEach((_, i) => cue(85.4 + i * 0.35, "key"));
  return (lt) => {
    dots.style.transform = `translate(${-lt * 20}px,${-lt * 20}px)`;
    const part = lt < 4.5 ? 1 : lt < 7.2 ? 2 : 3;
    p1.style.display = part === 1 ? "block" : "none"; p2.style.display = part === 2 ? "block" : "none"; p3.style.display = part === 3 ? "block" : "none";
    pop(head, lt, 0.05, { r: -2 }); head.style.display = part < 3 ? "block" : "none";
    pop(head2, lt, 7.25, { r: 2 }); head2.style.display = part === 3 ? "block" : "none";
    if (part === 1) {
      const h = held(lt);
      for (const [k, e] of Object.entries(keys)) {
        const on = h.includes(k);
        e.style.transform = `translate(-50%,-50%) translateY(${on ? 9 : 0}px) scale(${p(lt, 0.05 + "WASDShift".indexOf(k) * 0.01, 0.4, E.back)})`;
        e.style.boxShadow = on ? "0 3px 0 var(--ink)" : "0 12px 0 var(--ink)";
        e.style.background = on ? "var(--cheese)" : "var(--paper)";
      }
      pop(lab1, lt, 0.3, { r: -2, out: 2.95 }); pop(lab2, lt, 3.05, { r: 2 });
      tf(rug, { s: p(lt, 0, 0.4, E.back), r: -1 });
      cat.update(lt, { zzz: 1 }); tf(cat.c, { s: p(lt, 0.1, 0.5, E.back) });
      const [x, y] = posAt(lt); const moving = h.length > 0; const tip = h.includes("Shift");
      const wob = moving ? Math.sin(lt * (tip ? 10 : 22)) : 0;
      tf(tok, { x, y: y - Math.abs(wob) * (tip ? 6 : 16), r: wob * (tip ? 4 : 9), s: p(lt, 0.15, 0.5, E.back) });
      tf(shadow, { x, y: y + 82, o: 1 });
      prints.forEach((d, i) => {
        const tt = lt - (i + 1) * 0.13; const [px, py] = posAt(tt); const mv = held(tt).length > 0 && tt > 0.5;
        tf(d, { x: px + (i % 2 ? 18 : -18), y: py + 70, s: 1, o: mv ? (1 - i / prints.length) * 0.35 : 0 });
      });
    } else if (part === 2) {
      const l2 = lt - 4.5;
      tf(pad, { s: p(l2, 0, 0.35, E.back), r: -2 });
      const m = Math.sin(l2 * 2.6) * p(l2, 0.4, 0.8);
      tf(mouse, { x: m * 150, y: 0, r: m * 8, s: p(l2, 0.1, 0.45, E.back) });
      view.querySelector("img").style.transform = `translateX(${-16.6 + m * -16}%)`;
      tf(view, { s: p(l2, 0.15, 0.5, E.back), r: 2 });
      tf(arrowL, { x: -Math.max(0, -m) * 30, o: m < -0.2 ? 1 : 0.2 }); tf(arrowR, { x: Math.max(0, m) * 30, o: m > 0.2 ? 1 : 0.2 });
      pop(lab3, l2, 0.5, { r: -1 });
    } else {
      const l3 = lt - 7.2;
      rows.forEach((r, i) => {
        const t0 = 0.2 + i * 0.35; const k = p(l3, t0, t0 + 0.35, E.back);
        r.style.transform = `scale(${k})`; r.style.transformOrigin = "0 50%";
        const kk = r.querySelector(".key"); const press = l3 > t0 + 0.1 && l3 < t0 + 0.28;
        kk.style.transform = press ? "translateY(7px)" : "none"; kk.style.boxShadow = press ? "0 2px 0 var(--ink)" : "";
      });
      cat3.update(lt, { zzz: 1 });
    }
  };
});

// 10b. design notes  (88 - 104), 4 s each
const NOTES = [
  ["slides/07_jar_scene.png", "Caught? You go in a jar.", "Not dead, just jarred. Two friends pop the lid, so you always go back for each other."],
  ["reflection/f02_L2_staircase.jpg", "Tiny animals. Giant house.", "The camera sits low, so every couch is a mountain and every cat is a monster."],
  ["slides/06_crumbs_cone.png", "Read the cat at a glance.", "zzz is asleep, ? is suspicious, ! means RUN. His view cone is drawn on the floor."],
  ["slides/15_hud_after.png", "Everyone gets their own job.", "A job card and a pink marker for each player. Nobody stands around asking “what do I do?”"],
];
scene(88, 104, "var(--paper)", (root) => {
  el(root, "ruled");
  el(root, "", "", { position: "absolute", left: "150px", top: 0, bottom: 0, width: "5px", background: "var(--rose)", opacity: 0.6 });
  const head = at(root, "sticker", "Design notes", 420, 120, { fontSize: "66px", background: "var(--mint)" });
  const notes = NOTES.map(([src, title, body], i) => {
    const g = el(root, "layer");
    const fr = at(g, "frame", `<img src="${IMG}${src}">`, 620, 600, { width: "900px", height: "506px" });
    el(fr, "", "", { position: "absolute", left: "-30px", top: "-14px", width: "180px", height: "50px", background: "var(--blush)", border: "4px solid var(--ink)", transform: "rotate(-25deg)", opacity: 0.92 });
    el(fr, "", "", { position: "absolute", right: "-30px", top: "-14px", width: "180px", height: "50px", background: "var(--blush)", border: "4px solid var(--ink)", transform: "rotate(25deg)", opacity: 0.92 });
    const num = at(g, "tile-num", "#" + (i + 1), 190, 360, { width: "110px", height: "110px", fontSize: "50px" });
    const tt = at(g, "note-title", title, 1170, 300, { transform: "none" });
    const bd = at(g, "note-body", body, 1170, 560, { transform: "none" });
    const arrow = at(g, "", `<svg width="220" height="160" viewBox="0 0 220 160" style="overflow:visible"><path class="ar" d="M200 20 C150 10 90 40 40 120" fill="none" stroke="#b5577a" stroke-width="9" stroke-linecap="round" pathLength="1"/>
      <path class="ah" d="M40 120 L44 84 M40 120 L74 108" fill="none" stroke="#b5577a" stroke-width="9" stroke-linecap="round"/></svg>`, 1040, 470, { transform: "none" });
    cue(88 + i * 4, "whoosh"); cue(88 + i * 4 + 0.35, "pop");
    return { g, fr, num, tt, bd, arrow };
  });
  return (lt) => {
    pop(head, lt, 0.05, { r: -3 });
    notes.forEach((n, i) => {
      const l = lt - i * 4; const on = l >= 0 && l < 4; n.g.style.display = on ? "block" : "none"; if (!on) return;
      const k = p(l, 0, 0.45, E.back), ex = p(l, 3.75, 4, E.in);
      tf(n.fr, { x: -ex * 1400, y: (1 - k) * 700, r: mix(10, i % 2 ? 2 : -3, k) + Math.sin(l * 1.5) * 0.6 });
      n.fr.querySelector("img").style.transform = `scale(${1.05 + l * 0.03})`;
      pop(n.num, l, 0.3, { r: -8 });
      const kt = p(l, 0.25, 0.6, E.back); n.tt.style.transform = `translateX(${(1 - kt) * 500 - ex * 1400}px)`; n.tt.style.opacity = l >= 0.25 ? 1 : 0;
      n.bd.style.opacity = p(l, 0.6, 1.0) ; n.bd.style.transform = `translate(${-ex * 1400}px, ${(1 - p(l, 0.6, 1.0)) * 30}px)`;
      const ar = n.arrow.querySelector(".ar"); ar.style.strokeDasharray = "1"; ar.style.strokeDashoffset = String(1 - p(l, 0.9, 1.4, E.inOut));
      n.arrow.querySelector(".ah").style.opacity = l >= 1.4 ? 1 : 0; n.arrow.style.transform = `translateX(${-ex * 1400}px)`;
    });
  };
});

// 11. end card  (104 - 114)
scene(104, 114, "var(--midnight)", (root) => {
  const tw = starfield(root, 80, 21);
  const logo = at(root, "logo small", [..."SnikiSnak"].map((c, i) => `<span class="${i === 0 || i === 5 ? "c0" : ""}">${c}</span>`).join(""), 960, 150);
  const letters = [...logo.children];
  const tag = at(root, "tape", "Midnight Sneaky Snack", 960, 300, { fontSize: "44px" });
  const pol = at(root, "frame", `<img src="${IMG}reflection/j06_crew_kiwi_blue.jpg">`, 520, 610, { width: "800px", height: "450px" });
  const cred = at(root, "credits", `<div class="lab">DESIGNED + BUILT BY</div><div class="who">Maliha Nahiyan Srotosshini</div>
    <div class="roles">Game design, code, art direction, writing, sound + music</div><div class="class"><span>CGDD-2026 FA</span></div>`, 1390, 590);
  const url = at(root, "url", "snikisnak.onrender.com", 960, 1000, { fontSize: "52px", padding: "8px 40px 14px" });
  const show = at(root, "show", "IMA Semester Show", 1390, 875);
  cue(104.6, "pop"); cue(105.0, "pop"); cue(105.4, "pop"); cue(106.0, "pop");
  return (lt) => {
    tw(lt);
    letters.forEach((s, i) => {
      const k = p(lt, 0.03 * i, 0.03 * i + 0.45, E.back);
      const hop = Math.max(0, Math.sin(lt * 4 - i * 0.7)) * 12 * p(lt, 1, 1.5);
      s.style.transform = `translateY(${(1 - k) * -300 - hop}px)`; s.style.opacity = lt >= 0.03 * i ? 1 : 0;
    });
    pop(tag, lt, 0.4, { r: -2 });
    pop(pol, lt, 0.6, { r: -3, y: Math.sin(lt * 1.5) * 6 });
    pop(cred, lt, 1.0, { r: 2 });
    pop(show, lt, 1.4, { r: 0 });
    pop(url, lt, 1.6, { y: Math.sin(lt * 3) * 4 });
    const ex = p(lt, 9.6, 10, E.in); root.style.opacity = 1 - ex;
  };
});

// 12. button: don't wake the cat  (114 - 118)
scene(114, 118, "var(--midnight)", (root) => {
  const tw = starfield(root, 60, 5);
  const cat = makeCat(root, 960, 650, 700);
  const sh1 = at(root, "whisper", "shhh...", 960, 170);
  const bub = at(root, "bubble alarm", "!", 1330, 330, { width: "220px", height: "220px", fontSize: "170px" });
  const line = at(root, "sticker", "Don't wake the cat.", 960, 160, { background: "var(--cheese)" });
  cue(116.3, "alarm"); cue(116.5, "mrrp");
  return (lt) => {
    tw(lt);
    const open = p(lt, 2.3, 2.45, E.out);
    cat.update(lt + 96, { open, zzz: 1 - open });
    const sh = shake(lt, 2.3, 0.6, 22);
    tf(cat.c, { x: sh.x, y: sh.y });
    tf(sh1, { o: p(lt, 0.3, 0.9) * (1 - p(lt, 2.2, 2.3)) });
    pop(bub, lt, 2.3, { r: 10 });
    pop(line, lt, 2.7, { r: -3 });
    root.style.opacity = 1 - p(lt, 3.65, 4.0, E.lin);
  };
});

const flash = el(stage, "", "", {}); flash.id = "flash";
const FLASHES = [20, 34.5, 35.25, 36.0, 67.8, 104, 116.3];

// ---------- timeline ----------
let current = null;
function seek(t) {
  for (const s of scenes) {
    const on = t >= s.t0 && t < s.t1;
    if (on) { s.root.style.display = "block"; s.update(t - s.t0); } else s.root.style.display = "none";
  }
  let f = 0; for (const ft of FLASHES) if (t >= ft) f = Math.max(f, 1 - (t - ft) / 0.22);
  flash.style.opacity = clamp(f) * 0.85;
}
window.seek = seek;
window.DUR = DUR;
window.cues = cues;

// fit the 1920x1080 stage into the window
const frame = document.getElementById("frame");
function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); frame.style.transform = `scale(${s}) translate(-50%,-50%)`; frame.style.transformOrigin = "0 0"; frame.style.left = "50%"; frame.style.top = "50%"; frame.style.transform = `translate(-50%,-50%) scale(${s})`; frame.style.transformOrigin = "50% 50%"; }
addEventListener("resize", fit); fit();

window.ready = (async () => {
  await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  await Promise.all(["700 20px Fredoka", "600 20px Fredoka", "500 20px Fredoka", "800 20px Nunito", "900 20px Nunito", "700 20px Nunito", "20px 'Courier Prime'"].map((f) => document.fonts.load(f)));
  await document.fonts.ready;
  return true;
})();

const params = new URLSearchParams(location.search);
if (params.has("render")) document.body.classList.add("render");
seek(Number(params.get("t") ?? 0.01));

// live playback with the code-made soundtrack
const btn = document.getElementById("play");
btn.onclick = async () => {
  btn.style.display = "none";
  const start = Number(params.get("t") ?? 0);
  const ctx = new AudioContext();
  const buf = await window.renderMusic(ctx.sampleRate);
  const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
  const t0 = ctx.currentTime + 0.1; src.start(t0, start);
  const loop = () => { const t = ctx.currentTime - t0 + start; seek(Math.max(0, t)); if (t < DUR) requestAnimationFrame(loop); else btn.style.display = "block"; };
  loop();
};

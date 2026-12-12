// Renders the trailer page into an MP4, frame by frame, with headless Edge or Chrome + ffmpeg.
//   node trailer/render.mjs video [fps=30] [out=trailer/snikisnak-trailer.mp4]
//   node trailer/render.mjs stills 1,5.5,20.3 [outDir]     (quick look at single frames)
//   node trailer/render.mjs serve                          (play it live at http://localhost:5180/trailer/)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT ?? 5180), DEBUG = Number(process.env.DEBUG ?? 9334);
const [mode = "video", a1, a2] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// tiny static server, so fonts and images load like on a real site
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".mp4": "video/mp4" };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    const idx = path.join(f, "index.html");
    if (fs.existsSync(idx)) { res.writeHead(200, { "content-type": "text/html" }); return fs.createReadStream(idx).pipe(res); }
    res.writeHead(404); return res.end();
  }
  const type = TYPES[path.extname(f)] ?? "application/octet-stream", size = fs.statSync(f).size;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
  if (m) { // video needs byte ranges to seek
    const a = m[1] ? Number(m[1]) : size - Number(m[2]), b = m[1] && m[2] ? Number(m[2]) : size - 1;
    res.writeHead(206, { "content-type": type, "content-range": `bytes ${a}-${b}/${size}`, "accept-ranges": "bytes", "content-length": b - a + 1 });
    return fs.createReadStream(f, { start: a, end: b }).pipe(res);
  }
  res.writeHead(200, { "content-type": type, "accept-ranges": "bytes", "content-length": size });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(PORT, r));
if (mode === "serve") { console.log(`open http://localhost:${PORT}/trailer/`); await new Promise(() => {}); }

// the cat is the game's own model, so trailer/cat3d.ts has to be compiled before the page loads
const { ensureCat3d } = await import("./ensure-cat3d.mjs");
await ensureCat3d();

const BROWSERS = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"];
const exe = BROWSERS.find((b) => fs.existsSync(b));
const prof = path.join(process.env.TEMP ?? "/tmp", "snikisnak-trailer-prof-" + DEBUG);
const browser = spawn(exe, ["--headless=new", `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${prof}`, "--hide-scrollbars", "--window-size=1920,1080", "--force-device-scale-factor=1", "--mute-audio", "about:blank"], { stdio: "ignore" });

let targets;
for (let i = 0; i < 200 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${DEBUG}/json`)).json(); } catch { await sleep(150); } }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pending = new Map();
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result?.result?.value; };

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: `http://localhost:${PORT}/trailer/${process.env.PAGE ?? "index.html"}?render` });
for (let i = 0; i < 200; i++) { try { if (await js("typeof window.ready !== 'undefined' && document.readyState === 'complete'")) break; } catch {} await sleep(100); }
await js("window.ready");
const DUR = await js("window.DUR");
const shot = async (t, q = 92) => {
  await js(`Promise.resolve(seek(${t})).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))`);
  const r = await send("Page.captureScreenshot", { format: "jpeg", quality: q, optimizeForSpeed: true });
  return Buffer.from(r.result.data, "base64");
};

if (mode === "stills") {
  const out = a2 ?? path.join(ROOT, "trailer", "stills"); fs.mkdirSync(out, { recursive: true });
  for (const t of a1.split(",").map(Number)) { fs.writeFileSync(path.join(out, `t${t.toFixed(2)}.jpg`), await shot(t, 85)); }
  console.log("stills in", out);
} else if (mode === "audio") {
  // just the soundtrack:  node render.mjs audio out.wav
  const len = await js("renderWavBase64()");
  let b64 = ""; for (let i = 0; i < len; i += 4_000_000) b64 += await js(`window.__wav.slice(${i}, ${i + 4_000_000})`);
  fs.writeFileSync(path.resolve(a1), Buffer.from(b64, "base64")); console.log("audio ok");
} else if (mode === "clip") {
  // one silent clip:  node render.mjs clip t0-t1 out.mp4   (30 fps)
  const [c0, c1] = a1.split("-").map(Number), fps = 30;
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-threads", "4", "-pix_fmt", "yuv420p", path.resolve(a2)], { stdio: ["pipe", "inherit", "inherit"] });
  const f0 = Math.round(c0 * fps), f1 = Math.round(c1 * fps);
  for (let f = f0; f < f1; f++) { const buf = await shot(f / fps); if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r)); }
  ff.stdin.end(); await new Promise((r) => ff.on("close", r));
  console.log("clip done:", a2);
} else {
  const fps = Number(a1 ?? 30), out = path.resolve(a2 ?? path.join(ROOT, "trailer", "snikisnak-trailer.mp4"));
  const wavPath = out.replace(/\.mp4$/, ".wav"), silent = out.replace(/\.mp4$/, ".silent.mp4");
  // soundtrack first
  const len = await js("renderWavBase64()");
  let b64 = ""; for (let i = 0; i < len; i += 4_000_000) b64 += await js(`window.__wav.slice(${i}, ${i + 4_000_000})`);
  fs.writeFileSync(wavPath, Buffer.from(b64, "base64")); console.log("audio ok");
  // then every frame, piped straight into ffmpeg
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-threads", "4", "-pix_fmt", "yuv420p", silent], { stdio: ["pipe", "inherit", "inherit"] });
  const N = Math.round(DUR * fps), t0 = Date.now();
  for (let f = 0; f < N; f++) {
    const buf = await shot(f / fps);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (f % 150 === 0) console.log(`frame ${f}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end(); await new Promise((r) => ff.on("close", r));
  await new Promise((r) => spawn("ffmpeg", ["-y", "-loglevel", "error", "-i", silent, "-i", wavPath, "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", out], { stdio: "inherit" }).on("close", r));
  fs.rmSync(silent); console.log("done:", out);
}
ws.close(); browser.kill(); server.close(); process.exit(0);

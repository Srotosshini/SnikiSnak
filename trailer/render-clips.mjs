// Renders the trailer as separate clips in parallel (one headless browser each), adds the
// matching slice of the soundtrack to each, then joins them into the full trailer.
//   node trailer/render-clips.mjs
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(DIR, "clips");
fs.mkdirSync(OUT, { recursive: true });
const CLIPS = [
  [0, 22.5, "01-intro-queen-title"], [22.5, 40, "02-crew"], [40, 60, "03-gameplay-montage"], [60, 78, "04-guard-and-rooms"],
  [78, 88, "05-how-to-play"], [88, 104, "06-design-notes"], [104, 118, "07-credits-ending"],
];
const run = (args, env = {}) => new Promise((res, rej) => {
  const p = spawn(args[0], args.slice(1), { stdio: "inherit", env: { ...process.env, ...env } });
  p.on("close", (c) => (c === 0 ? res() : rej(new Error(args.join(" ") + " exited " + c))));
});
const wav = path.join(OUT, "soundtrack.wav");
const t0 = Date.now();
const audio = run(["node", path.join(DIR, "render.mjs"), "audio", wav], { PORT: "5190", DEBUG: "9340" });
const one = async ([a, b, name], i) => {
    const silent = path.join(OUT, name + ".silent.mp4");
    await run(["node", path.join(DIR, "render.mjs"), "clip", `${a}-${b}`, silent], { PORT: String(5191 + i), DEBUG: String(9341 + i) });
    await audio;
    await run(["ffmpeg", "-y", "-loglevel", "error", "-i", silent, "-ss", String(a), "-t", String(b - a), "-i", wav, "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", path.join(OUT, name + ".mp4")]);
    console.log(`${name} ready after ${((Date.now() - t0) / 1000).toFixed(0)}s`);
};
// 4 at a time, so the encoders do not run out of memory
const queue = CLIPS.map((c, i) => [c, i]);
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const [c, i] = queue.shift(); await one(c, i); } }));
// the full trailer: join the silent clips, then lay the whole soundtrack over it
const list = path.join(OUT, "list.txt");
fs.writeFileSync(list, CLIPS.map(([, , n]) => `file '${path.join(OUT, n + ".silent.mp4").replace(/\\/g, "/")}'`).join("\n"));
await run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-i", wav, "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
  "-shortest", "-movflags", "+faststart", path.join(DIR, "snikisnak-trailer.mp4")]);
for (const [, , n] of CLIPS) fs.rmSync(path.join(OUT, n + ".silent.mp4"));
fs.rmSync(list);
console.log(`all done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);

// The cozy night sky behind the menus: a crescent moon and twinkling stars.
// Plain DOM shapes (no images, no emoji), placed by a fixed seed so the sky
// looks the same every time.

import { el } from "./dom";

const STARS = 26;

export function nightSky(parent: HTMLElement): HTMLDivElement {
  const sky = el("div", "night-sky", parent);
  sky.setAttribute("aria-hidden", "true");
  el("div", "moon", sky);
  let seed = 7;
  const rnd = (): number => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let i = 0; i < STARS; i++) {
    const s = el("span", i % 4 === 0 ? "sky-star big" : "sky-star", sky);
    s.style.left = `${(rnd() * 100).toFixed(1)}%`;
    s.style.top = `${(rnd() * 100).toFixed(1)}%`;
    s.style.animationDelay = `${(rnd() * 3).toFixed(2)}s`;
    s.style.animationDuration = `${(2 + rnd() * 2.5).toFixed(2)}s`;
  }
  return sky;
}

/** The logo as bouncy letters in pastel colours. */
export function bouncyLogo(parent: HTMLElement, text: string, className = "logo cozy-logo"): HTMLHeadingElement {
  const h = el("h1", className, parent);
  h.setAttribute("aria-label", text);
  [...text].forEach((ch, i) => {
    const s = el("span", `logo-letter c${i % 4}`, h, ch);
    s.setAttribute("aria-hidden", "true");
    s.style.animationDelay = `${(i * 0.09).toFixed(2)}s`;
  });
  return h;
}

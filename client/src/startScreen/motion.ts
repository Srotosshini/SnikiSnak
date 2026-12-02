// "Reduce motion" (Start Screen Brief, Section 4, "Accessibility"): when the
// player's system asks for less motion, the start screen drops the camera sway
// and parallax, the hover pop, and turns the "Shhh!" moment into just the eye
// opening and closing. Read live, so changing the setting takes effect at once.

const query = typeof window !== "undefined" && typeof window.matchMedia === "function"
  ? window.matchMedia("(prefers-reduced-motion: reduce)")
  : null;

export const reducedMotion = (): boolean => query?.matches ?? false;

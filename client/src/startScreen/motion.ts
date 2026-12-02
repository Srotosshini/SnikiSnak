// reduce motion: calmer start screen if the system asks for it

const query = typeof window !== "undefined" && typeof window.matchMedia === "function"
  ? window.matchMedia("(prefers-reduced-motion: reduce)")
  : null;

export const reducedMotion = (): boolean => query?.matches ?? false;

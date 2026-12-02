// Saved progress (PLAN.md Sections 8 and 13): the best stars per level and the
// highest unlocked level. Pure maths here; the client keeps it in localStorage.

export interface Progress {
  /** The highest level you can start (1 = only the first). */
  unlocked: number;
  /** Best stars per level id (1–3). Missing = never finished. */
  best: Record<number, number>;
}

export const freshProgress = (): Progress => ({ unlocked: 1, best: {} });

/** A level was won: keep the better star count and unlock the next level. */
export function recordWin(p: Progress, level: number, stars: number, levelCount: number): Progress {
  if (!Number.isInteger(level) || level < 1 || level > levelCount) return p;
  const s = Math.max(1, Math.min(3, Math.round(stars)));
  return {
    unlocked: Math.min(levelCount, Math.max(p.unlocked, level + 1)),
    best: { ...p.best, [level]: Math.max(p.best[level] ?? 0, s) },
  };
}

export const isUnlocked = (p: Progress, level: number): boolean => level >= 1 && level <= p.unlocked;

/** Everything open (for demos and play-testing). */
export const unlockAll = (p: Progress, levelCount: number): Progress => ({ ...p, unlocked: Math.max(p.unlocked, levelCount) });

/** Turn whatever was saved (maybe old or broken) into a valid Progress. */
export function readProgress(raw: unknown, levelCount: number): Progress {
  const p = freshProgress();
  if (!raw || typeof raw !== "object") return p;
  const r = raw as { unlocked?: unknown; best?: unknown };
  if (typeof r.unlocked === "number" && Number.isFinite(r.unlocked)) {
    p.unlocked = Math.max(1, Math.min(levelCount, Math.floor(r.unlocked)));
  }
  if (r.best && typeof r.best === "object") {
    for (const [k, v] of Object.entries(r.best as Record<string, unknown>)) {
      const id = Number(k);
      if (Number.isInteger(id) && id >= 1 && id <= levelCount && typeof v === "number" && v >= 1) {
        p.best[id] = Math.min(3, Math.floor(v));
      }
    }
  }
  return p;
}

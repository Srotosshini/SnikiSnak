// saved progress in this browser

import { LEVELS, type Progress, readProgress, recordWin, unlockAll } from "@snikisnak/shared";

const KEY = "snikisnak.progress";

let current: Progress = load();

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    return readProgress(raw ? JSON.parse(raw) : null, LEVELS.length);
  } catch {
    return readProgress(null, LEVELS.length);
  }
}

function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* private window: it just won't stick */ }
}

export const progress = (): Progress => current;

export function saveWin(level: number, stars: number): void {
  current = recordWin(current, level, stars, LEVELS.length);
  save();
}

export function unlockAllLevels(): void {
  current = unlockAll(current, LEVELS.length);
  save();
}

// fill a level <select>
export function fillLevelOptions(select: HTMLSelectElement, current: number | null): void {
  const p = progress();
  for (const l of LEVELS) {
    const stars = p.best[l.id];
    const open = l.id <= p.unlocked || l.id === current;
    const label = `${l.id}. ${l.name}${stars ? `  ${"★".repeat(stars)}${"☆".repeat(3 - stars)}` : ""}${open ? "" : "  (locked)"}`;
    const o = document.createElement("option");
    o.value = String(l.id);
    o.textContent = label;
    o.disabled = !open;
    select.appendChild(o);
  }
}

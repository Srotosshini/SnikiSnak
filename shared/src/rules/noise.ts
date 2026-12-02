// noise sources

import { TUNING } from "../tuning.js";
import type { NoiseKind } from "../types.js";
import type { Carry } from "./movement.js";
import { type Grid, type Vec2, wallBetween } from "../grid.js";

export interface Noise { radius: number; loudness: number; }

export interface NoiseEvent extends Noise { x: number; z: number; kind: NoiseKind; }

const pair = ([radius, loudness]: readonly [number, number]): Noise => ({ radius, loudness });

// the noise of one footstep
export function footstepNoise(sneaking: boolean, carry: Carry): Noise {
  const n = TUNING.noise;
  if (carry === "croissant") return pair(sneaking ? n.croissantSneak : n.croissant);
  if (carry === "heavy") return pair(sneaking ? n.heavySneak : n.heavy);
  return pair(sneaking ? n.sneak : n.walk);
}

// seconds between footsteps while moving
export function stepInterval(sneaking: boolean): number {
  return sneaking ? TUNING.noise.sneakStepEvery : TUNING.noise.stepEvery;
}

// stepping onto a squeaky board (~)
export function squeakNoise(sneaking: boolean): Noise {
  return pair(sneaking ? TUNING.noise.squeakSneak : TUNING.noise.squeak);
}

// Kiwi's cover makes a teammate's noise smaller and quieter
export function covered(noise: Noise, isCovered: boolean): Noise {
  if (!isCovered) return noise;
  const m = TUNING.noise.coverMult;
  return { radius: noise.radius * m, loudness: noise.loudness * m };
}

// how much alert the cat gains from a noise
export function hearingGain(g: Grid, listener: Vec2, noise: NoiseEvent, hearingMult: number): number {
  let effective = noise.radius * hearingMult;
  if (wallBetween(g, listener, noise)) effective *= TUNING.noise.wallMult;
  if (effective <= 0) return 0;
  const d = Math.hypot(noise.x - listener.x, noise.z - listener.z);
  if (d > effective) return 0;
  return noise.loudness * (1 - d / effective);
}

// counts time while a player moves and says when the next footstep lands
export class StepTimer {
  private t = 0;

  // advance by dt, returns true when a footstep lands this tick
  update(dt: number, moving: boolean, sneaking: boolean): boolean {
    if (!moving) { this.t = 0; return false; }
    this.t += dt;
    const every = stepInterval(sneaking);
    if (this.t >= every) { this.t -= every; return true; }
    return false;
  }
}

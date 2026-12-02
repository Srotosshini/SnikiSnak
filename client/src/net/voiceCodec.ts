// squashes voice into small packets so it can go through the game server.
// 16 kHz, 8-bit mu-law (same trick old phones use)

import { TUNING } from "@snikisnak/shared";

const MU = 255;

export function encode(samples: Float32Array): Uint8Array {
  const out = new Uint8Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    const y = Math.sign(x) * Math.log1p(MU * Math.abs(x)) / Math.log1p(MU);
    out[i] = Math.round((y + 1) * 127.5);
  }
  return out;
}

export function decode(bytes: Uint8Array): Float32Array<ArrayBuffer> {
  const out = new Float32Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    const y = bytes[i] / 127.5 - 1;
    out[i] = Math.sign(y) * (Math.pow(1 + MU, Math.abs(y)) - 1) / MU;
  }
  return out;
}

// takes mic audio at whatever rate the browser runs at, gives back full packets at 16 kHz
export class Packer {
  private sum = 0;
  private count = 0;
  private phase = 0;
  private filled = 0;
  private readonly packet = new Float32Array(Math.round(TUNING.voice.rate * TUNING.voice.packet));

  constructor(private readonly inputRate: number) {}

  push(input: Float32Array): Float32Array[] {
    const done: Float32Array[] = [];
    for (const v of input) {
      // average the samples that land in one output sample
      this.sum += v;
      this.count++;
      this.phase += TUNING.voice.rate / this.inputRate;
      if (this.phase < 1) continue;
      this.phase -= 1;
      this.packet[this.filled++] = this.sum / this.count;
      this.sum = 0;
      this.count = 0;
      if (this.filled === this.packet.length) {
        done.push(this.packet.slice());
        this.filled = 0;
      }
    }
    return done;
  }
}

export function loudness(samples: Float32Array): number {
  let sum = 0;
  for (const v of samples) sum += v * v;
  return Math.sqrt(sum / Math.max(1, samples.length));
}

import { describe, expect, it } from "vitest";
import { TUNING } from "@snikisnak/shared";
import { Packer, decode, encode, loudness } from "../src/net/voiceCodec";

const tone = (n: number, rate: number): Float32Array => Float32Array.from({ length: n }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 300 * i) / rate));

describe("voice packets", () => {
  it("sound the same after encode and decode", () => {
    const a = tone(640, 16000);
    const b = decode(encode(a));
    for (let i = 0; i < a.length; i++) expect(Math.abs(a[i] - b[i])).toBeLessThan(0.01);
  });

  it("silence stays silent", () => {
    expect(loudness(decode(encode(new Float32Array(640))))).toBeLessThan(0.001);
  });

  for (const rate of [16000, 44100, 48000]) {
    it(`one second at ${rate} Hz makes one second of packets`, () => {
      const p = new Packer(rate);
      const all = tone(rate, rate);
      const out: Float32Array[] = [];
      for (let i = 0; i < all.length; i += 128) out.push(...p.push(all.subarray(i, i + 128)));
      const expected = 1 / TUNING.voice.packet;
      expect(Math.abs(out.length - expected)).toBeLessThanOrEqual(1);
      expect(loudness(out[5])).toBeGreaterThan(0.15);
    });
  }

  it("fit in the server's size limit", () => {
    expect(TUNING.voice.rate * TUNING.voice.packet).toBeLessThanOrEqual(TUNING.voice.maxBytes);
  });
});

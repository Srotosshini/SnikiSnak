// one AudioContext and the mixer buses. master → music, sfx, blips, voice (chat), ui

export type BusName = "music" | "sfx" | "blips" | "voice" | "ui";

export class AudioBus {
  readonly ctx: AudioContext;
  readonly master: GainNode;
  private readonly buses: Record<BusName, GainNode>;

  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    const make = (): GainNode => {
      const g = this.ctx.createGain();
      g.connect(this.master);
      return g;
    };
    this.buses = { music: make(), sfx: make(), blips: make(), voice: make(), ui: make() };

    // unlock on the first click or key press
    const unlock = (): void => { void this.unlock(); };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
  }

  bus(name: BusName): GainNode {
    return this.buses[name];
  }

  async unlock(): Promise<void> {
    if (this.ctx.state !== "running") await this.ctx.resume().catch(() => undefined);
  }

  setVolume(name: BusName | "master", volume: number): void {
    const node = name === "master" ? this.master : this.buses[name];
    node.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.05);
  }
}

let shared: AudioBus | null = null;

// the one AudioBus for the page
export function audioBus(): AudioBus {
  shared ??= new AudioBus();
  return shared;
}

// voice chat. talks straight to the other browsers when it can, and goes through the game server when it
// can't (lots of school and dorm Wi-Fi blocks direct connections).
//
// the direct part (WebRTC, the room passes the setup messages along). for each pair
// the lower session id makes the offer

import type { Room } from "@colyseus/sdk";
import { TUNING } from "@snikisnak/shared";
import type { AudioBus } from "../audio/AudioBus";
import { settings } from "../settings";
import { Packer, decode, encode, loudness } from "./voiceCodec";

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  // ?relay=1 breaks the direct route on purpose, to test the server one
  iceTransportPolicy: new URLSearchParams(location.search).get("relay") === "1" ? "relay" : "all",
};
const SPEAK_RMS = 0.02;
const SPEAK_ON_MS = 100;
const SPEAK_OFF_MS = 300;
const JAR_LOWPASS_HZ = 700;
// the id the local player's own speaking indicator uses
export const LOCAL_PEER = "local";

// grabs raw mic samples for the server route
const GRABBER = `registerProcessor("mic-grabber", class extends AudioWorkletProcessor {
  process(inputs) { const c = inputs[0][0]; if (c) this.port.postMessage(c.slice()); return true; }
});`;

type Signal =
  | { type: "offer"; sdp: string }
  | { type: "answer"; sdp: string }
  | { type: "ice"; candidate: RTCIceCandidateInit };

interface Peer {
  id: string;
  pc: RTCPeerConnection;
  audio: HTMLAudioElement | null;
  source: MediaStreamAudioSourceNode | null;
  // both routes end up here
  input: GainNode;
  gain: GainNode;
  // when the next packet from the server should start playing
  playAt: number;
  retries: number;
  // jar muffle (low-pass) or walkie-talkie (band-pass), or passes straight through
  filter: BiquadFilterNode;
  walkie: WaveShaperNode;
  meter: Meter;
  pendingIce: RTCIceCandidateInit[];
  jarred: boolean;
}

// watches one stream's loudness to tell when someone is speaking
class Meter {
  private readonly analyser: AnalyserNode;
  private readonly data: Float32Array<ArrayBuffer>;
  private aboveSince = 0;
  private belowSince = 0;
  speaking = false;
  level = 0;

  constructor(ctx: AudioContext, source: AudioNode) {
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.data = new Float32Array(this.analyser.fftSize);
    source.connect(this.analyser);
  }

  // returns true when the speaking state changed
  sample(now: number): boolean {
    this.analyser.getFloatTimeDomainData(this.data);
    let sum = 0;
    for (const v of this.data) sum += v * v;
    this.level = Math.sqrt(sum / this.data.length);
    if (this.level > SPEAK_RMS) {
      this.belowSince = 0;
      this.aboveSince ||= now;
      if (!this.speaking && now - this.aboveSince >= SPEAK_ON_MS) { this.speaking = true; return true; }
    } else {
      this.aboveSince = 0;
      this.belowSince ||= now;
      if (this.speaking && now - this.belowSince >= SPEAK_OFF_MS) { this.speaking = false; return true; }
    }
    return false;
  }
}

export interface VoiceSettings {
  pushToTalk: boolean;
  walkie: boolean;
}

export class Voice {
  private room: Room | null = null;
  private myId = "";
  private local: MediaStream | null = null;
  private localMeter: Meter | null = null;
  private readonly peers = new Map<string, Peer>();
  private speakingCbs: Array<(peerId: string, on: boolean) => void> = [];
  private stateCbs: Array<() => void> = [];
  private ptt = false;
  private muted = false;
  private timer = 0;
  private offRtc: (() => void) | null = null;
  private offVoice: (() => void) | null = null;
  private asking: Promise<boolean> | null = null;
  private micNodes: AudioNode[] = [];
  private loudAt = -Infinity;
  // why there is no mic: "" (fine), "denied", "missing" or "skipped"
  micError = "";
  settings: VoiceSettings = { pushToTalk: true, walkie: false };

  constructor(private readonly bus: AudioBus) {}

  // start listening for signalling
  init(room: Room): void {
    this.room = room;
    this.myId = room.sessionId;
    this.offRtc = room.onMessage("rtc", (m: { from: string; data: Signal }) => void this.onSignal(m.from, m.data));
    this.offVoice = room.onMessage("voice", (m: { from: string; data: Uint8Array }) => this.playPacket(m.from, m.data));
    this.timer = window.setInterval(() => this.sampleMeters(), 50);
    // until a mic is on, others see a crossed-out mic
    this.sendMicState();
  }

  get hasMic(): boolean { return !!this.local; }
  get isMuted(): boolean { return this.muted; }
  get isTalking(): boolean { return this.trackEnabled(); }
  // the local mic level, 0..~0.5, for the lobby's Test mic meter
  get micLevel(): number { return this.localMeter?.level ?? 0; }

  // ask for the microphone (from a click: browsers need a user gesture)
  askMic(): Promise<boolean> {
    if (this.local) return Promise.resolve(true);
    this.asking ??= this.openMic().finally(() => { this.asking = null; });
    return this.asking;
  }

  // picked another mic in Settings
  async switchMic(): Promise<void> {
    await this.asking;
    if (!this.local) return;
    for (const t of this.local.getTracks()) t.stop();
    this.local = null;
    await this.askMic();
  }

  private async openMic(): Promise<boolean> {
    const deviceId = settings().micDevice;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(deviceId ? { deviceId } : {}) },
      });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      this.micError = name === "NotFoundError" ? "missing" : "denied";
      this.sendMicState();
      this.changed();
      return false;
    }
    // left the room while the browser was still asking
    if (!this.room) { for (const t of stream.getTracks()) t.stop(); return false; }
    this.useStream(stream);
    return true;
  }

  // never ask for the mic (?nomic=1)
  skipMic(): void {
    this.micError = "skipped";
    this.sendMicState();
    this.changed();
  }

  // use a stream you made yourself instead of the microphone
  useStream(stream: MediaStream): void {
    this.local = stream;
    this.micError = "";
    void this.bus.unlock();
    for (const n of this.micNodes) n.disconnect();
    const source = this.bus.ctx.createMediaStreamSource(stream);
    this.micNodes = [source];
    this.localMeter = new Meter(this.bus.ctx, source);
    void this.grabMic(source).catch((err) => console.warn("voice through the server won't work", err));
    this.applyTrackState();
    // start sending on connections that already exist
    const track = stream.getAudioTracks()[0];
    for (const p of this.peers.values()) {
      const t = p.pc.getTransceivers().find((x) => x.receiver.track.kind === "audio");
      if (t) void t.sender.replaceTrack(track).catch(() => undefined);
    }
    this.sendMicState();
    this.changed();
  }

  // how each friend hears us, for debugging: "direct" or "server"
  get routes(): Record<string, string> {
    return Object.fromEntries([...this.peers.values()].map((p) => [p.id, p.pc.connectionState === "connected" ? "direct" : "server"]));
  }

  // make sure there is a connection to each of these players, and none to anyone else
  syncPeers(ids: readonly string[]): void {
    for (const id of ids) if (id !== this.myId && !this.peers.has(id)) this.connectTo(id);
    for (const id of [...this.peers.keys()]) if (!ids.includes(id)) this.closePeer(id);
  }

  // set up a connection. The lower session id sends the offer, the other waits for it
  connectTo(peerId: string): void {
    if (peerId === this.myId || this.peers.has(peerId)) return;
    const peer = this.makePeer(peerId);
    if (this.myId < peerId) void this.makeOffer(peer);
  }

  setPushToTalk(down: boolean): void {
    this.ptt = down;
    this.applyTrackState();
    this.changed();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyTrackState();
    this.sendMicState();
    this.changed();
  }

  setSettings(s: Partial<VoiceSettings>): void {
    this.settings = { ...this.settings, ...s };
    this.applyTrackState();
    for (const p of this.peers.values()) this.applyFilter(p);
    this.changed();
  }

  setPeerVolume(peerId: string, volume: number): void {
    const p = this.peers.get(peerId);
    p?.gain.gain.setTargetAtTime(volume, this.bus.ctx.currentTime, 0.05);
  }

  // a jarred player sounds like they're stuck in a jar
  setPeerJarred(peerId: string, jarred: boolean): void {
    const p = this.peers.get(peerId);
    if (!p || p.jarred === jarred) return;
    p.jarred = jarred;
    this.applyFilter(p);
  }

  onSpeaking(cb: (peerId: string, on: boolean) => void): void {
    this.speakingCbs.push(cb);
  }

  // called when mic, mute or talking state changes (for the HUD)
  onChange(cb: () => void): void {
    this.stateCbs.push(cb);
  }

  dispose(): void {
    window.clearInterval(this.timer);
    this.offRtc?.();
    this.offVoice?.();
    this.room = null;
    for (const n of this.micNodes) n.disconnect();
    this.micNodes = [];
    for (const id of [...this.peers.keys()]) this.closePeer(id);
    for (const t of this.local?.getTracks() ?? []) t.stop();
    this.local = null;
    this.speakingCbs = [];
    this.stateCbs = [];
  }


  private async grabMic(source: AudioNode): Promise<void> {
    const ctx = this.bus.ctx;
    await loadGrabber(ctx);
    if (!this.micNodes.includes(source)) return; // the mic changed meanwhile
    const grabber = new AudioWorkletNode(ctx, "mic-grabber", { numberOfOutputs: 1 });
    const packer = new Packer(ctx.sampleRate);
    grabber.port.onmessage = (e: MessageEvent<Float32Array>) => { for (const p of packer.push(e.data)) this.sendPacket(p); };
    // it only runs if it leads to the speakers (it outputs silence)
    source.connect(grabber).connect(ctx.destination);
    this.micNodes.push(grabber);
  }

  private sendPacket(samples: Float32Array): void {
    if (!this.room || !this.trackEnabled()) return;
    const to = [...this.peers.values()].filter((p) => p.pc.connectionState !== "connected").map((p) => p.id);
    if (!to.length) return;
    // don't send silence
    const now = performance.now() / 1000;
    if (loudness(samples) > TUNING.voice.gate) this.loudAt = now;
    if (now - this.loudAt > TUNING.voice.hang) return;
    this.room.send("voice", { to, data: encode(samples) });
  }

  private playPacket(from: string, data: Uint8Array): void {
    const p = this.peers.get(from);
    const ctx = this.bus.ctx;
    if (!p || ctx.state !== "running") return;
    const V = TUNING.voice;
    // too far behind: skip a bit instead of lagging forever
    if (p.playAt > ctx.currentTime + V.maxBehind) return;
    if (p.playAt < ctx.currentTime) p.playAt = ctx.currentTime + V.buffer;
    const samples = decode(data);
    const buffer = ctx.createBuffer(1, samples.length, V.rate);
    buffer.copyToChannel(samples, 0);
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(p.input);
    node.start(p.playAt);
    p.playAt += buffer.duration;
  }

  private trackEnabled(): boolean {
    return !!this.local && !this.muted && (this.settings.pushToTalk ? this.ptt : true);
  }

  private applyTrackState(): void {
    const on = this.trackEnabled();
    for (const t of this.local?.getAudioTracks() ?? []) t.enabled = on;
  }

  private sendMicState(): void {
    this.room?.send("mic", { muted: this.muted || !this.local });
  }

  private changed(): void {
    for (const cb of this.stateCbs) cb();
  }

  private makePeer(id: string): Peer {
    const ctx = this.bus.ctx;
    const input = ctx.createGain();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const walkie = ctx.createWaveShaper();
    walkie.curve = distortionCurve(8);
    input.connect(gain);
    gain.connect(filter);
    filter.connect(walkie);
    walkie.connect(this.bus.bus("voice"));
    const peer: Peer = {
      id, pc: new RTCPeerConnection(RTC_CONFIG), audio: null, source: null, input, gain, filter, walkie,
      meter: new Meter(ctx, input), pendingIce: [], jarred: false, playAt: 0, retries: 0,
    };
    this.applyFilter(peer);
    this.listen(peer);
    this.peers.set(id, peer);
    return peer;
  }

  // throw away the old connection and start a new one (the sound nodes stay)
  private resetPc(peer: Peer): void {
    peer.pc.close();
    peer.source?.disconnect();
    peer.source = null;
    if (peer.audio) peer.audio.srcObject = null;
    peer.audio = null;
    peer.pendingIce = [];
    peer.pc = new RTCPeerConnection(RTC_CONFIG);
    this.listen(peer);
  }

  private listen(peer: Peer): void {
    const ctx = this.bus.ctx;
    const pc = peer.pc;
    pc.onicecandidate = (e) => {
      if (e.candidate) this.signal(peer.id, { type: "ice", candidate: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      // Chrome plays nothing unless the stream is also on a muted <audio>
      const audio = new Audio();
      audio.srcObject = stream;
      audio.muted = true;
      void audio.play().catch(() => undefined);
      peer.audio = audio;
      peer.source?.disconnect();
      peer.source = ctx.createMediaStreamSource(stream);
      peer.source.connect(peer.input);
    };
    pc.onconnectionstatechange = () => {
      console.log(`voice with ${peer.id}: ${pc.connectionState}`);
      // the lower id tries again a few times, the server route covers it meanwhile
      if (pc.connectionState === "failed" && this.myId < peer.id && peer.retries++ < TUNING.voice.retries) {
        this.resetPc(peer);
        void this.makeOffer(peer);
      }
    };
  }

  private async makeOffer(peer: Peer): Promise<void> {
    const track = this.local?.getAudioTracks()[0];
    const t = peer.pc.addTransceiver("audio", { direction: "sendrecv" });
    if (track) await t.sender.replaceTrack(track);
    const offer = await peer.pc.createOffer();
    await peer.pc.setLocalDescription(offer);
    this.signal(peer.id, { type: "offer", sdp: offer.sdp ?? "" });
  }

  private async onSignal(from: string, data: Signal): Promise<void> {
    try {
      let peer = this.peers.get(from);
      if (data.type === "offer") {
        if (!peer) peer = this.makePeer(from);
        // a second offer means they started over
        else if (peer.pc.remoteDescription) this.resetPc(peer);
        await peer.pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
        // send our mic on the transceiver the offer created
        const track = this.local?.getAudioTracks()[0];
        const t = peer.pc.getTransceivers().find((x) => x.receiver.track.kind === "audio");
        if (t) { t.direction = "sendrecv"; if (track) await t.sender.replaceTrack(track); }
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        this.signal(from, { type: "answer", sdp: answer.sdp ?? "" });
        await this.flushIce(peer);
      } else if (data.type === "answer" && peer) {
        await peer.pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
        await this.flushIce(peer);
      } else if (data.type === "ice") {
        if (!peer) peer = this.makePeer(from);
        if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(data.candidate);
        else peer.pendingIce.push(data.candidate);
      }
    } catch (err) {
      console.warn("voice signalling problem with", from, err);
    }
  }

  private async flushIce(peer: Peer): Promise<void> {
    for (const c of peer.pendingIce.splice(0)) await peer.pc.addIceCandidate(c).catch(() => undefined);
  }

  private signal(to: string, data: Signal): void {
    this.room?.send("rtc", { to, data });
  }

  private applyFilter(p: Peer): void {
    if (p.jarred) {
      p.filter.type = "lowpass";
      p.filter.frequency.value = JAR_LOWPASS_HZ;
      p.filter.Q.value = 0.7;
    } else if (this.settings.walkie) {
      // walkie-talkie: roughly 400–3000 Hz (a band-pass centred near 1.1 kHz)
      p.filter.type = "bandpass";
      p.filter.frequency.value = 1100;
      p.filter.Q.value = 0.5;
    } else {
      p.filter.type = "allpass";
    }
    p.walkie.curve = this.settings.walkie && !p.jarred ? distortionCurve(8) : null;
  }

  private sampleMeters(): void {
    const now = performance.now();
    if (this.localMeter && this.localMeter.sample(now)) this.emitSpeaking(LOCAL_PEER, this.localMeter.speaking && this.trackEnabled());
    for (const p of this.peers.values()) {
      if (p.meter.sample(now)) this.emitSpeaking(p.id, p.meter.speaking);
    }
  }

  private emitSpeaking(id: string, on: boolean): void {
    for (const cb of this.speakingCbs) cb(id, on);
  }

  private closePeer(id: string): void {
    const p = this.peers.get(id);
    if (!p) return;
    p.pc.close();
    p.source?.disconnect();
    p.input.disconnect();
    p.walkie.disconnect();
    if (p.audio) p.audio.srcObject = null;
    this.peers.delete(id);
    this.emitSpeaking(id, false);
  }
}

// a gentle distortion curve for the walkie-talkie filter
function distortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 256;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

const SETTINGS_KEY = "snikisnak.voice";

export function loadVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { pushToTalk: true, walkie: false, ...(JSON.parse(raw) as Partial<VoiceSettings>) };
  } catch { /* fine */ }
  return { pushToTalk: true, walkie: false };
}

export function saveVoiceSettings(s: VoiceSettings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* fine */ }
}

const loaded = new WeakMap<AudioContext, Promise<void>>();
function loadGrabber(ctx: AudioContext): Promise<void> {
  let p = loaded.get(ctx);
  if (!p) {
    const url = URL.createObjectURL(new Blob([GRABBER], { type: "text/javascript" }));
    p = ctx.audioWorklet.addModule(url);
    loaded.set(ctx, p);
  }
  return p;
}

// the Colyseus connection

import { Client, type Room } from "@colyseus/sdk";
import type { JoinOptions } from "@snikisnak/shared";

// what the client reads from the synced state
export interface PlayerView {
  id: string; owner: string; name: string; role: string; ready: boolean; connected: boolean;
  x: number; z: number; facing: number; moving: boolean; sneaking: boolean;
  hidden: boolean; seen: number; jarred: boolean; rescue: number; carrying: string;
  mode: string; holdKind: string; hold: number; micOff: boolean;
  // Kiwi's food colour ("" = leaf green) and the seconds it has left
  color: string; colorLeft: number;
  // Mochi's cheek pouch: food kinds, oldest first, comma-separated
  pouch: string;
}
// a food spot (Level 5)
export interface FoodView { id: string; kind: string; x: number; z: number; ready: boolean; }
export interface DoorView { id: string; open: boolean; pick: number; }
export interface CatView {
  x: number; z: number; facing: number; headYaw: number; state: string; alert: number;
  targetId: string; vision: number; bubble: string; bubbleSeq: number;
}
export interface ItemView {
  id: string; kind: string; x: number; z: number; carriedBy: string; onLedge: boolean; visible: boolean;
}
interface MapView<T> {
  size: number;
  get(key: string): T | undefined;
  forEach(cb: (value: T, key: string) => void): void;
}
export interface HeistView {
  phase: string; level: number; run: number; timer: number; skipping: number; hostId: string; code: string; solo: boolean;
  exitReady: boolean; exitHold: number; anyoneJarred: boolean; stars: number;
  // seconds until the counter bell can ring again (Level 3)
  bellWait: number;
  // seconds of lights out left, and the wires already chewed (Level 6)
  lightsOut?: number;
  chewedWires?: string;
  // the Roomba (Level 7)
  roombaOn?: boolean;
  roombaX?: number;
  roombaZ?: number;
  roombaYaw?: number;
  players: MapView<PlayerView>;
  cat: CatView;
  items: MapView<ItemView>;
  doors: MapView<DoorView>;
  food?: MapView<FoodView>;
  toJSON(): unknown;
}

export type HeistRoom = Room<unknown, HeistView>;

export function serverUrl(params: URLSearchParams): string {
  const override = params.get("server");
  if (override) return override.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
  return import.meta.env.DEV ? `${location.origin}/colyseus` : location.origin;
}

export class Net {
  readonly client: Client;
  room: HeistRoom | null = null;

  constructor(url: string) {
    this.client = new Client(url);
  }

  async host(options: JoinOptions): Promise<HeistRoom> {
    this.room = await this.client.create<HeistView>("heist", options);
    return this.room;
  }

  async join(code: string, options: JoinOptions): Promise<HeistRoom> {
    this.room = await this.client.joinById<HeistView>(code.toUpperCase(), options);
    return this.room;
  }

  async leave(): Promise<void> {
    await this.room?.leave();
    this.room = null;
  }
}

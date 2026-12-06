// the 3D scene for one run of a level. your own character moves right away, everyone else is drawn 100
// ms in the past so they look smooth

import * as THREE from "three";
import {
  type Carry, type FoodKind, type Grid, type InteractExtra, type InteractFood, type InteractFriend, type LevelDef, type OpenSet,
  type Role, type ServerMessages, FOOD_COLOR, ROLES, TUNING, catNearButBlocked, colorFlashing, exitZone, findPath, getLevel, groundFor, hiddenInHideSpot, inZone, interactTarget,
  isWalkableForCat, moveSpeed, levelGrid, parseMap, pouchList, tileCenter, hopDownSpot, ledgeBeside,
  floodFill, inBounds, isWalkableForPlayer, tileIndex, worldToTile,
} from "@snikisnak/shared";
import type { HeistRoom, HeistView, PlayerView } from "../net/Net";
import { INTERP_DELAY_MS, Interp } from "../net/Interp";
import type { Renderer } from "../render/Renderer";
import { ThirdPersonCamera, type WallFace } from "../render/ThirdPersonCamera";
import { LightRig } from "../render/Lights";
import { Effects } from "../render/Effects";
import { PALETTE } from "../render/palette";
import { toonMesh } from "../render/Toon";
import { type DoorView, LEDGE_TOP, WireView, buildLevel } from "./LevelBuilder";
import { CHARACTER_SCALE, Character } from "./Characters";
import { CatView } from "./CatView";
import { JarStage } from "./JarStage";
import { FoodView, ItemView, JarView, ProgressRing, RoombaView } from "./Props";
import { LocalController } from "./LocalController";
import { type DebugPlayer, DevPanel } from "../dev/DevPanel";
import { type AbilityState, type CatMood, Hud, type Prompt, type StatusChip, type TeamMember } from "../ui/Hud";
import { type GoalFlags, PlanPanel } from "../ui/PlanPanel";
import { type WorldTag, WorldTags } from "../ui/WorldTags";
import { GOALS } from "../content/goals";
import { Bubbles } from "../ui/Bubbles";
import { FlowOverlay } from "../ui/FlowOverlay";
import { CHARACTERS } from "../content/characters";
import { hasLine, line } from "../content/script";
import { audio, type GameAudio } from "../audio";
import { Cards } from "../ui/Cards";
import { saveWin } from "../progress";
import { BellPointer } from "../ui/BellPointer";
import { Pings } from "./Pings";

interface Entity {
  id: string;
  character: Character;
  interp: Interp;
  owned: boolean;
  jar: JarView | null;
}

// how high an item sits on each character's back, and where a speech bubble goes
const BACK_HEIGHT: Record<Role, number> = { kiwi: 0.3 * CHARACTER_SCALE, mochi: 0.32 * CHARACTER_SCALE, pip: 0.5 * CHARACTER_SCALE };
const HEAD_HEIGHT: Record<Role, number> = { kiwi: 0.6 * CHARACTER_SCALE, mochi: 0.6 * CHARACTER_SCALE, pip: 0.95 * CHARACTER_SCALE };
// where the third-person camera looks: a little above each character's head
const LOOK_HEIGHT: Record<Role, number> = { kiwi: 0.85 * CHARACTER_SCALE, mochi: 0.85 * CHARACTER_SCALE, pip: 1.1 * CHARACTER_SCALE };

// Kiwi's food colours as palette colours (null = her own leaf green)
function foodHex(color: string): number | null {
  return color === "red" ? PALETTE.jam : color === "yellow" ? PALETTE.cheese : color === "blue" ? PALETTE.blueberry : null;
}
const FOOD_THE: Record<FoodKind, string> = { strawberry: "the strawberry", cheese: "the cheese", blueberry: "the blueberries" };
const FOOD_ONE: Record<FoodKind, string> = { strawberry: "a strawberry", cheese: "some cheese", blueberry: "a blueberry" };
const FOOD_LABEL: Record<string, string> = { strawberry: "Strawberry", cheese: "Cheese", blueberry: "Blueberries" };
// the list item's tag, and how callouts name it
const ITEM_LABEL: Record<string, string> = { croissant: "Golden Croissant", thimble: "Thimble", honey_jar: "Honey", pen_nib: "Pen nib", blue_button: "Button", sock: "Sock" };
const ITEM_SHORT: Record<string, string> = { croissant: "the croissant", thimble: "the thimble", honey_jar: "the honey", pen_nib: "the pen nib", blue_button: "the button", sock: "the sock" };
// world tags further than this from you are hidden
const TAG_RANGE = 9;
// a ping's tag lasts as long as its stamp on the floor (Pings.ts)
const PING_TAG_LIFE = 4;
const PING_LABEL: Record<number, string> = { 1: "Go here", 2: "Cat!", 3: "Wait", 4: "Help!" };
// the "your job" marker hides once you're this close (friends: once you're near enough to cover them)
const GOAL_NEAR = 1.2;

// where the "your job" marker goes, and which normal tag it sits in place of
interface GoalSpot { x: number; y: number; z: number; label: string; replaces: string; near: number; }

// what the team was doing last frame (for the callouts)
interface TeamWatch {
  open: Set<string>;
  carrier: string;
  itemHome: boolean;
  // the list item is out where people can grab it
  itemOut: boolean;
  // lights out (Level 6), the item still up on its ledge, and who's up on a ledge
  dark: boolean;
  onLedge: boolean;
  up: Set<string>;
  bell: boolean;
  picking: boolean;
  latching: boolean;
  // who last worked on a door: "pip" picking or "mochi" at the latch
  opener: string;
  colors: Map<string, string>;
  flashing: boolean;
  pouch: Map<string, number>;
  jarred: Set<string>;
}

export interface GameSceneOptions {
  // show the F1 overlay (dev mode or ?debug=1)
  debug: boolean;
  uiRoot: HTMLElement;
}

export class GameScene {
  readonly level: LevelDef;
  readonly grid: Grid;
  readonly run: number;
  private readonly root = new THREE.Group();
  private readonly entities = new Map<string, Entity>();
  private readonly food = new Map<string, FoodView>();
  // Level 6's wires, by "x,y"
  private readonly wires = new Map<string, WireView>();
  private roomba: RoombaView | null = null;
  private readonly plan: PlanPanel;
  private readonly tags: WorldTags;
  // tags that never move: vents, latches, locked doors, bells, the exit
  private readonly staticTags: WorldTag[] = [];
  // what the team was doing last frame, for the callouts
  private watch: TeamWatch | null = null;
  // pings still showing (4 s), so they can get a tag with the pinger's face
  private readonly recentPings: Array<{ id: number; kind: number; x: number; z: number; from: string; until: number }> = [];
  private pingSeq = 0;
  private readonly items = new Map<string, ItemView>();
  private readonly effects = new Effects();
  private readonly cat: CatView;
  private readonly doors: Map<string, DoorView>;
  private readonly doorRings = new Map<string, ProgressRing>();
  private readonly briefingExtras = new THREE.Group();
  private readonly closeUp: THREE.Group;
  private readonly overview: THREE.Group;
  private readonly camera3p: ThirdPersonCamera;
  // counter bells (Level 3): t counts up after a ring while the dome wobbles
  private readonly bellViews: Array<{ root: THREE.Object3D; dome: THREE.Object3D; ribbon: THREE.Object3D | null; t: number }> = [];
  // shelves, windows and the like: hidden while their wall is cut away
  private readonly wallDecor: THREE.Object3D[] = [];
  // who has the view: the overview, the third-person camera, or the jar stage
  private cameraMode: "overview" | "third" | "stage" = "overview";
  private readonly jarStage: JarStage;
  // letterbox bars for the caught scene
  private readonly jarCut: HTMLDivElement;
  // jarred last frame, per player, to spot the moment someone is caught or freed
  private readonly wasJarred = new Map<string, boolean>();
  // last frame's view of things that trigger juice effects, to spot changes
  private readonly juiceWas = { carrying: new Map<string, string>(), mode: new Map<string, string>(), jarred: new Map<string, boolean>(), cat: "", phase: "", doors: new Set<string>() };
  private zone: Set<number>;
  private zoneKey = "";
  private readonly controller: LocalController;
  private readonly hud: Hud;
  private readonly bellPointer: BellPointer;
  private readonly bellAt = new THREE.Vector3();
  private readonly bubbles: Bubbles;
  private readonly flow: FlowOverlay;
  private readonly dev: DevPanel | null;
  private readonly removeFrame: () => void;
  private readonly unsubscribe: Array<() => void> = [];
  private leftBehind: string[] = [];
  private home: string[] = [];
  private finishTime = 0;
  private readonly sound: GameAudio = audio();
  private readonly lights: LightRig;
  private readonly cards: Cards;
  private readonly pings = new Pings();
  private catBubbleSeq = 0;
  private lastCatPos: { x: number; z: number } | null = null;
  private cardsShownForIntro = false;
  private mouse = { x: 0, y: 0 };
  private readonly onMouse = (e: MouseEvent): void => { this.mouse = { x: e.clientX, y: e.clientY }; };
  private readonly onPingKey = (e: KeyboardEvent): void => this.pingKey(e);
  // player ids currently talking on voice chat
  private readonly talking = new Set<string>();
  private t = 0;

  constructor(private readonly renderer: Renderer, private readonly room: HeistRoom, opts: GameSceneOptions) {
    const state = room.state;
    this.run = state.run;
    this.level = getLevel(state.level);
    this.grid = levelGrid(this.level);
    this.zone = exitZone(this.grid);

    const built = buildLevel(this.level, this.grid);
    this.doors = built.doors;
    this.closeUp = built.closeUp;
    built.root.traverse((o) => { if (o.userData.wall || o.userData.closeOnly) this.wallDecor.push(o); });
    built.root.traverse((o) => {
      const dome = o.name === "shop-bell" ? o.getObjectByName("bell-dome") : undefined;
      if (dome) this.bellViews.push({ root: o, dome, ribbon: o.getObjectByName("bell-ribbon") ?? null, t: 9 });
    });
    this.overview = built.overview;
    this.camera3p = new ThirdPersonCamera(renderer.renderer.domElement, this.grid, () => this.openDoors());
    // always the same planes, so materials never need recompiling when they switch on and off
    renderer.renderer.clippingPlanes = this.camera3p.clips;
    for (const [id, door] of this.doors) {
      const ring = new ProgressRing(PALETTE.cheese, 0.25, 0.34);
      ring.mesh.position.copy(door.centre);
      this.root.add(ring.mesh);
      this.doorRings.set(id, ring);
    }
    this.cat = new CatView(this.grid, this.level.cat.fov);
    this.buildBriefingExtras();
    this.lights = new LightRig(this.level.lights, built.width, built.depth);
    this.jarStage = new JarStage(this.sound);
    this.root.add(this.jarStage.root);
    this.root.add(built.root, this.lights.root, this.effects.root, this.cat.root, this.briefingExtras, this.pings.root);
    renderer.scene.add(this.root);
    renderer.frameRoom(built.width, built.depth);

    // characters this client controls: just its own, or all three in dev mode
    const owned: PlayerView[] = [];
    state.players.forEach((p) => { if (p.owner === room.sessionId) owned.push(p); });
    owned.sort((a, b) => ROLES.indexOf(a.role as Role) - ROLES.indexOf(b.role as Role));
    this.controller = new LocalController(
      this.grid, room,
      owned.map((p) => ({ id: p.id, role: p.role as Role, x: p.x, z: p.z, facing: p.facing })),
      state.solo, () => this.openDoors(), (id) => this.markLocal(id),
    );
    // the camera starts behind your character, looking toward the way out
    const start = this.controller.current;
    if (start && this.grid.exits.length) {
      const ex = this.grid.exits.reduce((n, t) => n + t.x + 0.5, 0) / this.grid.exits.length;
      const ez = this.grid.exits.reduce((n, t) => n + t.y + 0.5, 0) / this.grid.exits.length;
      this.camera3p.yaw = Math.atan2(ex - start.x, ez - start.z);
    }

    this.bellPointer = new BellPointer(opts.uiRoot);
    this.hud = new Hud(opts.uiRoot, (a) => room.send(a.type, a.type === "select" ? { level: a.level } : {}), this.sound);
    this.hud.setLevel(`Level ${this.level.id} — ${this.level.name}`, this.level.listItem?.name ?? null);
    this.plan = new PlanPanel(opts.uiRoot, this.level.id, `Level ${this.level.id} — ${this.level.name}`, this.sound);
    this.tags = new WorldTags(opts.uiRoot);
    this.buildStaticTags();
    for (const w of this.grid.wires) {
      const view = new WireView(this.grid, w);
      this.root.add(view.root);
      this.wires.set(`${w.x},${w.y}`, view);
    }
    this.bubbles = new Bubbles(opts.uiRoot, this.sound.blips);
    this.cards = new Cards(opts.uiRoot, this.sound);
    this.flow = new FlowOverlay(opts.uiRoot, this.level, () => { this.sound.sfx.play("pap", undefined, 1, "ui"); room.send("ready", { ready: true }); },
      this.sound, () => this.showIntroCards());
    this.flow.setRole(this.controller.current?.role ?? "");
    this.jarCut = document.createElement("div");
    this.jarCut.className = "cutscene jar-cut";
    this.jarCut.innerHTML = '<div class="letterbox top"></div><div class="letterbox bottom"></div>';
    this.jarCut.hidden = true;
    opts.uiRoot.appendChild(this.jarCut);
    this.catBubbleSeq = state.cat.bubbleSeq;
    window.addEventListener("mousemove", this.onMouse);
    window.addEventListener("keydown", this.onPingKey);
    this.sound.music.start();

    this.sync(state);
    this.markLocal(this.controller.controlled);
    this.unsubscribe.push(
      room.onMessage("noise", (m: ServerMessages["noise"]) => {
        this.effects.noiseRing(m.x, m.z, m.radius, m.kind);
        this.dev?.logNoise(m.kind, m.radius);
        this.noiseSound(m);
      }),
      room.onMessage("correct", (m: ServerMessages["correct"]) => this.controller.onCorrect(m)),
      room.onMessage("toast", (m: ServerMessages["toast"]) => this.hud.toast(m.text)),
      room.onMessage("bark", (m: ServerMessages["bark"]) => this.showBark(m.who, m.lineId)),
      room.onMessage("complete", (m: ServerMessages["complete"]) => {
        saveWin(this.room.state.level, m.stars);
        this.leftBehind = m.leftBehind;
        this.home = m.home ?? [];
        this.finishTime = m.time ?? 0;
        this.sound.music.jingle();
      }),
      room.onMessage("caught", () => { this.sound.music.sting(); }),
      room.onMessage("sfx", (m: ServerMessages["sfx"]) => {
        this.sound.sfx.play(m.name, m.x !== undefined && m.z !== undefined ? { x: m.x, z: m.z } : undefined);
      }),
      room.onMessage("card", (m: ServerMessages["card"]) => this.cards.show([m.cardId])),
      room.onMessage("ping", (m: ServerMessages["ping"]) => {
        this.pings.add(m.kind, m.x, m.z);
        this.recentPings.push({ id: ++this.pingSeq, kind: m.kind, x: m.x, z: m.z, from: m.from, until: this.t + PING_TAG_LIFE });
        this.sound.sfx.play(`ping${m.kind}`, { x: m.x, z: m.z }, 1, "ui");
      }),
    );

    this.dev = opts.debug ? new DevPanel(this.grid, opts.uiRoot, () => this.debugInfo()) : null;
    if (this.dev) this.root.add(this.dev.root);

    this.removeFrame = renderer.addFrameCallback((dt) => this.frame(dt));
  }

  private openDoors(): OpenSet {
    const open = new Set<string>();
    this.room.state.doors?.forEach((d, id) => { if (d.open) open.add(id); });
    return open;
  }

  private carryOf(p: PlayerView): Carry {
    const item = p.carrying ? this.room.state.items.get(p.carrying) : undefined;
    return item?.kind === "heavy" ? "heavy" : item?.kind === "croissant" ? "croissant" : "none";
  }

  // called on every state patch: add/remove characters and items, record snapshots
  sync(state: HeistView): void {
    const now = performance.now();
    const seen = new Set<string>();
    state.players.forEach((p, id) => {
      seen.add(id);
      let e = this.entities.get(id);
      if (!e) {
        if (!ROLES.includes(p.role as Role)) return;
        const character = new Character(p.role as Role);
        character.setMarker(this.cameraMode === "overview");
        e = { id, character, interp: new Interp(), owned: p.owner === this.room.sessionId, jar: null };
        e.interp.reset({ t: now, x: p.x, z: p.z, facing: p.facing, moving: p.moving, sneaking: p.sneaking });
        character.setPose(p.x, p.z, p.facing);
        this.root.add(character.root);
        this.entities.set(id, e);
      }
      const inVent = p.mode === "vent";
      if (e.owned) {
        this.controller.setFrozen(id, p.jarred || inVent || p.mode === "ledge" || p.mode === "roomba", p.x, p.z);
        this.controller.setCarry(id, this.carryOf(p));
      } else {
        e.interp.push({ t: now, x: p.x, z: p.z, facing: p.facing, moving: p.moving, sneaking: p.sneaking });
        if (inVent) e.interp.reset({ t: now, x: p.x, z: p.z, facing: p.facing, moving: false, sneaking: false });
      }
      e.character.root.visible = !inVent;

      if (p.jarred && !e.jar) { e.jar = new JarView(); this.root.add(e.jar.root); }
      if (!p.jarred && e.jar) { e.jar.root.removeFromParent(); e.jar = null; }
    });
    for (const [id, e] of this.entities) {
      if (!seen.has(id)) {
        e.character.dispose();
        e.jar?.root.removeFromParent();
        this.entities.delete(id);
      }
    }

    state.items.forEach((_item, id) => {
      if (!this.items.has(id)) {
        const view = new ItemView(id, this.level.listItem?.model ?? "box");
        this.root.add(view.root);
        this.items.set(id, view);
      }
    });
    state.doors?.forEach((d, id) => this.doors.get(id)?.setOpen(d.open));
    state.food?.forEach((f, id) => {
      if (this.food.has(id)) return;
      const view = new FoodView(id, f.kind, f.x, f.z);
      this.root.add(view.root);
      this.food.set(id, view);
    });

    this.cat.push(state.cat, now);
  }

  private markLocal(id: string): void {
    for (const e of this.entities.values()) e.character.setLocal(e.id === id);
    this.camera3p.jump();
  }

  // a text chat line, over the head of whoever typed it
  chatBubble(playerId: string, name: string, text: string): void {
    const e = this.entities.get(playerId);
    if (e) this.bubbles.say(e.character.root, HEAD_HEIGHT[e.character.role], name, text, undefined, TUNING.chat.bubble);
  }

  // voice chat speaking indicator: sound waves over that character's head
  setTalking(playerId: string, on: boolean): void {
    if (on) this.talking.add(playerId); else this.talking.delete(playerId);
    const e = this.entities.get(playerId);
    if (e) this.bubbles.setTalking(e.character.root, HEAD_HEIGHT[e.character.role], on);
  }

  // the push-to-talk indicator in the bottom-right corner
  setVoiceState(state: "talking" | "idle" | "muted" | "nomic" | "off", pushToTalk: boolean): void {
    this.hud.setVoice(state, pushToTalk);
  }

  // the id of the character this client controls (for its own speaking indicator)
  get controlledId(): string {
    return this.controller.controlled;
  }

  private showBark(who: Role, lineId: string): void {
    if (!hasLine(lineId)) return;
    const e = [...this.entities.values()].find((x) => x.character.role === who);
    // on the jar stage, the bubble goes over the character there, or floats at the side if they aren't
    // in the scene
    if (e) {
      const onStage = this.jarStage.anchorFor(who);
      const offStage = this.jarStage.active && !onStage ? this.jarStage.offstageAnchor(ROLES.indexOf(who) % 2) : null;
      const anchor = onStage ?? offStage ?? e.character.root;
      this.bubbles.say(anchor, offStage ? 0 : HEAD_HEIGHT[who], CHARACTERS[who].name, line(lineId).text, who);
    }
  }

  // the level's tutorial cards, after the intro lines (or when the intro is skipped)
  private showIntroCards(): void {
    if (this.cardsShownForIntro) return;
    this.cardsShownForIntro = true;
    this.cards.show(this.level.cards);
  }

  // the counter bell nearest a ding wobbles for a moment
  private ringBell(at: { x: number; z: number }): void {
    let best: { root: THREE.Object3D; dome: THREE.Object3D; ribbon: THREE.Object3D | null; t: number } | null = null, bestD = Infinity;
    for (const b of this.bellViews) {
      const d = Math.hypot(b.root.position.x - at.x, b.root.position.z - at.z);
      if (d < bestD) { bestD = d; best = b; }
    }
    if (best) best.t = 0;
  }

  // the sound of a server noise: footsteps, squeaks, lock clicks, crashes
  private noiseSound(m: ServerMessages["noise"]): void {
    const at = { x: m.x, z: m.z };
    switch (m.kind) {
      case "step": this.sound.sfx.play(m.radius >= 4 ? "stepHeavy" : "step", at, m.radius < 1 ? 0.4 : 0.8); break;
      case "bell": this.sound.sfx.play("shopBell", at, 1); this.ringBell(at); break;
      case "squeak": this.sound.sfx.play("squeak", at); break;
      case "lockClick": this.sound.sfx.play("lockClick", at); break;
      case "crash": this.sound.sfx.play("crash", at); break;
      case "wobble": this.sound.sfx.play("wobble", at); break;
      default: break;
    }
  }

  // keys 1-4: ping at the mouse cursor
  private pingKey(e: KeyboardEvent): void {
    if (e.repeat || !["Digit1", "Digit2", "Digit3", "Digit4"].includes(e.code)) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    const phase = this.room.state.phase;
    if (phase !== "playing" && phase !== "briefing") return;
    if (this.cameraMode === "stage") return; // the jar stage isn't the room
    // with the mouse captured, ping wherever the middle of the screen points
    const at = this.camera3p.locked ? { x: window.innerWidth / 2, y: window.innerHeight / 2 } : this.mouse;
    const p = this.pings.floorPoint(at.x, at.y, this.renderer.camera);
    if (!p) return;
    const msg: Record<string, unknown> = { kind: Number(e.code.slice(5)), x: p.x, z: p.z };
    if (this.room.state.solo) msg.who = this.controller.controlled;
    this.room.send("ping", msg);
  }

  // game feel: dust, sparkles, shakes and confetti when things happen
  private juice(state: HeistView, open: OpenSet): void {
    const was = this.juiceWas;
    const meId = this.room.sessionId;
    for (const e of this.entities.values()) {
      const p = state.players.get(e.id);
      if (!p) continue;
      const at = e.character.root.position;
      // footsteps kick up dust, unless you're sneaking
      if (e.character.stepped && !this.controller.owned.get(e.id)?.sneaking && p.mode !== "covering" && Math.random() < 0.6) {
        this.effects.dust(at.x, at.z, 0.6);
      }
      const carry = p.carrying ?? "";
      const before = was.carrying.get(e.id) ?? carry;
      if (carry && carry !== before) { this.effects.sparkle(at.x, 0.6, at.z); e.character.boing(1); }
      if (!carry && before) { this.effects.dust(at.x, at.z, 1.2); e.character.boing(0.5); }
      was.carrying.set(e.id, carry);
      const mode = p.mode ?? "";
      const modeBefore = was.mode.get(e.id) ?? mode;
      if (mode !== modeBefore && (mode === "ledge" || modeBefore === "ledge" || modeBefore === "vent")) {
        this.effects.dust(at.x, at.z, 1.3); e.character.boing(0.8);
      }
      was.mode.set(e.id, mode);
      const jarredBefore = was.jarred.get(e.id) ?? p.jarred;
      if (p.jarred && !jarredBefore) { this.effects.dust(at.x, at.z, 2); if (e.id === meId) this.camera3p.shake(1); }
      if (!p.jarred && jarredBefore) { this.effects.sparkle(at.x, 0.5, at.z, PALETTE.leaf, 14); e.character.boing(1); }
      was.jarred.set(e.id, p.jarred);
    }
    // the cat spots someone: a red burst round it and a jolt
    const c = state.cat;
    if (c.state !== was.cat) {
      const pos = this.cat.position;
      if (c.state === "CHASE" && was.cat !== "POUNCE") { this.effects.alarm(pos.x, pos.z); this.camera3p.shake(0.6); }
      if (c.state === "POUNCE") { this.effects.dust(pos.x, pos.z, 2.2); this.camera3p.shake(0.9); }
      was.cat = c.state;
    }
    // doors popping open
    for (const id of open) {
      if (!was.doors.has(id) && was.phase === "playing") {
        const d = this.doors.get(id);
        if (d) { const w = d.root.getWorldPosition(new THREE.Vector3()); this.effects.sparkle(w.x, 0.8, w.z, PALETTE.gold, 8); }
      }
    }
    was.doors = new Set(open);
    // winning: confetti over everyone and a happy hop
    if (state.phase === "complete" && was.phase !== "complete") {
      const me = this.controller.current;
      if (me) this.effects.confetti(me.x, me.z, 120);
      for (const e of this.entities.values()) e.character.boing(1);
    }
    was.phase = state.phase;
  }

  // thought bubbles, the collar bell, the purr and the music follow the cat
  private catAudio(dt: number, suspicious: boolean): void {
    const c = this.room.state.cat;
    if (c.bubbleSeq !== this.catBubbleSeq) {
      this.catBubbleSeq = c.bubbleSeq;
      if (c.bubble && hasLine(c.bubble)) this.bubbles.think(this.cat.anchor, 2.4, line(c.bubble).text);
      const at = { x: c.x, z: c.z };
      if (c.state === "STIR" || c.state === "INVESTIGATE" || c.state === "SEARCH") this.sound.sfx.play("chirp", at);
      if (c.state === "CHASE") { this.sound.sfx.play("meow", at); this.sound.sfx.play("hiss", at, 0.6); }
      if (c.state === "POUNCE") this.sound.sfx.play("whoosh", at);
    }
    const pos = this.cat.position;
    const moved = this.lastCatPos ? Math.hypot(pos.x - this.lastCatPos.x, pos.z - this.lastCatPos.z) / Math.max(dt, 1e-3) : 0;
    this.lastCatPos = { x: pos.x, z: pos.z };
    const playing = this.room.state.phase === "playing";
    this.sound.sfx.updateCat(playing ? { x: pos.x, z: pos.z } : null, moved > 0.3, c.state === "SLEEP");
    const chasing = c.state === "CHASE" || c.state === "POUNCE";
    const tense = suspicious || c.state === "INVESTIGATE" || c.state === "SEARCH" || c.state === "STIR";
    this.sound.music.setIntensity(playing && tense, playing && chasing);
  }

  // briefing only: paw prints along the cat's patrol route, and an arrow over the exit
  private buildBriefingExtras(): void {
    this.briefingExtras.visible = false;
    const wps = this.grid.waypoints.map((w) => w.tile);
    const pass = (x: number, y: number): boolean => isWalkableForCat(this.grid, x, y);
    const pawMat = new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.55, depthWrite: false });
    const pad = new THREE.CircleGeometry(0.07, 10);
    for (let i = 0; i < wps.length && wps.length > 1; i++) {
      const path = findPath(this.grid, wps[i], wps[(i + 1) % wps.length], pass) ?? [];
      let prev = wps[i];
      path.forEach((tile, j) => {
        const a = Math.atan2(tile.x - prev.x, tile.y - prev.y);
        const side = j % 2 ? 1 : -1;
        const print = new THREE.Mesh(pad, pawMat);
        print.rotation.x = -Math.PI / 2;
        print.position.set(tile.x + 0.5 + Math.cos(a) * 0.12 * side, 0.02, tile.y + 0.5 - Math.sin(a) * 0.12 * side);
        this.briefingExtras.add(print);
        prev = tile;
      });
    }
    const exit = this.grid.exits[0];
    if (exit) {
      const arrow = toonMesh(new THREE.ConeGeometry(0.25, 0.5, 4), PALETTE.gold);
      arrow.rotation.x = Math.PI; // point down at the exit
      arrow.position.set(exit.x + 0.5, 1.2, exit.y + 0.5);
      arrow.name = "exit-arrow";
      this.briefingExtras.add(arrow);
    }
  }

  private frame(dt: number): void {
    const state = this.room.state;
    this.t += dt;
    const playing = state.phase === "playing";
    this.controller.enabled = playing;
    this.camera3p.active = playing && this.cameraMode === "third";
    this.hud.setLookHint(this.camera3p.active && !this.camera3p.looking);
    this.controller.cameraYaw = this.camera3p.yaw;
    this.controller.update(dt);
    const renderAt = performance.now() - INTERP_DELAY_MS;
    const open = this.openDoors();
    const key = [...open].join();
    if (key !== this.zoneKey) { this.zoneKey = key; this.zone = exitZone(this.grid, open); }

    for (const e of this.entities.values()) {
      const p = state.players.get(e.id);
      const own = e.owned ? this.controller.owned.get(e.id) : undefined;
      const pose = own ?? e.interp.sample(renderAt);
      if (!pose || !p) continue;
      if (e.character.role === "kiwi") e.character.setFoodColor(foodHex(p.color), colorFlashing(p.colorLeft), dt);
      if (e.character.role === "mochi") e.character.setCheeks(pouchList(p.pouch).length, dt);
      if (e.character.role === "kiwi") e.character.setCircle(p.mode === "covering", TUNING.kiwi.coverRange, dt);
      e.character.setGhost(p.hidden && p.mode !== "ledge", dt);
      e.character.setPose(pose.x, pose.z, pose.facing);
      e.character.root.position.y = p.mode === "ledge" ? LEDGE_TOP : p.mode === "roomba" ? 0.17 : 0;
      e.character.update(dt, {
        moving: pose.moving && !p.jarred,
        sneaking: pose.sneaking || p.mode === "covering",
        speed: moveSpeed({ sneaking: pose.sneaking, carry: this.carryOf(p), covering: p.mode === "covering" }),
      });
      e.jar?.update(pose.x, pose.z, p.rescue, this.renderer.camera);
    }

    this.items.forEach((view, id) => {
      const item = state.items.get(id);
      if (!item) return;
      const carrier = item.carriedBy ? this.entities.get(item.carriedBy) : undefined;
      const carrierState = item.carriedBy ? state.players.get(item.carriedBy) : undefined;
      view.setTint(carrierState?.role === "kiwi" ? foodHex(carrierState.color) : null);
      if (carrier) {
        view.onBack(carrier.character.root, BACK_HEIGHT[carrier.character.role], item.kind !== "small");
      } else {
        if (view.root.parent !== this.root) this.root.add(view.root);
        view.onFloor(item.x, item.z, dt, item.onLedge ? LEDGE_TOP : 0);
      }
      view.root.visible = item.visible;
    });

    state.food?.forEach((f, id) => this.food.get(id)?.update(f.ready, dt));
    if (state.roombaOn && !this.roomba) { this.roomba = new RoombaView(); this.root.add(this.roomba.root); }
    this.roomba?.update(state.roombaX ?? 0, state.roombaZ ?? 0, state.roombaYaw ?? 0, dt);
    for (const door of this.doors.values()) door.update(dt);
    for (const b of this.bellViews) {
      b.t += dt;
      const wob = b.t < 1.4 ? Math.sin(b.t * 38) * 0.35 * Math.exp(-b.t * 3) : 0;
      b.dome.rotation.z = wob;
      if (b.ribbon) b.ribbon.rotation.x = wob * 0.4;
    }
    state.doors?.forEach((d, id) => this.doorRings.get(id)?.update(d.open ? 0 : d.pick, this.renderer.camera));

    let suspicious = false;
    state.players.forEach((p) => { if (p.seen >= TUNING.detect.question) suspicious = true; });
    this.cat.open = open;
    this.cat.update(dt, suspicious);
    this.catAudio(dt, suspicious);
    const dark = (state.lightsOut ?? 0) > 0;
    this.lights.setLightsOut(dark);
    this.cat.setLightsOut(dark);
    const chewed = new Set((state.chewedWires ?? "").split(";").filter(Boolean));
    for (const [id, w] of this.wires) { w.setChewed(chewed.has(id)); w.update(dt); }
    this.lights.update(dt);
    this.pings.update(dt);
    if (state.phase !== "intro" && state.phase !== "cutscene") this.showIntroCards();

    // briefing: look straight down, show the route and the exit
    const briefing = state.phase === "briefing";
    this.renderer.setTopDown(briefing);
    this.briefingExtras.visible = briefing;
    const arrow = this.briefingExtras.getObjectByName("exit-arrow");
    if (arrow) arrow.position.y = 1.2 + Math.sin(this.t * 3) * 0.15;

    const me = this.controller.current;
    this.sound.sfx.setListener(me ? { x: me.x, z: me.z } : null);
    this.updateLoops(state, me ?? null);
    this.updateBellPointer(state.phase, me ?? null);
    this.updateJarStage(state, dt);
    this.updateCamera(state.phase, me);
    this.juice(state, open);
    this.effects.update(dt);
    this.updateHud(state, open, suspicious);
    this.updateTags(state, open);
    this.bubbles.update(this.renderer.camera);
    this.dev?.update(dt);
  }

  // decides which jar scene to play: caught, rescue or hop-out
  private updateJarStage(state: HeistView, dt: number): void {
    const players: PlayerView[] = [];
    state.players.forEach((p) => players.push(p));
    const meId = this.controller.controlled;
    const me = state.players.get(meId);
    for (const p of players) {
      const was = this.wasJarred.get(p.id) ?? p.jarred;
      if (p.jarred && !was && p.id === meId) this.jarStage.playCaught(p.role as Role);
      if (!p.jarred && was && this.jarStage.active) this.jarStage.playFreed();
      this.wasJarred.set(p.id, p.jarred);
    }
    const jarred = players.find((p) => p.jarred);
    const helpers = players.filter((p) => p.holdKind === "rescue").sort((a, b) => ROLES.indexOf(a.role as Role) - ROLES.indexOf(b.role as Role));
    const involved = !!jarred && !!me && state.phase === "playing"
      && (me.id === jarred.id ? helpers.length > 0 : me.holdKind === "rescue");
    if (jarred && involved) this.jarStage.setRescue(jarred.role as Role, helpers.map((h) => h.role as Role), jarred.rescue);
    else if (!jarred || !involved) this.jarStage.stopRescue();
    this.jarStage.update(dt);
  }

  // intro and briefing: the overview from above (low south wall, no ceiling)
  private updateCamera(phase: string, me: { x: number; z: number; role: Role } | undefined): void {
    const close = !!me && (phase === "playing" || phase === "caught" || phase === "complete");
    const mode = this.jarStage.active ? "stage" : close ? "third" : "overview";
    if (me) this.camera3p.follow(me.x, me.z, LOOK_HEIGHT[me.role]);
    if (mode !== this.cameraMode) {
      const from = this.cameraMode;
      this.cameraMode = mode;
      this.renderer.setManualCamera(mode === "stage" ? this.jarStage.apply : mode === "third" ? this.camera3p.apply : null, { tilt: 0 });
      this.renderer.setFog(mode !== "overview");
      this.closeUp.visible = mode !== "overview";
      this.overview.visible = mode === "overview";
      for (const e of this.entities.values()) e.character.setMarker(mode === "overview");
      if (mode === "third" && from === "overview") this.camera3p.jump();
      if (mode !== "third") { this.camera3p.resetClip(); this.camera3p.unlock(); }
      this.jarCut.hidden = true;
    }
    // letterbox bars while the paw does its thing
    const caughtScene = mode === "stage" && this.jarStage.isCaughtScene;
    this.jarCut.hidden = !caughtScene;
    this.hud.setCutscene(caughtScene);
    for (const o of this.wallDecor) {
      const cut = mode === "third" && !!o.userData.wall && this.camera3p.isCut(o.userData.wall as WallFace);
      o.visible = !cut && !(o.userData.closeOnly && mode === "overview");
    }
    if (phase !== "playing") this.camera3p.unlock();
    if (mode === "overview") this.renderer.follow(null, null);
  }

  private updateHud(state: HeistView, open: OpenSet, suspicious: boolean): void {
    const me = state.players.get(this.controller.controlled);
    const own = this.controller.current;
    const playing = state.phase === "playing";
    this.hud.setPlaying(playing);
    this.hud.setPrompt(playing && me && own ? this.promptFor(state, me, own, open) : null);
    this.hud.setStatus(playing && me ? this.statusFor(state, me) : null);
    this.hud.setLightsOut(playing ? state.lightsOut ?? 0 : 0);
    const myRole = (me?.role as Role) ?? "";
    this.plan.setRole(myRole);
    this.plan.setPlaying(playing && !this.jarStage.active);
    this.plan.update(this.goalFlags(state, open));
    this.watchTeam(state, open, playing);

    const c = state.cat;
    const chasing = c.state === "CHASE" || c.state === "POUNCE";
    const curious = suspicious || c.state === "INVESTIGATE" || c.state === "STIR" || c.state === "SEARCH";
    const mood: CatMood = c.state === "SLEEP" ? "asleep" : chasing ? "angry" : curious ? "suspicious" : "calm";
    const words: Record<CatMood, string> = { asleep: "asleep", calm: "on patrol", suspicious: "suspicious", angry: "chasing!" };
    this.hud.setCat(mood, c.vision === 0 && c.state !== "SLEEP" ? "grooming" : words[mood]);

    const team: TeamMember[] = [];
    state.players.forEach((p) => {
      if (!ROLES.includes(p.role as Role)) return;
      const status: string[] = [];
      if (!p.connected) status.push("away");
      if (p.jarred) status.push("jarred");
      if (p.mode === "vent") status.push("in vent");
      if (p.hidden && p.mode !== "vent") status.push("hidden");
      if (p.mode === "covering") status.push("hiding friends");
      if (p.mode === "covered" && !p.hidden) status.push("quiet");
      if (p.role === "kiwi" && p.color) status.push(p.color);
      if (p.carrying) status.push("carrying");
      if (this.talking.has(p.id)) status.push("talking");
      if (p.micOff) status.push("mic off");
      team.push({
        role: p.role as Role, name: p.name, me: p.id === this.controller.controlled, seen: p.seen, status,
        color: p.role === "kiwi" ? p.color : undefined, colorLeft: p.colorLeft,
        pouch: p.role === "mochi" ? pouchList(p.pouch) : undefined,
      });
    });
    this.hud.setTeam(team);
    this.hud.setAbilities(myRole, myRole ? GOALS[this.level.id]?.abilities[myRole] : undefined);
    const st: AbilityState | null = !me ? null
      : me.role === "kiwi" ? { color: me.color, colorLeft: me.colorLeft }
      : me.role === "mochi" ? { pouch: pouchList(me.pouch) } : null;
    this.hud.setAbilityState(st);

    const item = state.items.get("item");
    this.hud.setItemDone(!!item && inZone(this.grid, this.zone, item.x, item.z));

    let ready = 0;
    state.players.forEach((p) => { if (p.ready) ready++; });
    const anyMine = [...this.controller.owned.keys()].some((id) => state.players.get(id)?.ready);
    this.flow.update(state.phase, state.timer, ready, state.players.size, anyMine);

    const over = state.phase === "caught" || state.phase === "complete";
    this.hud.showResult(over ? {
      kind: state.phase === "caught" ? "caught" : "complete",
      stars: state.stars,
      leftBehind: this.leftBehind,
      home: this.home,
      time: this.finishTime,
      isHost: state.hostId === this.room.sessionId,
      level: state.level,
      levelName: this.level.name,
      item: this.level.listItem?.name ?? null,
    } : null);
  }

  // what E, F or Q would do right now, for the prompt at the bottom of the screen
  private promptFor(state: HeistView, me: PlayerView, pos: { x: number; z: number }, open: OpenSet): Prompt | null {
    if (me.jarred) return { text: "Jarred! E — Wobble the jar", progress: me.rescue > 0 ? me.rescue : undefined };
    if (me.mode === "vent") return { text: "Crawling through the vent..." };
    if (me.holdKind === "pick") return { text: "Picking the lock... keep holding E", progress: me.hold };
    if (me.holdKind === "latch") return { text: "Opening the latch...", progress: me.hold };
    if (me.holdKind === "chew") return { text: "Chewing the wire... keep holding E", progress: me.hold };
    if (me.holdKind === "boost") return { text: "Boosting... keep holding F", progress: me.hold };
    if (me.mode === "roomba") return { text: "E — Hop off the Roomba" };
    if (me.mode === "ledge") {
      let up = false;
      state.items.forEach((i) => { if (i.onLedge && Math.hypot(i.x - me.x, i.z - me.z) < 0.6) up = true; });
      if (up && me.role === "kiwi") return { text: "E — Take the sock (quietly)" };
      if (up && me.role === "mochi") return { text: "E — Push the sock off (CRASH!)" };
      return { text: "E — Hop down" };
    }

    let friend: PlayerView | null = null;
    state.players.forEach((p) => {
      if (p.id !== me.id && p.jarred && Math.hypot(p.x - pos.x, p.z - pos.z) <= TUNING.rescue.range) friend = p;
    });
    const jarred = friend as PlayerView | null;
    if (jarred) return { text: `Hold F — Free ${jarred.name}`, progress: jarred.rescue };

    if (state.exitReady && inZone(this.grid, this.zone, pos.x, pos.z)) {
      return { text: "Hold F — Call it a night", progress: state.exitHold };
    }
    const boost = this.boostPrompt(state, me, pos);
    if (boost) return boost;
    if (me.carrying) return { text: "E — Put down" };

    const items: Array<{ id: string; kind: string; x: number; z: number; carriedBy: string; onLedge: boolean; visible: boolean }> = [];
    state.items.forEach((i) => items.push(i));
    const target = interactTarget(this.grid, open, items, me.role as Role, pos, this.interactExtra(state, me));
    if (!target) {
      if (me.role !== "kiwi" || me.mode === "covering") return null;
      const near = this.friendsNearKiwi(state, pos);
      return near ? { text: `Hold Q — Hide ${near}` } : null;
    }
    if (!target.allowed) {
      const names = target.canBeDoneBy.map((r) => CHARACTERS[r].name).join(" or ");
      return { text: `${names} can do this`, disabled: true };
    }
    const itemName = (this.level.listItem?.name ?? "it").replace(/^(One|A|The) /i, "the ");
    switch (target.kind) {
      case "item": return { text: target.action === "pickUpSmall" ? `E — Pick up ${itemName}` : `E — Lift ${itemName}` };
      case "vent": return { text: "E — Crawl into the vent" };
      case "latch": return { text: "E — Open the latch" };
      case "door": return { text: "Hold E — Pick the lock" };
      case "bell": return state.bellWait > 0
        ? { text: "The bell needs a moment...", disabled: true }
        : { text: "E — Ring the bell" };
      case "food": {
        const kind = (target.food ?? "blueberry") as FoodKind;
        if (me.role === "mochi") {
          const n = pouchList(me.pouch).length;
          return n >= TUNING.mochi.pouchMax
            ? { text: `Cheeks full (${n}/${TUNING.mochi.pouchMax}). Give Kiwi one first`, disabled: true }
            : { text: `E — Stuff ${FOOD_THE[kind]} in your cheeks (${n + 1}/${TUNING.mochi.pouchMax})` };
        }
        return { text: `E — Eat ${FOOD_THE[kind]}: turn ${FOOD_COLOR[kind]} for ${TUNING.kiwi.colorTime} s` };
      }
      case "friend": {
        const next = pouchList(me.pouch)[0] ?? "blueberry";
        return { text: `E — Give Kiwi ${FOOD_ONE[next]} (she turns ${FOOD_COLOR[next]})` };
      }
      case "stash": return { text: "E — Climb in and nudge the thimble out" };
      case "wire": return { text: `Hold E — Chew the wire: lights out for ${TUNING.lightsOut.time} s` };
      case "roomba": return { text: "E — Ride the Roomba (silent, but you can't steer)" };
    }
  }

  // "Mochi and Pip", or "" when nobody's close enough to hide
  private friendsNearKiwi(state: HeistView, pos: { x: number; z: number }): string {
    return this.allPlayers(state)
      .filter((p) => p.role !== "kiwi" && !p.jarred && p.connected && (p.mode === "" || p.mode === "covered")
        && Math.hypot(p.x - pos.x, p.z - pos.z) <= TUNING.kiwi.coverRange)
      .map((p) => CHARACTERS[p.role as Role]?.name ?? "").join(" and ");
  }

  // food spots and the other players, for the interaction rule (Level 5)
  private interactExtra(state: HeistView, me: PlayerView): InteractExtra {
    const food: InteractFood[] = [];
    state.food?.forEach((f) => food.push(f));
    const friends: InteractFriend[] = [];
    state.players.forEach((p) => {
      if (p.id !== me.id && !p.jarred && p.connected && p.mode !== "vent") friends.push({ id: p.id, role: p.role, x: p.x, z: p.z });
    });
    return {
      food, friends, pouch: pouchList(me.pouch).length, stashFull: !!this.grid.stash && state.items.get("item")?.visible === false,
      chewed: new Set((state.chewedWires ?? "").split(";").filter(Boolean)),
      roomba: state.roombaOn && ![...this.allPlayers(state)].some((p) => p.mode === "roomba") ? { x: state.roombaX ?? 0, z: state.roombaZ ?? 0 } : null,
    };
  }

  private allPlayers(state: HeistView): PlayerView[] {
    const out: PlayerView[] = [];
    state.players.forEach((p) => out.push(p));
    return out;
  }

  // "Hold F" to boost (Level 6)
  private boostPrompt(state: HeistView, me: PlayerView, pos: { x: number; z: number }): Prompt | null {
    if (!this.grid.ledges.length || me.carrying) return null;
    let sockUp = false;
    state.items.forEach((i) => { if (i.onLedge) sockUp = true; });
    if (!sockUp) return null;
    const others: PlayerView[] = [];
    state.players.forEach((p) => { if (p.id !== me.id && !p.jarred && p.mode !== "vent" && p.mode !== "ledge") others.push(p); });
    if (me.role === "pip") {
      if (!ledgeBeside(this.grid, pos)) return null;
      const f = others.find((o) => Math.hypot(o.x - pos.x, o.z - pos.z) <= TUNING.pip.boostRange);
      return f ? { text: `Hold F — Boost ${CHARACTERS[f.role as Role].name} up (both hold F)` } : { text: "Get a friend right next to you, then both hold F", disabled: true };
    }
    const pip = others.find((o) => o.role === "pip");
    if (pip && ledgeBeside(this.grid, pip) && Math.hypot(pip.x - pos.x, pip.z - pos.z) <= TUNING.pip.boostRange) {
      return { text: "Hold F — Pip boosts you up (both hold F)" };
    }
    return null;
  }

  // your situation in a word or two, above the prompt
  private statusFor(state: HeistView, me: PlayerView): StatusChip | null {
    if (me.jarred || me.mode === "vent") return null;
    const c = state.cat;
    if (c.targetId === me.id && (c.state === "CHASE" || c.state === "POUNCE")) return { text: "He's after you! Get under furniture!", kind: "danger" };
    if (me.mode === "covered") {
      return { text: me.hidden ? "Kiwi's hiding you. Don't move!" : "Kiwi's keeping you quiet. Stop and you're invisible", kind: "safe" };
    }
    if (me.mode === "covering") {
      const friends = this.allPlayers(state).filter((p) => p.mode === "covered");
      if (!friends.length) return { text: "Nobody's in your circle. Get closer to a friend", kind: "warn" };
      if (me.hidden && friends.every((p) => p.hidden)) return { text: "He can't see any of you. Don't move!", kind: "safe" };
      return { text: `Hiding ${friends.map((p) => CHARACTERS[p.role as Role]?.name ?? "").join(" and ")}. Standing still = invisible`, kind: "safe" };
    }
    if (me.role === "kiwi" && me.mode === "" && !hiddenInHideSpot(this.grid, me, true, false)) return this.blendStatus(me);
    if (me.hidden) return { text: "Hidden", kind: "safe" };
    if (me.seen >= TUNING.detect.question) return { text: "He's noticed you! Freeze or hide", kind: "warn" };
    return null;
  }

  // how Kiwi's doing at being invisible
  private blendStatus(me: PlayerView): StatusChip | null {
    const ground = groundFor(this.grid, me, me.color);
    const still = this.controller.owned.get(me.id)?.moving === false;
    if (ground === "clash") return { text: "Wrong colour rug: you stick out here!", kind: "warn" };
    if (ground === "match") {
      return me.hidden ? { text: "He can't see you on this rug. Sneak or stand still", kind: "safe" }
        : { text: "Your colour! Hold Shift and he can't see you", kind: "warn" };
    }
    if (me.hidden) return { text: "Invisible! Don't move", kind: "safe" };
    if (me.seen >= TUNING.detect.question) return { text: "He's noticed you! Stand still to vanish", kind: "warn" };
    return still ? { text: "Vanishing...", kind: "safe" } : null;
  }

  // what the plan's steps check (content/goals.ts)
  private goalFlags(state: HeistView, open: OpenSet): GoalFlags {
    const item = state.items.get("item");
    const itemHome = !!item && inZone(this.grid, this.zone, item.x, item.z);
    const f: GoalFlags = {
      item_out: !!item?.visible, item_carried: !!item && (!!item.carriedBy || itemHome), item_home: itemHome,
      door_open: open.size > 0, bell_rung: state.bellWait > 0, lights_out: (state.lightsOut ?? 0) > 0,
    };
    state.players.forEach((p) => {
      if (!p.jarred && inZone(this.grid, this.zone, p.x, p.z)) f.past_cat = true;
      if (p.mode === "covered") f.cover_used = true;
      if (p.mode === "ledge") f.boosted = true;
      if (p.mode === "covered" && p.role === "pip" && p.carrying) f.cover_pip_carrying = true;
      if (p.role === "mochi" && p.pouch) f.pouch_food = true;
      if (p.role === "kiwi" && p.color === "blue") { f.kiwi_blue = true; f.pouch_food = true; }
    });
    return f;
  }

  // callouts: say what the team just did, so everyone knows what changed and what's next
  private watchTeam(state: HeistView, open: OpenSet, playing: boolean): void {
    const item = state.items.get("item");
    const itemHome = !!item && inZone(this.grid, this.zone, item.x, item.z);
    const now: TeamWatch = {
      open: new Set(open), carrier: item?.carriedBy ?? "", itemHome, itemOut: !!item?.visible, bell: state.bellWait > 0,
      dark: (state.lightsOut ?? 0) > 0, onLedge: !!item?.onLedge, up: new Set(),
      picking: false, latching: false, colors: new Map(), flashing: false, pouch: new Map(), jarred: new Set(),
      opener: this.watch?.opener ?? "",
    };
    state.players.forEach((p) => {
      if (p.holdKind === "pick") now.picking = true;
      if (p.holdKind === "latch") now.latching = true;
      now.colors.set(p.id, p.color);
      if (p.role === "kiwi" && colorFlashing(p.colorLeft)) now.flashing = true;
      now.pouch.set(p.id, pouchList(p.pouch).length);
      if (p.jarred) now.jarred.add(p.id);
      if (p.mode === "ledge") now.up.add(p.id);
    });
    if (now.picking) now.opener = "pip";
    else if (now.latching) now.opener = "mochi";
    const was = this.watch;
    this.watch = now;
    if (!playing || !was) return;
    const say = (text: string, role: Role | null = null): void => this.hud.callout(text, role);
    const nameOf = (id: string): { name: string; role: Role | null } => {
      const p = state.players.get(id);
      const role = (p?.role as Role) ?? null;
      return { name: role ? CHARACTERS[role].name : "Someone", role };
    };
    const itemName = ITEM_SHORT[this.level.listItem?.model ?? ""] ?? "the item";
    for (const id of now.open) {
      if (was.open.has(id)) continue;
      if (now.opener === "mochi" || was.opener === "mochi") say("Mochi opened the latch. The door's open!", "mochi");
      else if (now.opener === "pip" || was.opener === "pip") say("Pip picked the lock. The door's open!", "pip");
      else say("The door's open!");
    }
    if (now.picking && !was.picking) say("Pip is picking the lock. It clicks: Kiwi, cover him!", "pip");
    if (now.carrier !== was.carrier) {
      if (now.carrier) {
        const who = nameOf(now.carrier);
        say(item?.kind === "croissant" ? "Pip has THE GOLDEN CROISSANT! Sir Crumbs can smell it now. Cover him and run!"
          : item?.kind === "heavy" ? `${who.name} lifted ${itemName}. Heavy and loud: cover him!` : `${who.name} has ${itemName}!`, who.role);
      } else if (!now.itemHome) {
        say(`${itemName[0].toUpperCase()}${itemName.slice(1)} is on the floor. Pick it up!`);
      }
    }
    if (now.itemHome && !was.itemHome) say(`${itemName[0].toUpperCase()}${itemName.slice(1)} is at the exit. Everyone out!`);
    if (this.grid.stash && now.itemOut && !was.itemOut) say(`Mochi nudged ${itemName} out of the basket. Grab it!`, "mochi");
    if (now.bell && !was.bell) say("Ding! Sir Crumbs is off to look at the bell.", "mochi");
    state.players.forEach((p) => {
      const role = p.role as Role;
      if (role === "kiwi" && p.color && p.color !== (was.colors.get(p.id) ?? "")) say(`Kiwi is ${p.color} for ${TUNING.kiwi.colorTime} s!`, "kiwi");
      const n = now.pouch.get(p.id) ?? 0;
      if (role === "mochi" && n > (was.pouch.get(p.id) ?? 0)) say(`Mochi has ${n} in her cheeks. Bring one to Kiwi!`, "mochi");
      if (now.jarred.has(p.id) && !was.jarred.has(p.id)) say(`${CHARACTERS[role].name} got jarred! Two of you: hold F at the jar.`, role);
      if (!now.jarred.has(p.id) && was.jarred.has(p.id)) say(`${CHARACTERS[role].name} is free!`, role);
    });
    if (now.flashing && !was.flashing) say("Kiwi's colour is fading!", "kiwi");
    if (now.dark && !was.dark) say(`Lights out for ${TUNING.lightsOut.time} s! He can barely see, but he hears better.`, "mochi");
    if (!now.dark && was.dark) say("The lights are back on!");
    for (const id of now.up) if (!was.up.has(id)) { const who = nameOf(id); say(`Pip boosted ${who.name} up!`, "pip"); }
    if (was.onLedge && !now.onLedge && !now.carrier) say("CRASH! The sock hit the floor. Here he comes!", "mochi");
  }

  // vents, latches, locked doors, bells and the exit: tags that stay put
  private buildStaticTags(): void {
    for (const t of this.grid.vents) {
      const c = tileCenter(t);
      this.staticTags.push({ id: `vent-${t.x},${t.y}`, x: c.x, y: 0.45, z: c.z, roles: ["mochi"], label: "Vent", key: "E", visible: true });
    }
    for (const d of this.grid.doors) {
      const view = this.doors.get(d.id);
      if (view) this.staticTags.push({ id: `door-${d.id}`, x: view.centre.x, y: 1.5, z: view.centre.z, roles: ["pip"], label: "Locked", key: "Hold E", visible: true });
      if (d.latch) {
        const c = tileCenter(d.latch);
        this.staticTags.push({ id: `latch-${d.id}`, x: c.x, y: 0.75, z: c.z, roles: ["mochi"], label: "Latch", key: "E", visible: true });
      }
    }
    this.grid.bells.forEach((b, i) => {
      this.staticTags.push({ id: `bell-${i}`, x: b.x, y: 1.45, z: b.z, roles: ["mochi"], label: "Bell", key: "E", visible: true });
    });
    for (const w of this.grid.wires) {
      const c = tileCenter(w);
      this.staticTags.push({ id: `wire-${w.x},${w.y}`, x: c.x, y: 0.6, z: c.z, roles: ["mochi"], label: "Wire", key: "Hold E", visible: true });
    }
    for (const l of this.grid.ledges) {
      const spot = hopDownSpot(this.grid, l);
      this.staticTags.push({ id: `boost-${l.x},${l.y}`, x: spot.x, y: 0.35, z: spot.z, roles: ["pip", "kiwi"], label: "Boost here", key: "F", visible: true });
    }
    if (this.grid.stash) {
      const s = this.grid.stash;
      this.staticTags.push({ id: "stash", x: s.x, y: 1.0, z: s.z, roles: ["mochi"], label: "Thimble inside", key: "E", visible: true });
    }
    if (this.grid.exits.length) {
      const ex = this.grid.exits.reduce((n, t) => n + t.x + 0.5, 0) / this.grid.exits.length;
      const ez = this.grid.exits.reduce((n, t) => n + t.y + 0.5, 0) / this.grid.exits.length;
      this.staticTags.push({ id: "exit", x: ex, y: 1.1, z: ez, roles: "all", label: "Exit", visible: true, edge: true });
    }
  }

  // place the world tags
  private updateTags(state: HeistView, open: OpenSet): void {
    const phase = state.phase;
    const show = (phase === "playing" && this.cameraMode === "third") || phase === "briefing";
    this.tags.setShown(show);
    if (!show) return;
    const me = this.controller.current;
    const myRole = me?.role ?? "";
    const list: WorldTag[] = [];
    for (const t of this.staticTags) {
      let visible = true;
      if (t.id.startsWith("door-") || t.id.startsWith("latch-")) visible = !open.has(t.id.replace(/^(door|latch)-/, ""));
      if (t.id === "stash") visible = state.items.get("item")?.visible === false;
      if (t.id.startsWith("wire-")) visible = !(state.chewedWires ?? "").split(";").includes(t.id.slice(5));
      if (t.id.startsWith("boost-")) visible = !!state.items.get("item")?.onLedge;
      list.push({ ...t, visible });
    }
    const model = this.level.listItem?.model ?? "";
    state.items.forEach((item, id) => {
      const heavy = item.kind !== "small";
      list.push({
        id: `item-${id}`, x: item.x, y: item.onLedge ? LEDGE_TOP + 0.6 : heavy ? 0.85 : 0.55, z: item.z,
        roles: heavy ? ["pip"] : item.onLedge ? ["kiwi"] : ["kiwi", "pip"],
        label: ITEM_LABEL[model] ?? "Loot", key: "E", visible: item.visible && !item.carriedBy,
      });
    });
    state.food?.forEach((f, id) => {
      list.push({ id: `food-${id}`, x: f.x, y: 0.5, z: f.z, roles: ["kiwi", "mochi"], label: FOOD_LABEL[f.kind] ?? "Food", key: "E", visible: f.ready });
    });
    // friends who are off screen: their face at the edge, pointing to them
    for (const e of this.entities.values()) {
      if (e.id === this.controller.controlled) continue;
      const p = state.players.get(e.id);
      if (!p) continue;
      const pos = e.character.root.position;
      list.push({
        id: `friend-${e.id}`, x: pos.x, y: HEAD_HEIGHT[e.character.role] + 0.2, z: pos.z, roles: [e.character.role],
        label: p.jarred ? "Jarred!" : "", visible: p.mode !== "vent", edge: true, offOnly: true,
      });
    }
    if (state.roombaOn) {
      const ridden = this.allPlayers(state).some((p) => p.mode === "roomba");
      list.push({ id: "roomba", x: state.roombaX ?? 0, y: 0.6, z: state.roombaZ ?? 0, roles: "all", label: "Roomba", key: "E", visible: !ridden });
    }
    // pings: what a friend marked, with their face, and an arrow at the edge if it's off screen
    for (let i = this.recentPings.length - 1; i >= 0; i--) if (this.recentPings[i].until <= this.t) this.recentPings.splice(i, 1);
    for (const pg of this.recentPings) {
      const role = state.players.get(pg.from)?.role as Role | undefined;
      list.push({
        id: `ping-${pg.id}`, x: pg.x, y: 0.7, z: pg.z, roles: role ? [role] : "all", label: PING_LABEL[pg.kind] ?? "Look",
        visible: true, edge: true, className: `ping ping-${pg.kind}`,
      });
    }
    const goal = phase === "playing" && me ? this.goalSpot(state, open, me) : null;
    if (goal) {
      const job = this.plan.job();
      for (const t of list) if (t.id === goal.replaces) t.visible = false;
      list.push({
        id: `goal-${goal.replaces}-${goal.label}`, x: goal.x, y: goal.y, z: goal.z, roles: "all", label: goal.label,
        key: job?.step.key, visible: true, edge: true, className: "goal", keepClear: true,
      });
    }
    const from = me ? { x: me.x, z: me.z } : { x: 0, z: 0 };
    const avoid = [...this.plan.rects(), ...this.hud.rects(), ...this.cards.rects()];
    this.tags.update(list, this.renderer.camera, myRole, from, phase === "briefing" ? Infinity : TAG_RANGE, avoid);
  }

  // where your job happens right now (content/goals.ts says what kind of place), or null
  private goalSpot(state: HeistView, open: OpenSet, me: { x: number; z: number; role: Role }): GoalSpot | null {
    const job = this.plan.job();
    const target = job?.step.target;
    if (!job || job.waiting || !target) return null;
    const myId = this.controller.controlled;
    // jarred: the prompt says what to do instead
    if (state.players.get(myId)?.jarred) return null;
    const item = state.items.get("item");
    const model = this.level.listItem?.model ?? "";
    const dist = (p: { x: number; z: number }): number => Math.hypot(p.x - me.x, p.z - me.z);
    const nearest = <T extends { x: number; z: number }>(list: T[]): T | null =>
      list.reduce<T | null>((best, p) => (!best || dist(p) < dist(best) ? p : best), null);
    const exit = (): GoalSpot | null => {
      const t = this.staticTags.find((s) => s.id === "exit");
      if (inZone(this.grid, this.zone, me.x, me.z)) return null;
      return t ? { x: t.x, y: t.y, z: t.z, label: "Exit", replaces: "exit", near: 0 } : null;
    };
    const itemSpot = (): GoalSpot | null => {
      if (!item) return null;
      if (item.carriedBy === myId) return exit();
      if (item.carriedBy) return null;
      const heavy = item.kind !== "small";
      return { x: item.x, y: item.onLedge ? LEDGE_TOP + 0.6 : heavy ? 0.85 : 0.55, z: item.z, label: ITEM_LABEL[model] ?? "Loot", replaces: "item-item", near: GOAL_NEAR };
    };
    // a friend: the marker floats over their head
    const friend = (pick: (p: PlayerView) => boolean): GoalSpot | null => {
      const found: Array<{ x: number; z: number; e: Entity; p: PlayerView }> = [];
      for (const e of this.entities.values()) {
        const p = state.players.get(e.id);
        if (e.id === myId || !p || p.jarred || p.mode === "vent" || !pick(p)) continue;
        found.push({ x: e.character.root.position.x, z: e.character.root.position.z, e, p });
      }
      const f = nearest(found);
      if (!f) return null;
      const role = f.e.character.role;
      return { x: f.x, y: HEAD_HEIGHT[role] + 0.25, z: f.z, label: CHARACTERS[role].name, replaces: `friend-${f.e.id}`, near: TUNING.kiwi.coverRange * 0.7 };
    };
    let spot: GoalSpot | null = null;
    switch (target) {
      case "exit": spot = exit(); break;
      case "item": spot = itemSpot(); break;
      case "stash": {
        const s = this.grid.stash;
        if (s) spot = { x: s.x, y: 1.0, z: s.z, label: "Sewing basket", replaces: "stash", near: GOAL_NEAR };
        break;
      }
      case "door": case "latch": {
        const d = this.grid.doors.find((x) => !open.has(x.id) && (target === "door" || x.latch));
        const view = d ? this.doors.get(d.id) : undefined;
        if (d && target === "latch" && d.latch) {
          const c = tileCenter(d.latch);
          spot = { x: c.x, y: 0.75, z: c.z, label: "Latch", replaces: `latch-${d.id}`, near: GOAL_NEAR };
        } else if (d && view) {
          spot = { x: view.centre.x, y: 1.5, z: view.centre.z, label: "Lock", replaces: `door-${d.id}`, near: GOAL_NEAR };
        }
        break;
      }
      case "bell": {
        const b = nearest(this.grid.bells.map((p, i) => ({ ...p, i })));
        if (b) spot = { x: b.x, y: 1.45, z: b.z, label: "Bell", replaces: `bell-${b.i}`, near: GOAL_NEAR };
        break;
      }
      case "wire": {
        const chewed = (state.chewedWires ?? "").split(";");
        const w = nearest(this.grid.wires.filter((t) => !chewed.includes(`${t.x},${t.y}`)).map((t) => ({ ...tileCenter(t), id: `${t.x},${t.y}` })));
        if (w) spot = { x: w.x, y: 0.6, z: w.z, label: "Wire", replaces: `wire-${w.id}`, near: GOAL_NEAR };
        break;
      }
      case "boost": {
        const l = nearest(this.grid.ledges.map((t) => ({ ...hopDownSpot(this.grid, t), id: `${t.x},${t.y}` })));
        if (l) spot = { x: l.x, y: 0.35, z: l.z, label: "Boost here", replaces: `boost-${l.id}`, near: 0.6 };
        break;
      }
      case "blueberry": {
        const found: Array<{ x: number; z: number; id: string }> = [];
        state.food?.forEach((f, id) => { if (f.ready && f.kind === "blueberry") found.push({ x: f.x, z: f.z, id }); });
        const f = nearest(found);
        if (f) spot = { x: f.x, y: 0.5, z: f.z, label: FOOD_LABEL.blueberry, replaces: `food-${f.id}`, near: GOAL_NEAR };
        break;
      }
      case "pip": case "kiwi": spot = friend((p) => p.role === target); break;
      case "friends": spot = friend((p) => p.mode !== "covered"); break;
      case "carrier": {
        const carrier = item?.carriedBy ?? "";
        spot = !carrier || carrier === myId ? itemSpot() : friend((p) => p.id === carrier);
        break;
      }
      default: break;
    }
    if (!spot) return null;
    // Mochi goes through vents: if she can't walk there, point at the vent that gets her there
    if (me.role === "mochi") {
      const v = this.ventTowards(me, spot, open);
      if (v) spot = { x: v.x, y: 0.45, z: v.z, label: "Vent", replaces: `vent-${v.id}`, near: 0.5 };
    }
    return dist(spot) < spot.near ? null : spot;
  }

  // the vent to take if `to` can't be reached on foot from `from` (null if you can walk there)
  private ventTowards(from: { x: number; z: number }, to: { x: number; z: number }, open: OpenSet): { x: number; z: number; id: string } | null {
    const g = this.grid;
    const a = worldToTile(from.x, from.z), b = worldToTile(to.x, to.z);
    const reach = floodFill(g, [a], (x, y) => isWalkableForPlayer(g, x, y, open));
    // the spot itself may be solid (a wire, a counter): a free tile next to it will do
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (inBounds(g, b.x + dx, b.y + dy) && reach.has(tileIndex(g, b.x + dx, b.y + dy))) return null;
      }
    }
    let best: { x: number; z: number; id: string } | null = null, bestD = Infinity;
    for (const [v, w] of g.ventPairs) {
      for (const [inn, out] of [[v, w], [w, v]]) {
        if (!reach.has(tileIndex(g, inn.x, inn.y)) || reach.has(tileIndex(g, out.x, out.y))) continue;
        const c = tileCenter(inn), d = Math.hypot(c.x - from.x, c.z - from.z);
        if (d < bestD) { bestD = d; best = { ...c, id: `${inn.x},${inn.y}` }; }
      }
    }
    return best;
  }

  private debugInfo(): { code: string; players: DebugPlayer[]; extra: string[] } {
    const players: DebugPlayer[] = [];
    const s = this.room.state;
    s.players.forEach((p) => {
      const own = this.controller.owned.get(p.id);
      players.push({
        id: p.id, name: p.name, role: p.role,
        x: own?.x ?? p.x, z: own?.z ?? p.z,
        moving: own?.moving ?? p.moving, sneaking: own?.sneaking ?? p.sneaking,
        controlled: p.id === this.controller.controlled,
        seen: p.seen, hidden: p.hidden, jarred: p.jarred,
      });
    });
    const c = s.cat;
    const extra = [
      `phase ${s.phase}  cat ${c.state} alert ${c.alert.toFixed(2)} at (${c.x.toFixed(1)}, ${c.z.toFixed(1)}) vision ${c.vision.toFixed(1)}${c.targetId ? ` target ${c.targetId}` : ""}`,
    ];
    return { code: s.code, players, extra };
  }

  // the bell pointer: Sir Crumbs is close but off-screen or behind furniture
  private updateBellPointer(phase: string, me: { x: number; z: number } | null): void {
    if (!me || phase !== "playing" || this.cameraMode !== "third") { this.bellPointer.hide(); return; }
    const c = this.cat.position;
    const { near, blocked } = catNearButBlocked(this.grid, me, { x: c.x, z: c.z }, this.openDoors());
    if (!near) { this.bellPointer.hide(); return; }
    // on screen if his feet or his head are in view
    const cam = this.renderer.camera;
    const head = this.bellAt.set(c.x, 1.0, c.z).project(cam).clone();
    const v = this.bellAt.set(c.x, 0.2, c.z).project(cam);
    const inView = (p: THREE.Vector3): boolean => p.z < 1 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95;
    if ((inView(v) || inView(head)) && !blocked) { this.bellPointer.hide(); return; }
    // behind the camera: point along the bottom edge, toward his side
    if (v.z > 1) this.bellPointer.show(Math.max(-1, Math.min(1, -v.x)), -1);
    else this.bellPointer.show(v.x, v.y);
  }

  // the room's ambience, the Roomba's motor and the hum of the nearest lamp
  private updateLoops(state: HeistView, me: { x: number; z: number } | null): void {
    const sfx = this.sound.sfx;
    const live = state.phase === "playing" || state.phase === "briefing" || state.phase === "intro";
    const amb = this.level.ambience;
    for (const name of ["crickets", "clock", "fridge", "dryer"] as const) sfx.updateLoop(name, live && amb === name);
    const ridden = this.allPlayers(state).some((p) => p.mode === "roomba");
    sfx.updateLoop("roomba", live && !!state.roombaOn, { x: state.roombaX ?? 0, z: state.roombaZ ?? 0 }, ridden ? 0.7 : 1);
    // the lamp you're standing under hums (not during lights out)
    let lamp: { x: number; z: number } | null = null;
    if (me && live && !((state.lightsOut ?? 0) > 0)) {
      let best = Infinity;
      for (const l of this.level.lights) {
        const d = Math.hypot(l.x - me.x, l.z - me.z);
        if (l.kind === "lamp" && d < l.radius && d < best) { best = d; lamp = { x: l.x, z: l.z }; }
      }
    }
    sfx.updateLoop("lampHum", !!lamp, lamp ?? undefined);
  }

  dispose(): void {
    window.removeEventListener("mousemove", this.onMouse);
    window.removeEventListener("keydown", this.onPingKey);
    this.cards.dispose();
    this.sound.sfx.stopPurr();
    this.sound.sfx.stopLoops();
    this.sound.music.setIntensity(false, false);
    this.removeFrame();
    for (const off of this.unsubscribe) off();
    this.controller.dispose();
    this.dev?.dispose();
    this.hud.dispose();
    this.bellPointer.dispose();
    this.plan.dispose();
    this.tags.dispose();
    this.bubbles.dispose();
    this.flow.dispose();
    this.renderer.setTopDown(false);
    this.camera3p.dispose();
    this.jarStage.dispose();
    this.jarCut.remove();
    this.renderer.setManualCamera(null);
    this.renderer.setFog(false);
    this.renderer.renderer.clippingPlanes = [];
    for (const e of this.entities.values()) e.character.dispose();
    this.root.removeFromParent();
  }
}

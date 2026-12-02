// runs the server tick directly, no network

import assert from "assert";
import { type Role, TUNING, getLevel, pouchList, tileCenter } from "@snikisnak/shared";
import { HeistState, PlayerState } from "../src/rooms/schema/HeistState.js";
import { Simulation } from "../src/game/Simulation.js";

const DT = 1 / TUNING.tickHz;

interface Log { noises: string[]; toasts: string[]; sfx: string[]; barks: string[]; cards: string[]; complete: Array<{ stars: number; leftBehind: string[] }>; caught: number; }

function setup(levelId: number, roles: Role[] = ["kiwi", "mochi", "pip"]) {
  const state = new HeistState();
  const log: Log = { noises: [], toasts: [], sfx: [], barks: [], cards: [], complete: [], caught: 0 };
  const sim = new Simulation(state, getLevel(levelId), {
    noise: (n) => log.noises.push(`${n.kind}:${n.radius}`),
    toast: (_id, text) => log.toasts.push(text),
    sfx: (name) => log.sfx.push(name),
    bark: (who, lineId) => log.barks.push(`${who}:${lineId}`),
    card: (id) => log.cards.push(id),
    complete: (stars, leftBehind) => log.complete.push({ stars, leftBehind }),
    caught: () => { log.caught++; },
  });
  state.phase = "playing";
  sim.grid.spawns.forEach((s, i) => {
    if (i >= roles.length) return;
    const c = tileCenter(s);
    const p = new PlayerState().assign({ id: roles[i], owner: roles[i], name: roles[i], role: roles[i], x: c.x, z: c.z });
    state.players.set(p.id, p);
    sim.addPlayer(p);
  });
  const player = (id: string): PlayerState => state.players.get(id)!;
  // put a player somewhere directly (test setup)
  const place = (id: string, x: number, z: number): void => {
    const p = player(id);
    p.x = x; p.z = z;
    sim.addPlayer(p);
  };
  const run = (seconds: number, each?: (t: number) => void): void => {
    for (let t = 0; t < seconds; t += DT) {
      each?.(t);
      sim.tick(DT);
    }
  };
  // walk a player toward a point at a speed, sending real `pos` messages
  const walkTo = (id: string, x: number, z: number, sneaking = false): void => {
    const speed = sneaking ? TUNING.player.sneak : TUNING.player.walk;
    for (let i = 0; i < 400; i++) {
      const p = player(id);
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.01) break;
      const step = Math.min(d, speed * DT);
      const r = sim.receivePos(id, { x: p.x + (dx / d) * step, z: p.z + (dz / d) * step, facing: 0, moving: true, sneaking, seq: i });
      assert.ok(r.ok, `move rejected at (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
      sim.tick(DT);
    }
    sim.receivePos(id, { x, z, facing: 0, moving: false, sneaking, seq: 999 });
    sim.tick(DT);
  };
  const skipGrace = (): void => run(TUNING.cat.graceStart + DT);
  return { state, sim, log, player, place, run, walkTo, skipGrace };
}

describe("the cat", () => {
  it("grooms for 5 s at the start: no vision, no hearing", () => {
    const t = setup(2);
    const cat = t.state.cat;
    t.place("kiwi", cat.x, cat.z + 1.5); // right in front of him
    t.run(4.5);
    assert.strictEqual(t.player("kiwi").seen, 0);
    assert.strictEqual(t.state.cat.vision, 0);
  });

  it("Level 1: sleeps through sneaking, wakes up from a run of squeaks", () => {
    const t = setup(1);
    t.skipGrace();
    assert.strictEqual(t.state.cat.state, "SLEEP");
    // sneak around the left side
    t.walkTo("kiwi", 3.5, 1.5, true);
    t.walkTo("kiwi", 3.5, 3.5, true);
    assert.strictEqual(t.state.cat.state, "SLEEP");
    // now stomp back and forth across the squeaky boards at (4-5, 3-4)
    for (let i = 0; i < 3 && t.state.cat.state === "SLEEP"; i++) {
      t.walkTo("kiwi", 6.5, 3.5);
      t.walkTo("kiwi", 3.5, 3.5);
    }
    assert.notStrictEqual(t.state.cat.state, "SLEEP");
    assert.ok(t.log.noises.filter((n) => n.startsWith("squeak:7")).length >= 3);
  });

  it("Level 1: careless walking right next to him wakes him", () => {
    const t = setup(1);
    t.skipGrace();
    t.walkTo("pip", 9.5, 6.5);
    let woke = false;
    // back and forth one tile from his nose (footsteps: radius 2.5, loudness 0.15)
    for (let i = 0; i < 12 && !woke; i++) {
      t.walkTo("pip", 9.5, 4.5);
      t.walkTo("pip", 9.5, 6.5);
      woke = t.state.cat.state !== "SLEEP";
    }
    assert.ok(woke, "the cat should wake");
  });

  it("Level 2: follows its waypoints in order", () => {
    const t = setup(2);
    // keep everyone out of the way at the spawns (bottom left, out of his loop)
    const wps = t.sim.grid.waypoints.map((w) => tileCenter(w.tile));
    const visits: number[] = [];
    t.run(60, () => {
      const c = t.state.cat;
      wps.forEach((w, i) => {
        if (Math.hypot(w.x - c.x, w.z - c.z) < 0.3 && visits[visits.length - 1] !== i + 1) visits.push(i + 1);
      });
    });
    const seq = visits.join("");
    assert.ok(seq.includes("12341"), `visited ${seq}`);
    assert.strictEqual(t.state.cat.state, "PATROL");
  });

  it("Level 2: spots a player on its route, chases, pounces and jars them where they stood", () => {
    const t = setup(2);
    t.place("pip", 16.5, 2.5); // on the top leg, between waypoints 1 and 2, in plain sight
    const states = new Set<string>();
    t.run(30, () => states.add(t.state.cat.state));
    assert.ok(states.has("CHASE"), [...states].join(","));
    assert.ok(states.has("POUNCE"));
    const pip = t.player("pip");
    assert.ok(pip.jarred, "pip should be jarred");
    assert.ok(Math.abs(pip.x - 16.5) < 1e-9 && Math.abs(pip.z - 2.5) < 1e-9, "jarred where he stood");
    assert.ok(t.state.anyoneJarred);
    assert.ok(t.log.sfx.includes("jarClink"));
  });

  it("can't see a player standing still under a hide-spot table", () => {
    const t = setup(2);
    t.place("kiwi", 10.5, 7.5); // the hall chair (T) at (10, 7), right on his route from 4 to 1
    t.run(40);
    assert.ok(t.player("kiwi").hidden);
    assert.strictEqual(t.player("kiwi").seen, 0);
    assert.ok(!t.player("kiwi").jarred);
  });

  it("paws at a hide spot it saw you duck into, then leaves", () => {
    const t = setup(2);
    t.skipGrace();
    // stand where he'll notice, then duck under the hall chair once he's suspicious
    t.place("mochi", 10.5, 6.5);
    t.run(20, () => {
      const m = t.player("mochi");
      if (!m.hidden && m.seen >= 0.4) t.walkTo("mochi", 10.5, 7.5, true);
    });
    assert.ok(t.log.sfx.includes("patpat"), "the cat should paw at the hide spot");
    assert.ok(!t.player("mochi").jarred, "hide spots are safe in Levels 1-6");
  });

  it("ignores jarred players", () => {
    const t = setup(2);
    t.skipGrace();
    const k = t.player("kiwi");
    k.jarred = true;
    t.place("kiwi", 16.5, 2.5);
    t.run(15);
    assert.strictEqual(t.player("kiwi").seen, 0);
  });
});

describe("jars and rescue", () => {
  it("two friends holding F for 2.5 s free a jarred player", () => {
    const t = setup(1);
    t.skipGrace();
    const k = t.player("kiwi");
    k.jarred = true;
    t.place("mochi", k.x + 0.8, k.z);
    t.place("pip", k.x, k.z + 1.0);
    t.sim.setHold("mochi", "F", true);
    t.sim.setHold("pip", "F", true);
    t.run(2.4);
    assert.ok(k.jarred, "not yet");
    assert.ok(k.rescue > 0.9);
    assert.strictEqual(t.player("mochi").holdKind, "rescue");
    t.run(0.2);
    assert.ok(!k.jarred, "freed after 2.5 s");
    assert.ok(t.log.noises.includes("jarBreak:3"));
  });

  it("one friend alone can't do it: 'Need one more friend!'", () => {
    const t = setup(1);
    t.skipGrace();
    const k = t.player("kiwi");
    k.jarred = true;
    t.place("mochi", k.x + 0.8, k.z);
    t.sim.setHold("mochi", "F", true);
    t.run(3);
    assert.ok(k.jarred);
    assert.strictEqual(k.rescue, 0);
    assert.deepStrictEqual(t.log.toasts, ["Need one more friend!"]);
  });

  it("progress drains when nobody holds", () => {
    const t = setup(1);
    t.skipGrace();
    const k = t.player("kiwi");
    k.jarred = true;
    k.rescue = 0.5;
    t.run(0.5);
    assert.ok(Math.abs(k.rescue - 0.25) < 0.03);
  });

  it("two jars at once: 'Caught!' after 1.5 s", () => {
    const t = setup(1);
    t.skipGrace();
    t.player("kiwi").jarred = true;
    t.player("mochi").jarred = true;
    t.run(1.4);
    assert.strictEqual(t.log.caught, 0);
    t.run(0.2);
    assert.strictEqual(t.log.caught, 1);
  });

  it("a jarred player can wobble the jar (a decoy noise) every 3 s", () => {
    const t = setup(1);
    t.player("kiwi").jarred = true;
    t.sim.interact("kiwi");
    t.sim.interact("kiwi");
    t.run(0.1);
    assert.deepStrictEqual(t.log.noises.filter((n) => n.startsWith("wobble")), ["wobble:2"]);
  });
});

describe("items", () => {
  it("Kiwi picks up the thimble; Mochi can't", () => {
    const t = setup(2);
    const item = t.state.items.get("item")!;
    item.visible = true; // Mochi has already nudged it out of the sewing basket
    t.place("mochi", item.x, item.z + 0.5);
    t.sim.interact("mochi");
    assert.strictEqual(item.carriedBy, "");
    assert.deepStrictEqual(t.log.barks, ["mochi:wrong_mochi_item"]);
    t.place("kiwi", item.x, item.z + 0.5);
    t.sim.interact("kiwi");
    assert.strictEqual(item.carriedBy, "kiwi");
    assert.strictEqual(t.player("kiwi").carrying, "item");
  });

  it("a caught carrier drops the item next to the jar with a crash", () => {
    const t = setup(2);
    const item = t.state.items.get("item")!;
    item.visible = true; // already out of the sewing basket
    t.place("pip", 16.5, 2.5);
    t.sim.interact("pip"); // too far: nothing
    assert.strictEqual(item.carriedBy, "");
    t.place("pip", item.x, item.z);
    t.sim.interact("pip");
    t.walkTo("pip", 16.5, 2.5);
    t.run(30);
    assert.ok(t.player("pip").jarred);
    assert.strictEqual(item.carriedBy, "");
    assert.ok(Math.hypot(item.x - t.player("pip").x, item.z - t.player("pip").z) < 0.6);
    assert.ok(t.log.noises.includes("crash:5"));
  });
});

describe("winning", () => {
  it("Level 1: all three in the exit ends the level at once, 3 stars", () => {
    const t = setup(1);
    t.place("kiwi", 18.5, 4.5);
    t.place("mochi", 18.5, 5.5);
    t.place("pip", 19.5, 4.5);
    t.run(0.6);
    assert.deepStrictEqual(t.log.complete, [{ stars: 3, leftBehind: [] }]);
  });

  it("two in the exit must all hold F for 1.5 s: 1 star, one left behind", () => {
    const t = setup(1);
    t.place("kiwi", 18.5, 4.5);
    t.place("mochi", 18.5, 5.5);
    t.run(1);
    assert.strictEqual(t.log.complete.length, 0);
    assert.ok(t.state.exitReady);
    t.sim.setHold("kiwi", "F", true);
    t.run(1);
    assert.strictEqual(t.log.complete.length, 0, "both must hold");
    t.sim.setHold("mochi", "F", true);
    t.run(1.6);
    assert.deepStrictEqual(t.log.complete, [{ stars: 1, leftBehind: ["pip"] }]);
  });

  it("all home after someone was jarred: 2 stars", () => {
    const t = setup(1);
    t.state.anyoneJarred = true;
    t.place("kiwi", 18.5, 4.5);
    t.place("mochi", 18.5, 5.5);
    t.place("pip", 19.5, 4.5);
    t.run(0.6);
    assert.strictEqual(t.log.complete[0]?.stars, 2);
  });

  it("Level 2: no win until the thimble reaches the exit", () => {
    const t = setup(2);
    t.place("kiwi", 20.5, 7.5);
    t.place("mochi", 20.5, 8.5);
    t.place("pip", 21.5, 7.5);
    t.run(1);
    assert.strictEqual(t.log.complete.length, 0);
    const item = t.state.items.get("item")!;
    item.x = 20.5; item.z = 7.5;
    t.run(0.6);
    assert.strictEqual(t.log.complete.length, 1);
  });
});

describe("Phase 3 abilities", () => {
  it("Level 4: Pip picks the lock in 4 s, clicking every 0.8 s; the door opens and stays open", () => {
    const t = setup(4);
    t.skipGrace();
    t.place("pip", 11.5, 6.5);
    t.sim.interact("pip");
    t.sim.setHold("pip", "E", true);
    t.run(3.9);
    const door = t.state.doors.get("door0")!;
    assert.ok(!door.open && door.pick > 0.9, `pick ${door.pick}`);
    assert.strictEqual(t.player("pip").holdKind, "pick");
    t.run(0.2);
    assert.ok(door.open);
    assert.ok(t.sim.open.has("door0"));
    const clicks = t.log.noises.filter((n) => n.startsWith("lockClick"));
    assert.strictEqual(clicks.length, 6); // at 0, 0.8, 1.6, 2.4, 3.2 and 4.0 s
    assert.strictEqual(clicks[0], "lockClick:5");
    assert.ok(t.log.barks.includes("pip:ability_pip_lock"));
    // doors stay open: walk through
    t.walkTo("pip", 13.5, 6.5);
    assert.ok(t.player("pip").x > 13);
  });

  it("letting go keeps the progress for 2 s, then it drains at 10% per second", () => {
    const t = setup(4);
    t.place("pip", 11.5, 6.5);
    t.sim.interact("pip");
    t.sim.setHold("pip", "E", true);
    t.run(2);
    t.sim.setHold("pip", "E", false);
    const door = t.state.doors.get("door0")!;
    const held = door.pick;
    t.run(1.9);
    assert.ok(Math.abs(door.pick - held) < 1e-9, "kept for 2 s");
    t.run(1.1);
    assert.ok(Math.abs(door.pick - (held - 0.1)) < 0.02, `drained to ${door.pick}`);
  });

  it("Kiwi's cover muffles lock clicks to a quarter", () => {
    const t = setup(4);
    t.place("pip", 11.5, 6.5);
    t.place("kiwi", 11.5, 7.3);
    t.sim.setHold("kiwi", "Q", true);
    t.sim.interact("pip");
    t.sim.setHold("pip", "E", true);
    t.run(1);
    assert.strictEqual(t.player("kiwi").mode, "covering");
    assert.strictEqual(t.player("pip").mode, "covered");
    const click = t.log.noises.find((n) => n.startsWith("lockClick"))!;
    assert.ok(Math.abs(Number(click.split(":")[1]) - 1.25) < 1e-9, click);
  });

  it("Level 4: Mochi vents into the study in 1.2 s, invisible, then opens the latch in 1 s", () => {
    const t = setup(4);
    t.skipGrace();
    t.place("mochi", 8.5, 5.5);
    t.sim.interact("mochi");
    t.run(0.1);
    const m = t.player("mochi");
    assert.strictEqual(m.mode, "vent");
    assert.ok(m.hidden);
    assert.ok(t.log.barks.some((b) => b.startsWith("mochi:ability_mochi_vent")));
    t.run(1.2);
    assert.strictEqual(m.mode, "");
    assert.deepStrictEqual([m.x, m.z], [15.5, 8.5]);
    t.walkTo("mochi", 15.5, 6.5);
    t.walkTo("mochi", 13.5, 6.5);
    t.sim.interact("mochi");
    t.run(0.9);
    assert.ok(!t.state.doors.get("door0")!.open);
    assert.strictEqual(m.holdKind, "latch");
    t.run(0.2);
    assert.ok(t.state.doors.get("door0")!.open, "latch opened the door");
    assert.ok(t.log.sfx.includes("latchClack"));
  });

  it("walking away cancels the latch", () => {
    const t = setup(4);
    t.place("mochi", 13.5, 6.5);
    t.sim.interact("mochi");
    t.run(0.5);
    t.walkTo("mochi", 15.5, 6.5);
    t.run(1);
    assert.ok(!t.state.doors.get("door0")!.open);
  });

  it("Level 3: only Pip lifts the honey; carrying it makes loud, slower footsteps", () => {
    const t = setup(3);
    const honey = t.state.items.get("item")!;
    assert.strictEqual(honey.kind, "heavy");
    t.place("kiwi", honey.x - 0.6, honey.z);
    t.sim.interact("kiwi");
    assert.strictEqual(honey.carriedBy, "");
    assert.deepStrictEqual(t.log.barks, ["kiwi:wrong_kiwi_heavy"]);
    t.place("pip", honey.x - 0.6, honey.z);
    t.sim.interact("pip");
    assert.strictEqual(honey.carriedBy, "pip");
    assert.strictEqual(t.sim.carryOf(t.player("pip")), "heavy");
    // walking at heavy speed is allowed, walking at normal speed isn't
    const p = t.player("pip");
    assert.ok(!t.sim.receivePos("pip", { x: p.x, z: p.z + 0.3, facing: 0, moving: true, sneaking: false, seq: 1 }).ok);
    t.walkTo("pip", 22.5, 2.5);
    t.walkTo("pip", 22.5, 6.5, false);
    const steps = t.log.noises.filter((n) => n.startsWith("step"));
    assert.ok(steps.length > 0 && steps.every((n) => n === "step:4"), steps.join(","));
  });

  it("Kiwi covering Pip shrinks his heavy footsteps from 4 to 1", () => {
    const t = setup(3);
    const honey = t.state.items.get("item")!;
    t.place("pip", honey.x - 0.6, honey.z);
    t.sim.interact("pip");
    t.place("kiwi", honey.x - 0.6, honey.z + 0.8);
    t.sim.setHold("kiwi", "Q", true);
    t.log.noises.length = 0;
    // walk Pip a little at heavy speed, Kiwi stays close
    const p = t.player("pip");
    for (let i = 0; i < 20; i++) {
      t.sim.receivePos("pip", { x: p.x, z: p.z + (i % 2 ? 0.1 : -0.1), facing: 0, moving: true, sneaking: false, seq: i });
      t.sim.tick(0.05);
    }
    const steps = t.log.noises.filter((n) => n.startsWith("step"));
    assert.ok(steps.length > 0, "should step");
    assert.ok(steps.every((n) => Math.abs(Number(n.split(":")[1]) - 1) < 1e-9), steps.join(","));
  });

  it("Kiwi hides both friends in her circle, and only the ones standing still", () => {
    const t = setup(2);
    t.place("kiwi", 5.5, 8.5);
    t.place("mochi", 5.5, 10.2);
    t.place("pip", 7.4, 8.5);
    t.sim.setHold("kiwi", "Q", true);
    t.run(0.2);
    assert.ok(t.player("mochi").hidden && t.player("pip").hidden);
    // Kiwi can walk about, they stay hidden
    t.sim.receivePos("kiwi", { x: 5.6, z: 8.5, facing: 0, moving: true, sneaking: false, seq: 1 });
    t.run(DT);
    assert.ok(t.player("mochi").hidden);
    // Mochi moves: quiet, but not hidden
    t.sim.receivePos("mochi", { x: 5.6, z: 10.2, facing: 0, moving: true, sneaking: false, seq: 1 });
    t.run(DT);
    assert.strictEqual(t.player("mochi").mode, "covered");
    assert.ok(!t.player("mochi").hidden && t.player("pip").hidden);
    t.sim.setHold("kiwi", "Q", false);
    t.run(0.1);
    assert.ok(!t.player("pip").hidden);
  });

  it("Kiwi turns invisible on plain floor when she stands still, until she moves", () => {
    const t = setup(1);
    t.place("kiwi", 4.5, 8.5);
    t.sim.receivePos("kiwi", { x: 4.55, z: 8.5, facing: 0, moving: true, sneaking: false, seq: 0 });
    t.run(TUNING.kiwi.stillOnFloor / 2);
    assert.ok(!t.player("kiwi").hidden, "not yet");
    t.run(TUNING.kiwi.stillOnFloor);
    assert.ok(t.player("kiwi").hidden);
    t.sim.receivePos("kiwi", { x: 4.6, z: 8.5, facing: 0, moving: true, sneaking: true, seq: 1 });
    t.run(DT);
    assert.ok(!t.player("kiwi").hidden);
  });

  it("he walks right past a frozen Kiwi and the friend she's hiding", () => {
    const t = setup(2);
    t.skipGrace();
    t.place("kiwi", 10.5, 6.5); // where he usually notices people
    t.place("pip", 11.5, 6.5);
    t.sim.setHold("kiwi", "Q", true);
    let near = Infinity;
    t.run(40, () => {
      near = Math.min(near, Math.hypot(t.state.cat.x - 10.5, t.state.cat.z - 6.5));
      assert.ok(t.player("kiwi").seen === 0 && t.player("pip").seen === 0);
    });
    assert.ok(near < 2, `he came close (${near.toFixed(1)})`);
    assert.ok(!t.player("kiwi").jarred && !t.player("pip").jarred);
  });

  it("freezing on plain floor is too late once he's chasing Kiwi", () => {
    const t = setup(2);
    t.skipGrace();
    t.place("kiwi", 10.5, 6.5);
    let seq = 0, chased = false;
    t.run(60, () => {
      if (chased) return;
      chased = t.state.cat.state === "CHASE";
      // pace on the spot until he goes for her, then freeze
      const r = t.sim.receivePos("kiwi", { x: 10.5 + (seq % 2 ? 0.1 : 0), z: 6.5, facing: 0, moving: true, sneaking: false, seq: seq++ });
      assert.ok(r.ok || t.player("kiwi").jarred);
    });
    assert.ok(chased, "he should chase her");
    assert.ok(t.player("kiwi").jarred);
  });

  it("wrong-role barks are rate limited: one per character every 4 s", () => {
    const t = setup(4);
    t.place("kiwi", 11.5, 6.5);
    t.sim.interact("kiwi");
    t.sim.interact("kiwi");
    t.run(2);
    t.sim.interact("kiwi");
    assert.deepStrictEqual(t.log.barks, ["kiwi:wrong_kiwi_lock"]);
    t.run(2.1);
    t.sim.interact("kiwi");
    assert.strictEqual(t.log.barks.length, 2);
  });

  it("the cat ignores Mochi in a vent", () => {
    const t = setup(4);
    t.skipGrace();
    t.place("mochi", 15.5, 8.5); // the study vent, on his route
    t.sim.interact("mochi");
    t.run(0.5);
    assert.strictEqual(t.player("mochi").seen, 0);
  });
});

describe("Phase 5: barks, thought bubbles and tutorial cards", () => {
  it("getting caught: the victim and a teammate bark, the cat thinks, the jar card appears", () => {
    const t = setup(2);
    t.place("pip", 16.5, 2.5);
    t.run(30);
    assert.ok(t.player("pip").jarred);
    assert.ok(t.log.barks.some((b) => b.startsWith("pip:bark_spotted_pip")), t.log.barks.join(","));
    assert.ok(t.log.barks.some((b) => b.startsWith("pip:bark_jarred_pip")), t.log.barks.join(","));
    assert.ok(t.log.barks.some((b) => /^(kiwi|mochi):bark_teammateJarred/.test(b)), t.log.barks.join(","));
    assert.ok(t.log.cards.includes("jarred"));
    assert.ok(t.log.cards.includes("cone"));
    assert.ok(t.state.cat.bubbleSeq > 0);
  });

  it("the first squeak shows the squeak card once, and barks", () => {
    const t = setup(1);
    t.walkTo("mochi", 6.5, 3.5);
    t.walkTo("mochi", 3.5, 3.5);
    assert.deepStrictEqual(t.log.cards.filter((c) => c === "squeak"), ["squeak"]);
    assert.ok(t.log.barks.some((b) => b.startsWith("mochi:bark_squeak")));
  });

  it("barks wait for the cooldowns instead of being lost", () => {
    const t = setup(4);
    t.place("kiwi", 11.5, 6.5);
    t.place("pip", 8.5, 5.5);
    t.sim.interact("kiwi"); // wrong role: plays now
    t.sim.interact("pip");  // wrong role (vent): waits 1.5 s for the global cooldown
    assert.deepStrictEqual(t.log.barks, ["kiwi:wrong_kiwi_lock"]);
    t.run(1.6);
    assert.deepStrictEqual(t.log.barks, ["kiwi:wrong_kiwi_lock", "pip:wrong_pip_vent"]);
  });

  it("standing still for 20 s makes an idle bark", () => {
    const t = setup(1);
    t.run(20.2);
    assert.ok(t.log.barks.some((b) => b.includes("bark_idle")), t.log.barks.join(","));
  });

  it("winning sends who made it home and the time", () => {
    const t = setup(1);
    let got: { home: string[]; time: number } | null = null;
    const sim = t.sim as unknown as { events: { complete: (s: number, l: string[], h: string[], time: number) => void } };
    const original = sim.events.complete;
    sim.events.complete = (s, l, h, time) => { got = { home: h, time }; original(s, l, h, time); };
    t.place("kiwi", 18.5, 4.5);
    t.place("mochi", 18.5, 5.5);
    t.place("pip", 19.5, 4.5);
    t.run(0.6);
    assert.ok(got);
    assert.deepStrictEqual((got as { home: string[] }).home.sort(), ["kiwi", "mochi", "pip"]);
  });
});

describe("Level 3: the counter bell", () => {
  it("Mochi rings it, Sir Crumbs comes to look, and it rests before the next ring", () => {
    const t = setup(3, ["mochi"]);
    t.run(TUNING.cat.graceStart + 0.5); // let him finish grooming
    t.place("mochi", 8.5, 6.5);
    t.sim.interact("mochi");
    t.run(0.1); // noises go out on the next tick
    assert.ok(t.log.noises.includes(`bell:${TUNING.noise.bell[0]}`), "the bell dings");
    assert.strictEqual(t.state.cat.state, "INVESTIGATE", "he comes to look");
    assert.ok(t.log.barks.some((b) => b.startsWith("mochi:ability_mochi_bell")), "Mochi says something");
    assert.ok(t.state.bellWait > 0, "the bell needs a moment");
    // ringing again straight away does nothing
    t.sim.interact("mochi");
    t.run(0.1);
    assert.strictEqual(t.log.noises.filter((n) => n.startsWith("bell")).length, 1);
    // Mochi hides under the café table while he walks over
    t.place("mochi", 3.5, 4.5);
    t.run(7);
    const cat = t.state.cat;
    assert.ok(Math.hypot(cat.x - 8.5, cat.z - 7) < 1.8, `he walked to the bell (at ${cat.x.toFixed(1)}, ${cat.z.toFixed(1)})`);
    // after the rest, it rings again
    t.run(TUNING.bell.cooldown);
    assert.strictEqual(t.state.bellWait, 0);
    t.place("mochi", 8.5, 7.5);
    t.sim.interact("mochi");
    t.run(0.1);
    assert.strictEqual(t.log.noises.filter((n) => n.startsWith("bell")).length, 2);
  });

  it("only Mochi can ring it: Pip gets a line instead", () => {
    const t = setup(3, ["pip"]);
    t.run(TUNING.cat.graceStart + 0.5);
    t.place("pip", 8.5, 6.5);
    t.sim.interact("pip");
    assert.ok(!t.log.noises.some((n) => n.startsWith("bell")), "no ding");
    assert.ok(t.log.barks.includes("pip:wrong_pip_bell"));
  });
});

describe("Level 5: food, Mochi's pouch and Kiwi's colours", () => {
  it("Mochi stuffs food in her cheeks (up to 3), and taken food grows back after a while", () => {
    const t = setup(5, ["mochi"]);
    const mochi = t.player("mochi");
    t.place("mochi", 1.5, 2.2); // in the closet, by the blueberries at (1, 1)
    t.sim.interact("mochi");
    assert.strictEqual(mochi.pouch, "blueberry");
    const spot = t.state.food.get("food-1,1")!;
    assert.strictEqual(spot.ready, false, "gone for now");
    t.place("mochi", 2.5, 1.9); // by the blueberries at (2, 1)
    t.sim.interact("mochi");
    assert.strictEqual(mochi.pouch, "blueberry,blueberry");
    t.run(TUNING.food.respawn + 0.1);
    assert.strictEqual(spot.ready, true, "they grow back");
    t.place("mochi", 1.5, 2.2);
    t.sim.interact("mochi");
    assert.strictEqual(pouchList(mochi.pouch).length, TUNING.mochi.pouchMax);
    // a fourth doesn't fit, and she says so
    t.place("mochi", 2.5, 1.9);
    t.sim.interact("mochi");
    assert.strictEqual(pouchList(mochi.pouch).length, TUNING.mochi.pouchMax);
    assert.strictEqual(t.state.food.get("food-2,1")!.ready, true, "the food stays where it is");
    t.run(TUNING.bark.perCharacter + 0.5);
    assert.ok(t.log.barks.includes("mochi:ability_mochi_full"), t.log.barks.join(", "));
  });

  it("Kiwi eats food on the spot: its colour for 20 s, a warning near the end, then green again", () => {
    const t = setup(5, ["kiwi"]);
    const kiwi = t.player("kiwi");
    t.place("kiwi", 4.5, 11.8); // by the strawberry at (4, 12)
    t.sim.interact("kiwi");
    assert.strictEqual(kiwi.color, "red");
    assert.strictEqual(kiwi.colorLeft, TUNING.kiwi.colorTime);
    t.run(TUNING.kiwi.colorTime - TUNING.kiwi.flashLast - 0.5);
    assert.strictEqual(kiwi.color, "red", "still red");
    t.run(TUNING.kiwi.flashLast + 0.6);
    assert.strictEqual(kiwi.color, "", "back to leaf green");
    assert.strictEqual(kiwi.colorLeft, 0);
    t.run(TUNING.bark.perCharacter);
    assert.ok(t.log.barks.includes("kiwi:ability_kiwi_fade"), "she warns everyone she's fading");
  });

  it("Mochi hands Kiwi the oldest food in her cheeks, and Kiwi changes colour at once", () => {
    const t = setup(5, ["kiwi", "mochi"]);
    const kiwi = t.player("kiwi"), mochi = t.player("mochi");
    mochi.pouch = "blueberry,cheese";
    t.place("kiwi", 8.5, 10.5);
    t.place("mochi", 8.5, 11.2);
    t.sim.interact("mochi");
    assert.strictEqual(kiwi.color, "blue");
    assert.strictEqual(mochi.pouch, "cheese");
    t.sim.interact("mochi");
    assert.strictEqual(kiwi.color, "yellow");
    assert.strictEqual(mochi.pouch, "");
    t.sim.interact("mochi"); // nothing left to give
    assert.strictEqual(kiwi.color, "yellow");
  });

  it("Pip leaves the food alone", () => {
    const t = setup(5, ["pip"]);
    t.place("pip", 4.5, 11.8);
    t.sim.interact("pip");
    assert.strictEqual(t.state.food.get("food-4,12")!.ready, true);
    assert.ok(t.log.barks.includes("pip:wrong_pip_food"));
  });

  it("Kiwi standing still on a rug of her colour is hidden; walking, or the wrong colour, isn't", () => {
    const t = setup(5, ["kiwi"]);
    const kiwi = t.player("kiwi");
    kiwi.color = "blue";
    kiwi.colorLeft = TUNING.kiwi.colorTime;
    t.place("kiwi", 12.5, 8.5); // the blue rug's corner
    t.run(TUNING.kiwi.stillToBlend + 0.2);
    assert.strictEqual(kiwi.hidden, true, "part of the rug");
    // walking across it breaks the blend
    const r = t.sim.receivePos("kiwi", { x: 12.65, z: 8.5, facing: 0, moving: true, sneaking: false, seq: 1 });
    assert.ok(r.ok);
    t.run(DT * 2);
    assert.strictEqual(kiwi.hidden, false, "moving shows her");
    // the wrong colour never blends
    kiwi.color = "red";
    t.place("kiwi", 12.5, 8.5);
    t.run(1);
    assert.strictEqual(kiwi.hidden, false);
    t.run(TUNING.bark.perCharacter);
    assert.ok(t.log.barks.some((b) => b.startsWith("kiwi:ability_kiwi_blend")), "she said she blended in");
  });

  it("the whole plan works: closet berries, the hand-off, a blue Kiwi takes the button in plain sight, Pip opens the pet door", () => {
    const t = setup(5);
    t.skipGrace();
    // Mochi crawls from the vent by the spawn into the closet...
    t.place("mochi", 6.5, 12.5);
    t.sim.interact("mochi");
    t.run(TUNING.mochi.ventTime + 0.1);
    assert.deepStrictEqual([t.player("mochi").x, t.player("mochi").z], [2.5, 2.5], "in the closet");
    // ...fills her cheeks with blueberries...
    t.place("mochi", 1.5, 2.2);
    t.sim.interact("mochi");
    t.place("mochi", 2.5, 1.9);
    t.sim.interact("mochi");
    assert.strictEqual(t.player("mochi").pouch, "blueberry,blueberry");
    // ...and crawls back out
    t.place("mochi", 2.5, 2.5);
    t.sim.interact("mochi");
    t.run(TUNING.mochi.ventTime + 0.1);
    assert.deepStrictEqual([t.player("mochi").x, t.player("mochi").z], [6.5, 12.5], "back by the spawn");
    // she hands Kiwi a blueberry: Kiwi is blue
    t.place("mochi", 7.5, 11.6);
    t.place("kiwi", 7.5, 12.4);
    t.sim.interact("mochi");
    assert.strictEqual(t.player("kiwi").color, "blue");
    // Kiwi stands on the blue rug right in front of Sir Crumbs
    t.place("kiwi", 14.5, 6.7);
    t.run(3);
    assert.strictEqual(t.player("kiwi").hidden, true);
    assert.ok(t.player("kiwi").seen < 0.05, `he didn't notice her (meter ${t.player("kiwi").seen.toFixed(2)})`);
    t.sim.interact("kiwi");
    assert.strictEqual(t.player("kiwi").carrying, "item", "she has the button");
    // Pip picks the hook on the pet door, out of the cat's sight
    const door = t.sim.grid.doors[0].id;
    t.place("pip", 23.5, 6.5);
    t.sim.interact("pip");
    t.sim.setHold("pip", "E", true);
    t.run(TUNING.pip.pickTime + 0.2);
    assert.strictEqual(t.state.doors.get(door)!.open, true, "the pet door is open");
    t.sim.setHold("pip", "E", false);
    // everyone out with the button: three stars
    t.place("kiwi", 24.5, 6.5);
    t.place("mochi", 24.5, 7.5);
    t.place("pip", 25.4, 7.2);
    t.run(1);
    assert.strictEqual(t.log.complete.length, 1, "level complete");
    assert.strictEqual(t.log.complete[0].stars, 3);
  });
});

describe("Level 2: the thimble in the sewing basket", () => {
  it("only Mochi can nudge it out (a little clink); then Kiwi or Pip can carry it", () => {
    const t = setup(2, ["kiwi", "mochi"]);
    const item = t.state.items.get("item")!;
    assert.strictEqual(item.visible, false, "it starts in the basket");
    // Kiwi can't get it out, and can't pick up what's still inside
    t.place("kiwi", 15.5, 1.5);
    t.sim.interact("kiwi");
    assert.strictEqual(item.visible, false);
    assert.strictEqual(item.carriedBy, "");
    assert.ok(t.log.barks.includes("kiwi:wrong_kiwi_stash"), t.log.barks.join(", "));
    // Mochi climbs in and nudges it out
    t.place("mochi", 15.5, 2.2);
    t.sim.interact("mochi");
    t.run(0.1);
    assert.strictEqual(item.visible, true, "out on the floor");
    assert.ok(t.log.noises.includes(`nudge:${TUNING.noise.nudge[0]}`), "the cat can hear it");
    // now Kiwi can carry it
    t.sim.interact("kiwi");
    assert.strictEqual(item.carriedBy, "kiwi");
  });
});

describe("Level 6: wires, lights out, the boost and the ledge", () => {
  const holdE = (t: ReturnType<typeof setup>, id: string, seconds: number): void => {
    t.sim.interact(id);
    t.sim.setHold(id, "E", true);
    t.run(seconds);
    t.sim.setHold(id, "E", false);
  };

  it("Mochi holds E on a wire for 2 s: lights out for 25 s, he sees less; each wire works once", () => {
    const t = setup(6, ["mochi", "pip"]);
    t.skipGrace(); // he grooms with his eyes shut for the first 5 s
    t.place("mochi", 22.5, 1.5); // beside the wire behind the washer at (23, 1)
    t.sim.interact("mochi");
    t.sim.setHold("mochi", "E", true);
    t.run(TUNING.mochi.chewTime - 0.5);
    assert.strictEqual(t.state.lightsOut, 0, "not yet");
    assert.strictEqual(t.player("mochi").holdKind, "chew");
    t.run(0.7);
    t.sim.setHold("mochi", "E", false);
    assert.ok(t.state.lightsOut > TUNING.lightsOut.time - 1, `lights out (${t.state.lightsOut})`);
    assert.strictEqual(t.sim.brain.visionRange(), getLevel(6).cat.darkRange, "he can barely see");
    assert.ok(t.log.noises.some((n) => n.startsWith("chew")), "chewing makes a little noise");
    // the same wire again does nothing
    holdE(t, "mochi", TUNING.mochi.chewTime + 0.2);
    assert.strictEqual(t.state.chewedWires.split(";").length, 1);
    // Pip can't chew the other one
    t.place("pip", 2.5, 11.5);
    t.sim.interact("pip");
    t.run(TUNING.bark.perCharacter + 0.5); // barks wait their turn
    assert.ok(t.log.barks.includes("pip:wrong_pip_wire"), t.log.barks.join(", "));
    assert.strictEqual(t.state.chewedWires.split(";").length, 1, "Pip didn't chew it");
    // lights come back on
    t.run(TUNING.lightsOut.time);
    assert.strictEqual(t.state.lightsOut, 0);
    assert.strictEqual(t.sim.brain.lightsOut, false);
  });

  it("Pip and Kiwi hold F together at the machine: Kiwi goes up, takes the sock quietly, hops down with it", () => {
    const t = setup(6, ["kiwi", "pip"]);
    const sock = t.state.items.get("item")!;
    assert.strictEqual(sock.onLedge, true, "the sock starts on the ledge");
    t.place("pip", 13.5, 2.5); // the boost spot, under the ledge at (13, 1)
    t.place("kiwi", 13.5, 3.3);
    t.sim.setHold("pip", "F", true);
    t.sim.setHold("kiwi", "F", true);
    t.run(TUNING.pip.boostTime - 0.5);
    assert.strictEqual(t.player("kiwi").mode, "", "not yet");
    assert.strictEqual(t.player("kiwi").holdKind, "boost");
    t.run(0.7);
    const kiwi = t.player("kiwi");
    assert.strictEqual(kiwi.mode, "ledge", "up she goes");
    assert.strictEqual(kiwi.hidden, true, "nobody sees you up there");
    t.sim.setHold("pip", "F", false);
    t.sim.setHold("kiwi", "F", false);
    const crashes = t.log.noises.filter((n) => n.startsWith("crash")).length;
    t.sim.interact("kiwi");
    assert.strictEqual(sock.carriedBy, "kiwi", "she has the sock");
    assert.strictEqual(sock.onLedge, false);
    t.run(0.1);
    assert.strictEqual(t.log.noises.filter((n) => n.startsWith("crash")).length, crashes, "quietly");
    t.sim.interact("kiwi");
    assert.strictEqual(kiwi.mode, "", "hopped down");
    assert.ok(Math.hypot(kiwi.x - 13.5, kiwi.z - 2.5) < 0.01, "beside the machine");
    assert.strictEqual(sock.carriedBy, "kiwi", "still carrying it");
  });

  it("boosted Mochi pushes the sock off instead: it lands by Pip with a crash", () => {
    const t = setup(6, ["mochi", "pip"]);
    const sock = t.state.items.get("item")!;
    t.place("pip", 13.5, 2.5);
    t.place("mochi", 13.5, 3.3);
    t.sim.setHold("pip", "F", true);
    t.sim.setHold("mochi", "F", true);
    t.run(TUNING.pip.boostTime + 0.2);
    assert.strictEqual(t.player("mochi").mode, "ledge");
    t.sim.interact("mochi");
    t.run(0.1);
    assert.strictEqual(sock.onLedge, false);
    assert.strictEqual(sock.carriedBy, "");
    assert.ok(Math.hypot(sock.x - 13.5, sock.z - 2.5) < 0.01, "it lands by Pip");
    assert.ok(t.log.noises.includes(`crash:${TUNING.noise.crash[0]}`), "CRASH");
  });

  it("only Pip can boost", () => {
    const t = setup(6, ["kiwi", "mochi"]);
    t.place("kiwi", 13.5, 2.5);
    t.place("mochi", 13.5, 3.3);
    t.sim.setHold("kiwi", "F", true);
    t.sim.setHold("mochi", "F", true);
    t.run(TUNING.pip.boostTime + 1);
    assert.strictEqual(t.player("kiwi").mode, "");
    assert.strictEqual(t.player("mochi").mode, "");
  });

  it("the whole plan works: lights out, the boost, the sock, and everyone out", () => {
    const t = setup(6);
    t.skipGrace();
    t.place("mochi", 22.5, 1.5);
    holdE(t, "mochi", TUNING.mochi.chewTime + 0.1);
    assert.ok(t.state.lightsOut > 0, "lights out");
    t.place("pip", 13.5, 2.5);
    t.place("kiwi", 13.5, 3.3);
    t.sim.setHold("pip", "F", true);
    t.sim.setHold("kiwi", "F", true);
    t.run(TUNING.pip.boostTime + 0.1);
    t.sim.setHold("pip", "F", false);
    t.sim.setHold("kiwi", "F", false);
    t.sim.interact("kiwi");
    t.sim.interact("kiwi");
    assert.strictEqual(t.player("kiwi").carrying, "item");
    assert.ok(!t.player("kiwi").jarred && !t.player("pip").jarred, "nobody got caught in the dark");
    t.place("kiwi", 24.5, 11.5);
    t.place("mochi", 24.5, 12.5);
    t.place("pip", 25.4, 11.8);
    t.run(1);
    assert.strictEqual(t.log.complete.length, 1, "level complete");
    assert.strictEqual(t.log.complete[0].stars, 3);
  });
});

describe("Level 7, the finale: the croissant, the swipe and the Roomba", () => {
  it("only Pip can lift the Golden Croissant, and then Sir Crumbs hunts its smell", () => {
    const t = setup(7, ["kiwi", "pip"]);
    t.skipGrace();
    const item = t.state.items.get("item")!;
    assert.strictEqual(item.kind, "croissant");
    t.place("kiwi", item.x, item.z + 0.4);
    t.sim.interact("kiwi");
    assert.strictEqual(item.carriedBy, "", "too heavy for Kiwi");
    t.place("pip", item.x, item.z + 0.4);
    t.sim.interact("pip");
    assert.strictEqual(item.carriedBy, "pip");
    assert.strictEqual(t.sim.brain.hunting, true, "do i smell BUTTER");
    t.run(1);
    assert.ok(["HUNT", "INVESTIGATE", "CHASE", "POUNCE", "SEARCH"].includes(t.state.cat.state), t.state.cat.state);
  });

  it("he swipes into a hide spot he saw you duck into, and catches you near the edge", () => {
    const t = setup(7, ["kiwi", "mochi"]);
    t.skipGrace();
    t.place("kiwi", 12.5, 6.5); // under the foot of the bed
    t.place("mochi", 2.5, 12.5);
    t.sim.brain.rememberHide({ x: 12.5, z: 6.5 });
    t.run(5);
    assert.strictEqual(t.player("kiwi").jarred, true, "the paw went in");
  });

  it("the Roomba wanders and bumps loudly; you can ride it silently and hop off", () => {
    const t = setup(7, ["kiwi"]);
    t.skipGrace();
    assert.strictEqual(t.state.roombaOn, true);
    for (let i = 0; i < 400 && !t.log.noises.some((n) => n.startsWith("roomba")); i++) t.run(0.1);
    assert.ok(t.log.noises.includes(`roomba:${TUNING.noise.roomba[0]}`), "BONK");
    t.place("kiwi", t.state.roombaX, t.state.roombaZ);
    t.sim.interact("kiwi");
    assert.strictEqual(t.player("kiwi").mode, "roomba");
    const steps = t.log.noises.filter((n) => n.startsWith("step")).length;
    const at = { x: t.player("kiwi").x, z: t.player("kiwi").z };
    t.run(1.5);
    assert.ok(Math.hypot(t.player("kiwi").x - at.x, t.player("kiwi").z - at.z) > 0.3, "it carries her");
    assert.strictEqual(t.log.noises.filter((n) => n.startsWith("step")).length, steps, "no footsteps");
    t.sim.interact("kiwi");
    assert.strictEqual(t.player("kiwi").mode, "");
  });
});

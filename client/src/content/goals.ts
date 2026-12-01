// What each level asks of the team (PLAN.md Sections 5–7, "Intended route"),
// written as a short plan: the goal, then the steps and who does them, a few
// tips, and the two ability cards each role sees in this level. It's shown in
// the briefing, as the Plan panel during play (ticking steps off as the team
// gets there), and in full while Tab is held. On-screen text only: spoken
// lines live in script.ts.

import { type Role, TUNING } from "@snikisnak/shared";

/** Something the game can check to tick a step off ("none" = a tip that never ticks). */
export type GoalCheck =
  | "past_cat"            // someone has reached the exit zone
  | "item_out"            // Mochi has nudged the list item out of its hiding place (Level 2)
  | "item_carried"        // someone has picked up the list item (or it's already at the exit)
  | "item_home"           // the list item is at the exit
  | "door_open"           // the level's locked door is open
  | "bell_rung"           // Mochi has rung the counter bell
  | "cover_used"          // Kiwi has covered somebody
  | "cover_pip_carrying"  // Kiwi has covered Pip while he carried the heavy loot
  | "pouch_food"          // Mochi has had food in her cheeks
  | "kiwi_blue"           // Kiwi has been blue
  | "lights_out"          // Mochi has chewed a wire (Level 6)
  | "boosted"             // Pip has boosted someone onto a ledge
  | "none";

export interface GoalStep {
  /** Who does it: those roles, or everyone. */
  who: Role[] | "all";
  text: string;
  check: GoalCheck;
}

export interface AbilityHint { key: string; name: string; }

export interface LevelGoal {
  goal: string;
  steps: GoalStep[];
  tips: string[];
  /** The two ability cards each role sees in this level: what *you* do here. */
  abilities: Record<Role, [AbilityHint, AbilityHint]>;
}

export const GOALS: Readonly<Record<number, LevelGoal>> = {
  1: {
    goal: "Get all three of you out through the cat flap.",
    steps: [
      { who: "all", text: "Sneak past Sir Crumbs: hold Shift and step around the cracked boards.", check: "past_cat" },
      { who: ["kiwi"], text: "Kiwi: hold Q right next to a friend. Their footsteps go quiet.", check: "cover_used" },
      { who: "all", text: "Everyone to the cat flap. Two of you there can hold F to call it a night.", check: "none" },
    ],
    tips: [
      "Under furniture you're hidden while you sneak or stand still.",
      "Jarred? The other two stand by the jar and both hold F.",
    ],
    abilities: {
      kiwi: [{ key: "Q", name: "Cover a friend" }, { key: "Shift", name: "Sneak" }],
      mochi: [{ key: "Shift", name: "Sneak" }, { key: "2", name: "Ping \"Cat!\"" }],
      pip: [{ key: "Shift", name: "Sneak" }, { key: "F", name: "Free a friend" }],
    },
  },
  2: {
    goal: "Bring the silver thimble to the front door.",
    steps: [
      { who: ["mochi"], text: "Mochi: climb into the sewing basket (E) and nudge the thimble out. Only you fit.", check: "item_out" },
      { who: ["kiwi", "pip"], text: "Grab the thimble (E) and carry it. Mochi's arms are too short.", check: "item_carried" },
      { who: ["kiwi"], text: "Kiwi: walk beside whoever carries it, holding Q, to keep them quiet.", check: "cover_used" },
      { who: "all", text: "The thimble and everyone out the front door.", check: "item_home" },
    ],
    tips: [
      "His cone is what he sees: yellow is calm, orange means he noticed something.",
      "Once the thimble is out, Mochi is the lookout: press 2 to ping \"Cat!\" where he's heading.",
      "He walks a loop round the right-hand sideboard. The left side is safe to watch from.",
    ],
    abilities: {
      kiwi: [{ key: "E", name: "Carry the thimble" }, { key: "Q", name: "Cover the carrier" }],
      mochi: [{ key: "E", name: "Nudge the thimble out" }, { key: "2", name: "Ping \"Cat!\"" }],
      pip: [{ key: "E", name: "Carry the thimble" }, { key: "F", name: "Free a friend" }],
    },
  },
  3: {
    goal: "Carry the honey jar out the shop's front door.",
    steps: [
      { who: ["pip"], text: "Pip: lift the honey jar (E). Only Pip can, and it makes him loud.", check: "item_carried" },
      { who: ["kiwi"], text: "Kiwi: stick next to Pip and hold Q. His heavy steps get much quieter.", check: "cover_pip_carrying" },
      { who: ["mochi"], text: "Mochi: ring the counter bell (E) to call Sir Crumbs over, then run and hide.", check: "bell_rung" },
      { who: "all", text: "Honey out the front door, everyone with it.", check: "item_home" },
    ],
    tips: [
      "Squeaky boards by the honey: go round them.",
      `The bell needs ${TUNING.bell.cooldown} s before it rings again.`,
    ],
    abilities: {
      kiwi: [{ key: "Q", name: "Cover Pip" }, { key: "Shift", name: "Sneak" }],
      mochi: [{ key: "E", name: "Ring the bell" }, { key: "2", name: "Ping \"Cat!\"" }],
      pip: [{ key: "E", name: "Lift the honey" }, { key: "Shift", name: "Sneak (quieter)" }],
    },
  },
  4: {
    goal: "Get the golden pen nib out of the locked study.",
    steps: [
      { who: ["pip", "mochi"], text: "Open the study door. Pip: hold E at the door (loud clicks). Or Mochi: take the vent, then E on the latch (silent).", check: "door_open" },
      { who: ["kiwi"], text: "Kiwi: if Pip picks it, hold Q beside him. The clicks go quiet.", check: "cover_used" },
      { who: ["kiwi", "pip"], text: "Grab the pen nib by the desk (Kiwi or Pip).", check: "item_carried" },
      { who: "all", text: "The nib and everyone out through the garden door.", check: "item_home" },
    ],
    tips: [
      "Sir Crumbs patrols the study. Open the door when he's walking away from it.",
      "The desk lamp makes the nib's corner bright: he sees you sooner there.",
    ],
    abilities: {
      kiwi: [{ key: "Q", name: "Cover the clicks" }, { key: "E", name: "Carry the nib" }],
      mochi: [{ key: "E", name: "Vent" }, { key: "E", name: "Open the latch" }],
      pip: [{ key: "Hold E", name: "Pick the lock" }, { key: "E", name: "Carry the nib" }],
    },
  },
  5: {
    goal: "Take the blue button off the blue rug, right under Sir Crumbs's nose.",
    steps: [
      { who: ["mochi"], text: "Mochi: take the vent by the spawn into the closet and grab blueberries (E).", check: "pouch_food" },
      { who: ["mochi"], text: "Mochi: come back out and press E next to Kiwi to give her one.", check: "kiwi_blue" },
      { who: ["kiwi"], text: `Kiwi: you're blue for ${TUNING.kiwi.colorTime} s. Freeze on the blue rug when his gaze swings your way, then grab the button.`, check: "item_carried" },
      { who: ["pip"], text: "Pip: pick the hook on the pet door by the exit (hold E).", check: "door_open" },
      { who: "all", text: "The button and everyone out through the pet door.", check: "item_home" },
    ],
    tips: [
      "Standing still on a rug of her colour makes Kiwi invisible. Walking breaks it.",
      `Strawberry turns her red, cheese yellow, blueberries blue. Food grows back after ${TUNING.food.respawn} s.`,
    ],
    abilities: {
      kiwi: [{ key: "E", name: "Eat food" }, { key: "Still", name: "Blend on a rug" }],
      mochi: [{ key: "E", name: "Vent & pouch food" }, { key: "E", name: "Give Kiwi food" }],
      pip: [{ key: "Hold E", name: "Pick the pet door" }, { key: "E", name: "Carry the button" }],
    },
  },
  6: {
    goal: "Get the sparkly sock off the top of the machine and get out.",
    steps: [
      { who: ["mochi"], text: `Mochi: hold E on a wire (behind the washer, or the lamp cord) for ${TUNING.lightsOut.time} s of lights out.`, check: "lights_out" },
      { who: ["pip", "kiwi"], text: "Pip and Kiwi: stand together at the tall machine and both hold F. Pip boosts Kiwi up.", check: "boosted" },
      { who: ["kiwi"], text: "Kiwi: E to take the sock quietly, then E again to hop down.", check: "item_carried" },
      { who: "all", text: "The sock and everyone out by the dryer hose.", check: "item_home" },
    ],
    tips: [
      "In the dark he can barely see, but he hears better: sneak everywhere.",
      "The green bath mat hides Kiwi without any food: she's green already.",
      "Mochi can be boosted too. She pushes the sock off. Loudly.",
    ],
    abilities: {
      kiwi: [{ key: "F", name: "Get boosted up" }, { key: "E", name: "Take the sock" }],
      mochi: [{ key: "Hold E", name: "Chew a wire" }, { key: "2", name: "Ping \"Cat!\"" }],
      pip: [{ key: "F", name: "Boost a friend" }, { key: "Shift", name: "Sneak" }],
    },
  },
  7: {
    goal: "THE GOLDEN CROISSANT is under the bed. Bring it home and the heist is done!",
    steps: [
      { who: "all", text: "Watch the Roomba. Every time it bumps, Sir Crumbs stomps over to glare at it: that's your moment.", check: "none" },
      { who: ["pip"], text: "Pip: crawl under the bed from the side he isn't facing and lift the croissant (E). Only you can.", check: "item_carried" },
      { who: ["kiwi"], text: "Kiwi: stay right beside Pip holding Q. With the croissant he's very loud, and now Sir Crumbs hunts its smell.", check: "cover_used" },
      { who: "all", text: "Everyone out under the bedroom door with the croissant. Ride the Roomba for a silent trip if you dare.", check: "item_home" },
    ],
    tips: [
      "Don't duck under the bed while he watches: this time he swipes in after you.",
      "Press E next to the Roomba to ride it. You make no footsteps, but its bumps still bring him.",
      "The yellow rug hides Kiwi if she eats the cheese by the spawn.",
    ],
    abilities: {
      kiwi: [{ key: "Q", name: "Cover Pip" }, { key: "E", name: "Ride the Roomba" }],
      mochi: [{ key: "2", name: "Ping \"Cat!\"" }, { key: "E", name: "Ride the Roomba" }],
      pip: [{ key: "E", name: "Lift the croissant" }, { key: "Shift", name: "Sneak (please)" }],
    },
  },
};

/** The keys, for the Plan panel and the Tab overlay. */
export const CONTROLS: ReadonlyArray<[string, string]> = [
  ["WASD", "move (the mouse turns the camera)"],
  ["Shift", "sneak: slower, much quieter"],
  ["E", "use whatever the prompt says"],
  ["F", "team actions: free a friend, call it a night"],
  ["Q", "Kiwi: cover the friend next to you"],
  ["1-4", "ping: go here, cat!, wait, help"],
  ["V", "talk (M mutes your mic)"],
  ["Tab", "hold to see the plan"],
];

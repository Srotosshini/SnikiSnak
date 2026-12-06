// the to-do steps, tips and ability cards for each level

import { type Role, TUNING } from "@snikisnak/shared";

// something the game can check to tick a step off
export type GoalCheck =
  | "past_cat"            // someone has reached the exit zone
  | "item_out"            // Mochi has nudged the list item out of its hiding place (Level 2)
  | "item_carried"        // someone has picked up the list item (or it's already at the exit)
  | "item_home"           // the list item is at the exit
  | "door_open"           // the level's locked door is open
  | "bell_rung"           // Mochi has rung the counter bell
  | "cover_used"          // Kiwi has hidden somebody
  | "cover_pip_carrying"  // Kiwi has hidden Pip while he carried the heavy loot
  | "pouch_food"          // Mochi has had food in her cheeks
  | "kiwi_blue"           // Kiwi has been blue
  | "lights_out"          // Mochi has chewed a wire (Level 6)
  | "boosted"             // Pip has boosted someone onto a ledge
  | "none";

// where the "your job" marker points while a step is yours
export type GoalTarget =
  | "exit" | "stash" | "item" | "door" | "latch" | "bell" | "wire" | "boost"
  | "blueberry"   // the nearest blueberries
  | "pip" | "kiwi"
  | "friends"     // the nearest friend
  | "carrier";    // whoever has the list item

export interface GoalStep {
  // who does it: those roles, or everyone
  who: Role[] | "all";
  // the job in a few words, doing word first
  short: string;
  // the key for it, drawn as a keycap
  key?: string;
  // how, in a sentence
  text: string;
  check: GoalCheck;
  target?: GoalTarget;
  // don't start until this is done ("wait for..." instead)
  needs?: GoalCheck;
  // stops mattering once this is done
  skip?: GoalCheck;
}

export interface AbilityHint { key: string; name: string; }

export interface LevelGoal {
  goal: string;
  steps: GoalStep[];
  tips: string[];
  // the two ability cards each role sees in this level: what *you* do here
  abilities: Record<Role, [AbilityHint, AbilityHint]>;
}

export const GOALS: Readonly<Record<number, LevelGoal>> = {
  1: {
    goal: "Get all three of you out through the cat flap.",
    steps: [
      { who: ["kiwi"], short: "Hide your friends", key: "Hold Q", text: "Stand close to Mochi and Pip. In your circle they go quiet, and invisible when they stop.", check: "cover_used", target: "friends", skip: "past_cat" },
      { who: "all", short: "Sneak past Sir Crumbs", key: "Shift", text: "Hold Shift and go round the cracked boards. Under furniture nobody can see you.", check: "past_cat", target: "exit" },
      { who: "all", short: "Out through the cat flap", text: "Everyone to the flap. Two of you there can hold F to call it a night.", check: "none", target: "exit" },
    ],
    tips: [
      "Under furniture you're hidden while you sneak or stand still.",
      "Jarred? The other two stand by the jar and both hold F.",
    ],
    abilities: {
      kiwi: [{ key: "Still", name: "Turn invisible" }, { key: "Q", name: "Hide friends" }],
      mochi: [{ key: "Shift", name: "Sneak" }, { key: "2", name: "Ping \"Cat!\"" }],
      pip: [{ key: "Shift", name: "Sneak" }, { key: "F", name: "Free a friend" }],
    },
  },
  2: {
    goal: "Bring the silver thimble to the front door.",
    steps: [
      { who: ["mochi"], short: "Nudge the thimble out", key: "E", text: "It's in the sewing basket and only you fit in there.", check: "item_out", target: "stash" },
      { who: ["kiwi", "pip"], short: "Pick up the thimble", key: "E", text: "Grab it once it's out. Mochi's arms are too short.", check: "item_carried", target: "item", needs: "item_out" },
      { who: ["kiwi"], short: "Hide whoever carries it", key: "Hold Q", text: "Walk right next to them. If he looks your way, everyone freeze.", check: "cover_used", target: "carrier", skip: "item_home" },
      { who: "all", short: "Thimble to the front door", text: "The thimble and all three of you out the front door.", check: "item_home", target: "exit" },
    ],
    tips: [
      "His cone is what he sees: yellow is calm, orange means he noticed something.",
      "Once the thimble is out, Mochi is the lookout: press 2 to ping \"Cat!\" where he's heading.",
      "He walks a loop round the right-hand sideboard. The left side is safe to watch from.",
    ],
    abilities: {
      kiwi: [{ key: "Still", name: "Turn invisible" }, { key: "Q", name: "Hide friends" }],
      mochi: [{ key: "E", name: "Nudge the thimble out" }, { key: "2", name: "Ping \"Cat!\"" }],
      pip: [{ key: "E", name: "Carry the thimble" }, { key: "F", name: "Free a friend" }],
    },
  },
  3: {
    goal: "Carry the honey jar out the shop's front door.",
    steps: [
      { who: ["pip"], short: "Lift the honey jar", key: "E", text: "Only you can. It's heavy and it makes you loud, so keep Kiwi close.", check: "item_carried", target: "item" },
      { who: ["kiwi"], short: "Keep Pip quiet", key: "Hold Q", text: "Stay right next to him and his heavy steps go quiet. If the cat looks your way, freeze.", check: "cover_pip_carrying", target: "pip", skip: "item_home" },
      { who: ["mochi"], short: "Ring the counter bell", key: "E", text: "Sir Crumbs trots over to look. Ring it, then run and hide.", check: "bell_rung", target: "bell", skip: "item_home" },
      { who: "all", short: "Honey out the front door", text: "The jar and everyone with it.", check: "item_home", target: "exit" },
    ],
    tips: [
      "Squeaky boards by the honey: go round them.",
      `The bell needs ${TUNING.bell.cooldown} s before it rings again.`,
    ],
    abilities: {
      kiwi: [{ key: "Still", name: "Turn invisible" }, { key: "Q", name: "Hide friends" }],
      mochi: [{ key: "E", name: "Ring the bell" }, { key: "2", name: "Ping \"Cat!\"" }],
      pip: [{ key: "E", name: "Lift the honey" }, { key: "Shift", name: "Sneak (quieter)" }],
    },
  },
  4: {
    goal: "Get the golden pen nib out of the locked study.",
    steps: [
      { who: ["kiwi"], short: "Hush Pip at the lock", key: "Hold Q", text: "Lock picking clicks. Stand next to Pip while he works and nobody hears a thing.", check: "cover_used", target: "pip", skip: "door_open" },
      { who: ["pip"], short: "Pick the study lock", key: "Hold E", text: "Loud clicks! Start when he walks away from the door.", check: "door_open", target: "door" },
      { who: ["mochi"], short: "Or: vent in, open the latch", key: "E", text: "The vent comes out inside the study. E on the latch opens the door without a sound.", check: "door_open", target: "latch" },
      { who: ["kiwi", "pip"], short: "Grab the pen nib", key: "E", text: "It's on the desk corner, under the lamp. He sees you sooner in the light.", check: "item_carried", target: "item", needs: "door_open" },
      { who: "all", short: "Nib out the garden door", text: "The nib and everyone out through the garden door.", check: "item_home", target: "exit" },
    ],
    tips: [
      "Sir Crumbs patrols the study. Open the door when he's walking away from it.",
      "The desk lamp makes the nib's corner bright: he sees you sooner there.",
    ],
    abilities: {
      kiwi: [{ key: "Still", name: "Turn invisible" }, { key: "Q", name: "Hide friends" }],
      mochi: [{ key: "E", name: "Vent" }, { key: "E", name: "Open the latch" }],
      pip: [{ key: "Hold E", name: "Pick the lock" }, { key: "E", name: "Carry the nib" }],
    },
  },
  5: {
    goal: "Take the blue button off the blue rug, right under Sir Crumbs's nose.",
    steps: [
      { who: ["mochi"], short: "Grab blueberries", key: "E", text: "Take the vent by the start into the closet. E on the blueberries fills your cheeks.", check: "pouch_food", target: "blueberry", skip: "item_carried" },
      { who: ["mochi"], short: "Feed Kiwi a blueberry", key: "E", text: "Come back out and press E right next to Kiwi. She turns blue.", check: "kiwi_blue", target: "kiwi", skip: "item_carried" },
      { who: ["kiwi"], short: "Sneak onto the blue rug", key: "Shift", text: `Blue lasts ${TUNING.kiwi.colorTime} s. On the blue rug he can't see you. Grab the button with E!`, check: "item_carried", target: "item", needs: "kiwi_blue" },
      { who: ["pip"], short: "Pick the pet door hook", key: "Hold E", text: "The hook is on the pet door by the exit.", check: "door_open", target: "door" },
      { who: "all", short: "Button out the pet door", text: "The button and everyone out through the pet door.", check: "item_home", target: "exit" },
    ],
    tips: [
      "Green Kiwi sticks out on the blue rug. Blue Kiwi can sneak all over it and he sees nothing.",
      `Strawberry turns her red, cheese yellow, blueberries blue. Food grows back after ${TUNING.food.respawn} s.`,
    ],
    abilities: {
      kiwi: [{ key: "Still", name: "Turn invisible" }, { key: "Q", name: "Hide friends" }],
      mochi: [{ key: "E", name: "Vent & pouch food" }, { key: "E", name: "Give Kiwi food" }],
      pip: [{ key: "Hold E", name: "Pick the pet door" }, { key: "E", name: "Carry the button" }],
    },
  },
  6: {
    goal: "Get the sparkly sock off the top of the machine and get out.",
    steps: [
      { who: ["mochi"], short: "Chew a wire", key: "Hold E", text: `Behind the washer, or the lamp cord. You get ${TUNING.lightsOut.time} s of lights out.`, check: "lights_out", target: "wire", skip: "item_carried" },
      { who: ["pip", "kiwi"], short: "Boost Kiwi up the machine", key: "Hold F", text: "Stand together by the tall machine and both hold F.", check: "boosted", target: "boost", skip: "item_carried" },
      { who: ["kiwi"], short: "Take the sock", key: "E", text: "Quietly! Then E again to hop down.", check: "item_carried", target: "item", needs: "boosted" },
      { who: "all", short: "Sock out by the dryer hose", text: "The sock and everyone out by the dryer hose.", check: "item_home", target: "exit" },
    ],
    tips: [
      "In the dark he can barely see, but he hears better: sneak everywhere.",
      "Kiwi can sneak across the green bath mat unseen. She's green already!",
      "Mochi can be boosted too. She pushes the sock off. Loudly.",
    ],
    abilities: {
      kiwi: [{ key: "Still", name: "Turn invisible" }, { key: "Q", name: "Hide friends" }],
      mochi: [{ key: "Hold E", name: "Chew a wire" }, { key: "2", name: "Ping \"Cat!\"" }],
      pip: [{ key: "F", name: "Boost a friend" }, { key: "Shift", name: "Sneak" }],
    },
  },
  7: {
    goal: "THE GOLDEN CROISSANT is under the bed. Bring it home and the heist is done!",
    steps: [
      { who: ["pip"], short: "Lift the croissant", key: "E", text: "It's under the bed. Crawl in from the side he isn't facing. Only you can lift it.", check: "item_carried", target: "item" },
      { who: ["kiwi"], short: "Keep Pip quiet", key: "Hold Q", text: "With the croissant he's very loud, and Sir Crumbs hunts its smell. Stay right next to him.", check: "cover_pip_carrying", target: "pip", skip: "item_home" },
      { who: ["mochi"], short: "Be the lookout", key: "2", text: "Ping \"Cat!\" where he's heading. Every Roomba bump pulls him away: tell the others to go.", check: "none" },
      { who: "all", short: "Croissant out the bedroom door", text: "Everyone out under the door with it. Ride the Roomba for a silent trip, if you dare.", check: "item_home", target: "exit" },
    ],
    tips: [
      "Every time the Roomba bumps, Sir Crumbs stomps over to glare at it. That's your moment.",
      "Don't duck under the bed while he watches: this time he swipes in after you.",
      "Press E next to the Roomba to ride it. You make no footsteps, but its bumps still bring him.",
      "Kiwi can sneak across the yellow rug unseen if she eats the cheese by the spawn.",
    ],
    abilities: {
      kiwi: [{ key: "Still", name: "Turn invisible" }, { key: "Q", name: "Hide friends" }],
      mochi: [{ key: "2", name: "Ping \"Cat!\"" }, { key: "E", name: "Ride the Roomba" }],
      pip: [{ key: "E", name: "Lift the croissant" }, { key: "Shift", name: "Sneak (please)" }],
    },
  },
};

// the keys, for the Plan panel and the Tab overlay
export const CONTROLS: ReadonlyArray<[string, string]> = [
  ["WASD", "move (the mouse turns the camera)"],
  ["Shift", "sneak: slower, much quieter"],
  ["E", "use whatever the prompt says"],
  ["F", "team actions: free a friend, call it a night"],
  ["Q", "Kiwi: hide friends in your circle"],
  ["1-4", "ping: go here, cat!, wait, help"],
  ["V", "talk (M mutes your mic)"],
  ["T", "type to your team, Enter sends"],
  ["Tab", "hold to see the plan"],
];

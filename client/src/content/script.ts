// every line of dialogue in the game, stored as data so the blip voices can read it

export type Speaker = "crow" | "kiwi" | "mochi" | "pip" | "crumbs";

export interface Line {
  id: string;
  who: Speaker;
  text: string;
  emote?: string;
}

export const LINES: readonly Line[] = [
  // Level intros
  { id: "l1_crow_1", who: "crow", text: "Item one. Get in, don't get eaten. Sir Crumbs naps by the boots." },
  { id: "l1_pip_1", who: "pip", text: "Easy. Cats sleep, like, twenty hours a day." },
  { id: "l1_kiwi_1", who: "kiwi", text: "So he's awake for four of them. Which four?" },

  { id: "l2_crow_1", who: "crow", text: "A silver thimble, in the sewing basket. Sir Crumbs walks this hallway at night." },
  { id: "l2_mochi_1", who: "mochi", text: "Fast or slow?" },
  { id: "l2_crow_2", who: "crow", text: "Smugly." },

  { id: "l3_crow_1", who: "crow", text: "Honey. The big jar with the bee on it." },
  { id: "l3_pip_1", who: "pip", text: "Heavy loot. My specialty." },
  { id: "l3_kiwi_1", who: "kiwi", text: "Your specialty is being loud." },
  { id: "l3_pip_2", who: "pip", text: "While carrying heavy loot. Yes." },

  { id: "l4_crow_1", who: "crow", text: "The golden pen nib. The study is locked. Humans lock what they love." },
  { id: "l4_mochi_1", who: "mochi", text: "I love snacks and I never lock them." },
  { id: "l4_crow_2", who: "crow", text: "That's why you never have any." },

  { id: "l5_crow_1", who: "crow", text: "The blue button fell on the blue rug, right in front of Sir Crumbs's cushion." },
  { id: "l5_kiwi_1", who: "kiwi", text: "Right in front of him?" },
  { id: "l5_crow_2", who: "crow", text: "He's watching TV. The TV is off. He's watching the dark." },

  { id: "l6_crow_1", who: "crow", text: "One sparkly sock, on top of the dryer, under the big lamp." },
  { id: "l6_pip_1", who: "pip", text: "The lamp's a problem." },
  { id: "l6_mochi_1", who: "mochi", text: "What lamp?", emote: "crunch" },

  { id: "l7_crow_1", who: "crow", text: "This is it. THE GOLDEN CROISSANT. Under the bed, guarded by Sir Crumbs. And a robot." },
  { id: "l7_kiwi_1", who: "kiwi", text: "Annoyed at what?" },
  { id: "l7_crow_2", who: "crow", text: "You. The moment he smells butter." },
  { id: "l7_mochi_1", who: "mochi", text: "Is that a robot? Can I ride the robot?" },

  { id: "l8_crow_1", who: "crow", text: "This is it. The Golden Croissant, in the breadbox. Two buttons open it." },
  { id: "l8_pip_1", who: "pip", text: "And then I carry it?" },
  { id: "l8_crow_2", who: "crow", text: "Gently. Lovingly. Like it's a croissant." },
  { id: "l8_kiwi_1", who: "kiwi", text: "It IS a croissant." },
  { id: "l8_crow_3", who: "crow", text: "Then you understand." },

  // wrong-role barks
  { id: "wrong_mochi_item", who: "mochi", text: "Too big. My arms are decorative." },
  { id: "wrong_mochi_lock", who: "mochi", text: "I tried licking it. Didn't work." },
  { id: "wrong_kiwi_lock", who: "kiwi", text: "I don't do locks. I do worrying." },
  { id: "wrong_kiwi_heavy", who: "kiwi", text: "I can lift exactly zero of that." },
  { id: "wrong_kiwi_vent", who: "kiwi", text: "Vents are for hamsters and regret." },
  { id: "wrong_pip_vent", who: "pip", text: "My shoulders say no." },
  { id: "wrong_pip_wire", who: "pip", text: "I'm not chewing that. I have standards." },
  { id: "wrong_kiwi_bell", who: "kiwi", text: "Ring a bell? On purpose? Absolutely not." },
  { id: "wrong_pip_bell", who: "pip", text: "I don't ring bells. I'm a professional." },
  { id: "wrong_pip_food", who: "pip", text: "Not my department. I do loot, not lunch." },
  { id: "wrong_kiwi_stash", who: "kiwi", text: "A basket full of pins? I'll pass, thanks." },
  { id: "wrong_pip_stash", who: "pip", text: "I'd get stuck. Then I'm just a raccoon in a basket." },
  { id: "wrong_kiwi_wire", who: "kiwi", text: "Chew a wire? I'd rather not glow, thanks." },

  // ability barks
  { id: "ability_pip_lock", who: "pip", text: "Click... click... come on, sweetheart." },
  { id: "ability_mochi_vent_1", who: "mochi", text: "Into the tube!" },
  { id: "ability_mochi_vent_2", who: "mochi", text: "Smells like dust and adventure." },
  { id: "ability_mochi_vent_3", who: "mochi", text: "Breathe in... breathe in... POP." },
  { id: "ability_mochi_bell_1", who: "mochi", text: "Ding ding! Shop's open, big guy!" },
  { id: "ability_mochi_bell_2", who: "mochi", text: "Yoo-hoo! Free samples over here!" },


  // in-game barks. Ids match shared/src/barks.ts
  { id: "bark_spotted_kiwi_1", who: "kiwi", text: "He sees me. He SEES me." },
  { id: "bark_spotted_kiwi_2", who: "kiwi", text: "I'm a lamp. Just a lamp." },
  { id: "bark_spotted_mochi_1", who: "mochi", text: "Cute AND scary!" },
  { id: "bark_spotted_mochi_2", who: "mochi", text: "Run now, snack later!" },
  { id: "bark_spotted_pip_1", who: "pip", text: "Okay. Plan B." },
  { id: "bark_spotted_pip_2", who: "pip", text: "This is fine. Professionally." },
  { id: "bark_jarred_kiwi_1", who: "kiwi", text: "I'm in a jar. Again." },
  { id: "bark_jarred_mochi_1", who: "mochi", text: "It's roomy in here!" },
  { id: "bark_jarred_pip_1", who: "pip", text: "I meant to do that." },
  { id: "bark_teammateJarred_kiwi_1", who: "kiwi", text: "Hold on, we're coming!" },
  { id: "bark_teammateJarred_mochi_1", who: "mochi", text: "I'll save you! Who's helping me save you?" },
  { id: "bark_teammateJarred_pip_1", who: "pip", text: "Nobody panic. I'm panicking a little." },
  { id: "bark_rescued_kiwi_1", who: "kiwi", text: "Thank you thank you thank you." },
  { id: "bark_rescued_mochi_1", who: "mochi", text: "Freedom! Snacks?" },
  { id: "bark_rescued_pip_1", who: "pip", text: "Took you long enough. ...Thanks." },
  { id: "bark_grab_kiwi_1", who: "kiwi", text: "Got it. Can we go home now?" },
  { id: "bark_grab_mochi_1", who: "mochi", text: "I can't carry it, but I believe in it." },
  { id: "bark_grab_pip_1", who: "pip", text: "Smooth. Like butter." },
  { id: "bark_lightsOut_kiwi_1", who: "kiwi", text: "It's dark. I don't like dark." },
  { id: "bark_lightsOut_mochi_1", who: "mochi", text: "Crunch. Oops. You're welcome." },
  { id: "bark_lightsOut_pip_1", who: "pip", text: "Now we're talking." },
  { id: "bark_hiding_kiwi_1", who: "kiwi", text: "I am a shoe. I am a shoe." },
  { id: "bark_hiding_mochi_1", who: "mochi", text: "Hidey hole!" },
  { id: "bark_hiding_pip_1", who: "pip", text: "Blending in. Kind of." },
  { id: "bark_squeak_kiwi_1", who: "kiwi", text: "Sorry! Sorry, floor." },
  { id: "bark_squeak_mochi_1", who: "mochi", text: "Was that me? That was me." },
  { id: "bark_squeak_pip_1", who: "pip", text: "That board had it coming." },
  { id: "bark_catGivesUp_kiwi_1", who: "kiwi", text: "Is he gone? He's gone. Is he?" },
  { id: "bark_catGivesUp_mochi_1", who: "mochi", text: "Bye, kitty!" },
  { id: "bark_catGivesUp_pip_1", who: "pip", text: "Lost him." },
  { id: "bark_leftBehind_kiwi_1", who: "kiwi", text: "I'm so sorry, I'll bring you a raisin." },
  { id: "bark_leftBehind_mochi_1", who: "mochi", text: "I'm leaving you my imaginary snacks." },
  { id: "bark_leftBehind_pip_1", who: "pip", text: "We'll come back for you. Probably tomorrow." },
  { id: "bark_idle_kiwi_1", who: "kiwi", text: "Does anyone else hear the fridge humming?" },
  { id: "bark_idle_mochi_1", who: "mochi", text: "Are we there yet?" },
  { id: "bark_idle_pip_1", who: "pip", text: "I could do this in my sleep. Not literally." },
  { id: "ability_kiwi_blend_1", who: "kiwi", text: "Just a rug. Nothing to see." },
  { id: "ability_kiwi_blend_2", who: "kiwi", text: "I'm blue now. Emotionally too." },
  { id: "ability_kiwi_vanish_1", who: "kiwi", text: "Just a floor. Nothing to see." },
  { id: "ability_kiwi_vanish_2", who: "kiwi", text: "I'm a lamp. I'm a lamp. I'm a lamp." },
  { id: "ability_kiwi_vanish_3", who: "kiwi", text: "Nobody here but us floorboards.", emote: "whispers" },
  { id: "ability_kiwi_eat_1", who: "kiwi", text: "Tastes like a disguise." },
  { id: "ability_kiwi_eat_2", who: "kiwi", text: "Oh no. I can feel it in my tail." },
  { id: "ability_kiwi_fade", who: "kiwi", text: "Uh oh, I'm fading. Somebody feed me!" },
  { id: "ability_mochi_pouch_1", who: "mochi", text: "Cheek storage: engaged." },
  { id: "ability_mochi_pouch_2", who: "mochi", text: "Mine. Kidding. Mostly kidding." },
  { id: "ability_mochi_full", who: "mochi", text: "Mmf. Cheeks full. Mmmf." },
  { id: "ability_mochi_give_1", who: "mochi", text: "Open wide, leafy!" },
  { id: "ability_mochi_give_2", who: "mochi", text: "Fresh from my face. You're welcome." },
  { id: "ability_mochi_nudge_1", who: "mochi", text: "Thimble incoming!" },
  { id: "ability_mochi_nudge_2", who: "mochi", text: "Found it! Also found a button. Keeping that." },
  { id: "ability_mochi_chew_1", who: "mochi", text: "Nom nom nom... hang on... nom." },
  { id: "ability_pip_boost_1", who: "pip", text: "Up you go. Lift with the legs." },
  { id: "ability_pip_boost_2", who: "pip", text: "Hup! Professional boosting service." },
  { id: "ability_kiwi_sock_1", who: "kiwi", text: "Got the sock. Very sparkly. Slightly damp." },
  { id: "ability_mochi_push_1", who: "mochi", text: "Oops. Gravity did it." },
  { id: "ability_mochi_roomba", who: "mochi", text: "WHEEE... wheee.", emote: "whispers" },

  // Sir Crumbs's thought bubbles. He never speaks
  { id: "cat_sleep_1", who: "crumbs", text: "zzz" },
  { id: "cat_sleep_2", who: "crumbs", text: "...tuna..." },
  { id: "cat_stir_1", who: "crumbs", text: "hm?" },
  { id: "cat_investigate_1", who: "crumbs", text: "what was that" },
  { id: "cat_investigate_2", who: "crumbs", text: "a snack?" },
  { id: "cat_spotted_1", who: "crumbs", text: "!!" },
  { id: "cat_chase_1", who: "crumbs", text: "mine mine mine" },
  { id: "cat_search_1", who: "crumbs", text: "i know you're here" },
  { id: "cat_giveup_1", who: "crumbs", text: "...probably nothing" },
  { id: "cat_giveup_2", who: "crumbs", text: "eh. nap." },
  { id: "cat_catch_1", who: "crumbs", text: "for the collection." },
  { id: "cat_lightsout_1", who: "crumbs", text: "who turned off the moon" },
  { id: "cat_roomba_1", who: "crumbs", text: "THE ENEMY" },
  { id: "cat_croissant_1", who: "crumbs", text: "...do i smell BUTTER" },
  // the sleeping-cat start screen
  { id: "start_wall_top", who: "crow", text: "Midnight" },
  { id: "start_wall_bottom", who: "crow", text: "Sneaky Snacks" },
  { id: "start_wall_byline", who: "crow", text: "by Maliha Nahiyan Srotosshini" },
  { id: "start_sign_host", who: "pip", text: "host" },
  { id: "start_sign_join", who: "mochi", text: "join" },
  { id: "start_sign_settings", who: "kiwi", text: "settings" },
  { id: "start_hint_host", who: "pip", text: "start a room" },
  { id: "start_hint_join", who: "mochi", text: "enter a code" },
  { id: "start_hint_settings", who: "kiwi", text: "sound and controls" },
  { id: "start_shh", who: "crow", text: "Shhh!" },
  { id: "start_sound_note", who: "crow", text: "click anywhere to wake up the sound (not the cat)" },
  { id: "start_card_host_title", who: "pip", text: "who's on the job tonight?" },
  { id: "start_card_join_title", who: "mochi", text: "psst. got the secret code?" },
  { id: "start_card_host_crew", who: "pip", text: "you need 3 players to start: you and 2 friends, each on their own computer." },
  { id: "start_card_join_crew", who: "mochi", text: "you need 3 players to start. ask your friend for their code, or go back and host a game." },
  { id: "start_card_name", who: "crow", text: "your smuggler name" },
  { id: "start_card_name_placeholder", who: "crow", text: "nameless bandit" },
  { id: "start_card_code", who: "mochi", text: "the secret code" },
  { id: "start_card_back", who: "crow", text: "back to the cat" },
  { id: "start_card_go_host", who: "pip", text: "open the hideout" },
  { id: "start_card_go_join", who: "mochi", text: "sneak in" },
  { id: "start_card_busy", who: "crow", text: "tiptoeing..." },
  { id: "results_finale", who: "crow", text: "THE GOLDEN CROISSANT. In my claws at last. You three are knighted. Sir Kiwi, Sir Mochi, Sir Pip. Now go away, I'm eating." },

  // opening cutscene "The Royal Errand"
  { id: "cut_crow_1", who: "crow", text: "Ahem. AHEM. Up, you lazy lumps!" },
  { id: "cut_crow_2", who: "crow", text: "Bow before Queen Corvina, ruler of this rooftop and keeper of ninety-nine bottle caps!" },
  { id: "cut_pip_1", who: "pip", text: "Ninety-eight. You swapped one for a gummy worm." },
  { id: "cut_crow_3", who: "crow", text: "Ninety-eight and a gummy worm. SILENCE." },
  { id: "cut_crow_crew", who: "crow", text: "Behold, my royal smugglers." },
  { id: "cut_crow_4", who: "crow", text: "Tonight the Big House sleeps. The humans are snoring, and the pantry is FULL." },
  { id: "cut_crow_5", who: "crow", text: "And your queen... is peckish." },
  { id: "cut_crow_list", who: "crow", text: "So you'll sneak in and fetch me everything on this list. One thing a night." },
  { id: "cut_kiwi_1", who: "kiwi", text: "That's a really long list." },
  { id: "cut_crow_6", who: "crow", text: "It's a CURATED list." },
  { id: "cut_mochi_1", who: "mochi", text: "Is 'snacks for Mochi' on there?" },
  { id: "cut_crow_7", who: "crow", text: "No." },
  { id: "cut_mochi_2", who: "mochi", text: "...Now it is.", emote: "scribbles with a crayon stub" },
  { id: "cut_crow_8", who: "crow", text: "One warning. The house has a guard: Sir Crumbs, the cat." },
  { id: "cut_crow_9", who: "crow", text: "He has never lost a mouse." },
  { id: "cut_kiwi_2", who: "kiwi", text: "Good thing I'm a chameleon.", emote: "turns grey" },
  { id: "cut_crow_10", who: "crow", text: "He has never lost a chameleon either. Probably." },
  { id: "cut_crow_rules_1", who: "crow", text: "So. Rules. Tiptoe. The floorboards are tattletales." },
  { id: "cut_crow_rules_2", who: "crow", text: "If he looks your way, duck under a table or a chair. Cats never check under things. Usually." },
  { id: "cut_crow_rules_3", who: "crow", text: "If he catches you, he pops you in a jar. The other two open the lid. Teamwork. Yuck." },
  { id: "cut_pip_3", who: "pip", text: "And if he jars all three of us?" },
  { id: "cut_crow_hire", who: "crow", text: "Then I hire new smugglers." },
  { id: "cut_crow_11", who: "crow", text: "And last of all, my heart's desire... THE GOLDEN CROISSANT." },
  { id: "cut_crow_12", who: "crow", text: "It's at the very bottom of the list. Work your way up to it." },
  { id: "cut_crow_13", who: "crow", text: "Now go! And if you get caught... I have never met you." },

  // ending cutscene "The Croissant Ceremony"
  { id: "end_crow_1", who: "crow", text: "The Golden Croissant... it's... warm." },
  { id: "end_pip_1", who: "pip", text: "It got sat on a little." },
  { id: "end_crow_2", who: "crow", text: "Silence. Perfection." },
  { id: "end_crow_3", who: "crow", text: "Now. Item eight." },
  { id: "end_crow_4", who: "crow", text: "...'snacks for mochi'?" },
  { id: "end_mochi_1", who: "mochi", text: "Huh. Weird. Must've been the wind.", emote: "looks very innocent" },
  { id: "end_crow_5", who: "crow", text: "...Fine. Royal decree. Snacks for EVERYONE." },
  { id: "end_kiwi_1", who: "kiwi", text: "I'm every colour right now and I can't stop!" },
  { id: "end_crumbs_1", who: "crumbs", text: "...next time." },
  { id: "end_pip_2", who: "pip", text: "Ninety-nine. We're even.", emote: "hands over a bottle cap" },
  { id: "end_crow_6", who: "crow", text: "...Ninety-nine and a HALF." },
  { id: "end_mochi_2", who: "mochi", text: "Wait, are the credits snacks too?" },

  // results lines
  { id: "results_3", who: "crow", text: "Flawless. I'm adding you to my collection. Of favourites." },
  { id: "results_2", who: "crow", text: "Everyone home! Mostly in one piece." },
  { id: "results_1", who: "crow", text: "You left one behind? Bold. Fetch them later." },
  { id: "results_caught", who: "crow", text: "Two in jars? I have never met you." },
];

const byId = new Map(LINES.map((l) => [l.id, l]));

export function line(id: string): Line {
  const l = byId.get(id);
  if (!l) throw new Error(`No line with id ${id}`);
  return l;
}

export function hasLine(id: string): boolean {
  return byId.has(id);
}

export const SPEAKER_NAMES: Record<Speaker, string> = {
  crow: "Queen Corvina", kiwi: "Kiwi", mochi: "Mochi", pip: "Pip", crumbs: "Sir Crumbs",
};

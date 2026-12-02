# Changelog

## Your name under the game name (2026-12-03)

- **Start screen:** "by Maliha Nahiyan Srotosshini" sits on the wall just under the LED sign, in smaller cream handwriting with a dark outline. It has no glow, so it stays easy to read.
- **The title card** at the end of the opening cutscene shows it too, in small letters under "Midnight Sneaky Snack".
- The text is `start_wall_byline` in client/src/content/script.ts. Its size and gap are `bylineWidth` and `bylineGap` in `LAYOUT.wallSign`.

## The opening cutscene: slower, complete, and it makes sense now (2026-12-03)

Play-testers said the opening was too fast, lines got cut off, and the story didn't hang together.

- **Every line stays up long enough to read.** How long depends on its length: about 1 second plus 18 letters a second. The voice finishes typing in the first 70% of that time, and the rest is for reading the whole line. Before, a long line finished typing at the very moment its bubble vanished.
- **Lines never overlap or get cut off.** The opening is now built in story order, and each line starts only after the one before it is done. It runs about 2 minutes instead of 72 seconds, and everyone can still skip it by holding Space.
- **The story is told in order:**
  - who the Queen is;
  - who the smugglers are (she introduces them before the name cards);
  - the job: the house is asleep, she's peckish, fetch everything on her list, one thing a night;
  - the list, Mochi's crayon joke and the guard, Sir Crumbs;
  - the rules, which now say plainly that he puts you in a jar and the other two open it;
  - the Golden Croissant, "at the very bottom of the list".
  - Lines that pointed at things that never happened are gone: the "item eight" line and Pip reading out a list nobody showed.
- **The ending cutscene** uses the same reading time for its lines, nudged a little so none of them touch.
- **Code:**
  - client/src/content/cutscenes.ts: the opening timeline;
  - client/src/content/script.ts: the new lines;
  - `lineSeconds` in shared/src/reading.ts and `TUNING.read`: the reading speed;
  - client/test/cutscene.test.ts: new tests that every line can be read and nothing overlaps. `npm test` now runs the client tests too.

## Mouse look like regular games (2026-12-02)

- **The mouse grabs itself.** Your first click anywhere in the game (not only on the 3D view) or your first W/A/S/D or arrow key captures the mouse. Then moving it turns the camera and tilts it up and down, and W always walks the way the camera looks.
- **Esc frees the mouse** for menus. A click grabs it again. After Esc, walking alone won't grab it back, so you can click buttons in peace.
- **A small note, "Click to look around with the mouse",** shows whenever the mouse is free during play.
- **If a browser won't let the game grab the mouse** (some embedded windows refuse), moving the mouse turns the camera anyway, with no clicking or dragging needed.
- **Settings has a "Mouse speed" slider.**
- **Code:** client/src/render/ThirdPersonCamera.ts (grabbing the mouse and turning), `mouseSpeed` in client/src/settings.ts, and the note in client/src/ui/Hud.ts.

## The missing sounds, and a bell that points to the cat (2026-12-02)

- **Fixed: the Roomba's bump was silent.** The game asked for a sound called "bump" that didn't exist. Now it thuds, so you can hear what makes Sir Crumbs stomp over.
- **Every room has its own background sound:**
  - crickets outside in the mudroom and the bedroom;
  - a ticking clock in the hallway, the study and the living room;
  - a humming fridge in the bakery shop;
  - the dryer rumbling and thumping in the laundry room;
  - wind and crickets on the rooftop during the opening and the ending.
- **The Roomba's motor whirs** as it drives around. It gets louder as it comes closer, and it's quieter while someone rides it.
- **Lamps hum** faintly when you stand under one. They go quiet during lights out.
- **Lights out goes "thunk"** after the wire's zap.
- **The opening cutscene:** the receipt makes a papery unrolling sound, and a tiny "plip" far below when it lands.
- **The bell pointer:** when Sir Crumbs is within 6 tiles but you can't see him (he's off-screen or behind furniture), a little ringing bell sits at the edge of the screen. Its arrow points toward him. If he's behind you, it sits at the bottom edge.
- **Code:**
  - client/src/audio/Sfx.ts: the new sounds, and `updateLoop` for sounds that keep going;
  - client/src/ui/BellPointer.ts: the bell pointer;
  - `catNearButBlocked` in shared/src/rules/detection.ts decides when the cat is close but hidden (with tests);
  - `TUNING.bellPointer.range` sets the 6 tiles;
  - each level file says which background sound it uses (`ambience`).

## Saved stars and unlocked levels (2026-12-02)

- **Your stars are saved in your browser** and survive a page refresh. Only your best run counts: a worse replay never lowers it.
- **Winning a level unlocks the next one.** At first only Level 1 is open.
- **The level pickers show your progress:** the host's "Start at" list in the lobby and the "Level select..." list on the results card show the stars on finished levels. Locked levels are greyed out and can't be picked.
- **Settings has an "Unlock all levels" button,** for play-testing or the presentation on a fresh laptop. Your stars stay.
- **Code:**
  - shared/src/progress.ts: the rules (best stars, what unlocks, cleaning up old saves), with tests in shared/test/progress.test.ts;
  - client/src/progress.ts: saves and loads them, and fills the level lists.

## Sleeping-cat start screen, step 5: sound and polish (2026-12-02)

- **Sound, all made in code:**
  - a soft music-box lullaby (an original little waltz) and Sir Crumbs purring in his sleep, breathing in time with his tummy;
  - a boop when you hover a smuggler: Pip is the lowest note, Mochi the highest;
  - a big happy purr when you pat the cat;
  - for the "Shhh!": a tiny bell, the music dips to 20%, the Queen whispers "shh", Sir Crumbs mumbles, and the music comes back over a second;
  - when you start: three tiptoe taps and a flap of wings.
- **"click anywhere to wake up the sound (not the cat)"**: browsers keep sound off until you click, so a small paper note in the corner says so. It fades away after your first click or key press.
- **The game music** stops on the start screen so the lullaby can play. It starts again when you reach the lobby.
- **Softer edges:** the top and bottom quarter of the picture are gently blurred, like a photo of a tiny model. Low graphics turns this off, along with the glow, vignette and grain.
- **Reduced motion** (a setting on your computer, not in the game): no camera sway or mouse lean, smugglers don't pop up on hover, and the "Shhh!" is only his eye opening, with the speech bubble.
- **Keyboard:** Tab moves between host, join and settings (the smuggler reacts as if you hovered), and Enter clicks.
- **Speed:** 144 fps at 1280x720 in the test browser (that's the screen's limit), with or without Low graphics.
- **Code:**
  - client/src/startScreen/sounds.ts: every start screen sound and the lullaby;
  - client/src/startScreen/motion.ts: the reduced-motion check;
  - the sound numbers are in `SOUND` in startScreenConfig.ts.

## Start screen fixes: no more stretchy cat, and bigger ears (2026-12-02)

- **Fixed: Sir Crumbs stretching sideways** for about half a second after the "Shhh!" moment. The little exhale squash multiplied his width again every frame while the code that normally resets it was still paused. Now it's always set from his resting size.
- **Bigger ears:** about 1.35x wider and 1.45x taller, set further apart and leaning out, so they poke out on either side of the Queen. The ear sizes are in `LAYOUT.cat.ears`.

## Sleeping-cat start screen, step 4: the "Shhh!" moment and starting the game (2026-12-02)

- **The sleeping cat is now the real start screen.** It's the first thing you see; the old start and join screens are gone.
- **Flick the mouse too fast** (over 2,500 pixels a second for a tenth of a second) and:
  - Sir Crumbs' eye pops open with a little glint;
  - everyone freezes mid-pose, even the "z"s in the air, and Kiwi goes grey;
  - the Queen leans in: "Shhh!";
  - the eye slowly closes, everyone relaxes with a little exhale, and Kiwi turns green again.
  - Normal mouse movement never sets it off. It waits 6 seconds before it can happen again, and the signs can't be clicked while his eye is open.
- **Click host or join:**
  - all three smugglers stand up and tiptoe off the cat in a line, with high knees and a waddle;
  - the Queen flaps up and away, and Sir Crumbs does one smug ear twitch;
  - the screen fades to plum, and a small paper card asks for your smuggler name. To join, it also asks for the secret code.
  - "back to the cat" brings the sleeping cat back.
- **Click settings:** Kiwi hops off the tail onto the floor and the settings card slides up from the bottom. Closing it makes her hop back.
- **Code:**
  - client/src/startScreen/moments.ts: the three scripted moments;
  - client/src/ui/screens/StartScreen.ts: connects the scene to the game;
  - client/src/ui/screens/NameCard.ts: the paper card;
  - the numbers are in `SHH`, `EXIT` and `KIWI_HOP` in startScreenConfig.ts.

## Start screen: an LED sign on the wall and a properly royal Queen (2026-12-02)

- **The banner is gone.** The name now hangs on the back wall as a glowing LED sign: "Midnight" in lilac next to a little crescent moon, and "Sneaky Snacks" in strawberry pink.
  - It sits on a clear acrylic plate, hung from a nail by two strings, with its power cord dangling down.
  - It hums with a slow, soft glow, and every so often it flickers twice.
- **Queen Corvina dressed up:**
  - a tall gold crown with a velvet cap, pearl-tipped points and gems, worn at a sassy tilt;
  - a fluffy ermine collar;
  - a long velvet cape with an ermine hem that frames her from the front (the old cape was accidentally hanging in front of her);
  - a jewelled sceptre in her wing;
  - chin up, of course.
- **Less tilt-shift blur** on the start screen, so the sign stays sharp.

## Sleeping-cat start screen, step 3: hover and click (2026-12-02)

- **Hover a smuggler** and they stand up:
  - a quick pop to 1.15x size, then they wave their sign side to side;
  - their sign's label brightens and a soft warm ring glows under their feet;
  - after a moment, a tiny paper hint fades in: "start a room", "enter a code" or "sound and controls".
- **Each one has a touch of their own:** Pip puffs out his chest and grins wider, Mochi bounces on the spot, and Kiwi blushes extra pink.
- **The hit areas are generous,** with invisible boxes bigger than each smuggler and their sign. The cursor turns into a pointer only over the smugglers and the cat.
- **Click Sir Crumbs** and he does a little purr-wiggle. Everyone on him wobbles, and 2 or 3 hearts float up. Once a second at most, so spam-clicking doesn't pile up.
- **The camera** leans a tiny bit toward the mouse.
- **Code:** client/src/startScreen/interactions.ts. The hearts and hints are in sprites.ts, and all the numbers are in `HOVER` and `CLICK` in startScreenConfig.ts. Clicking a smuggler doesn't start anything yet; that's step 4.

## Sleeping-cat start screen, step 2: idle life (2026-12-02)

- **Sir Crumbs is alive (and asleep).**
  - He breathes slowly, every 3.5 s, and everyone sitting on him rides up and down with it.
  - Every few seconds an ear twitches or the tail tip flicks, and Kiwi wobbles on the tail like a jelly.
  - Soft "z"s puff out of his nose, float up and fade.
- **The banner ripples** in a gentle wave. The Queen sometimes fixes her crown and sometimes ruffles her feathers.
- **The smugglers** bob a little and blink at random.
  - Pip flips his bottle cap now and then.
  - Mochi's cheeks puff in and out.
  - Kiwi's turret eyes swivel to look around.
- **The camera** sways a tiny bit, so the room never looks frozen.
- **All timings** are in `IDLE` in startScreenConfig.ts. The motion code is in client/src/startScreen/idle.ts and the "z" sprites are in sprites.ts.

## Sleeping-cat start screen, step 1: the scene and the models (2026-12-02)

- **A still diorama, built from the Start Screen Brief.** Sir Crumbs sleeps curled on a pink cushion. Queen Corvina sits on his head with the SnikiSnak banner on a pole in her beak. Pip ("host"), Mochi ("join") and Kiwi ("settings") hold their signs. A floor lamp, a moon window and a plant sit in the background.
- **New cute low-poly models,** all built in code:
  - in client/src/game/models/, with every face from cuteFace.ts: glossy eyes with two highlights, blush and a tiny mouth;
  - toon shading in 3 steps, with a soft brown outline.
- **All numbers** are in client/src/startScreen/startScreenConfig.ts and **all words** are in script.ts.
- **See it** at `?startscene=1`. The normal start screen is unchanged until step 4 wires up the buttons.

## The ending cutscene: "The Croissant Ceremony" and the credits (2026-12-02)

- **After Level 7** the host gets a **Watch the ending** button. Everyone watches together, and holding Space skips it, like the opening.
- **At dawn on the rooftop** (blush sky, peach sun):
  - the three drag THE GOLDEN CROISSANT up the drainpipe;
  - the Queen calls it warm, Pip admits it got sat on, and she takes one tiny bite while crumbs fly;
  - "Now. Item eight." The list comes back with everything crossed off and Mochi's crayon line circled. Mochi looks very innocent;
  - royal decree: snacks for EVERYONE. Everyone hops and Kiwi flashes every colour at once;
  - Sir Crumbs sulks in the window: "...next time."
- **The credits** scroll up on a long receipt, with a mid-credits bit: Pip hands over a bottle cap ("Ninety-nine. We're even.") and the Queen says "...Ninety-nine and a HALF." Then "The End".
- **Afterwards** everyone is back in the lobby with their roles kept, ready to replay any level.
- **The opening's shopping list** now has 7 items (THE GOLDEN CROISSANT is item 7), so Mochi's crayon line is item 8.
- **Preview it on your own** with `?ending=1` (`?cutscene=1` still shows the opening).
- **Test:** Next after the last level plays the ending, and skipping it returns to the lobby (71 server tests, 138 shared).

## Menus and screens: the cozy midnight-bakery look (2026-12-02)

- **No more yellow menus.** Cards are cream with a stitched border and a scalloped pink hem, outlines are soft cocoa, and buttons are pastel pills (strawberry-milk pink, mint, lilac).
- **The logo** is bouncy letters in blush, mint, lilac and sky that hop in a little wave.
- **A night sky** with a crescent moon and twinkling stars behind Click to begin and the start screen.
- **The lobby:** each smuggler card in its own pastel (Kiwi mint, Mochi blush, Pip lilac), a lilac heist-code note, and cards that wiggle when you hover them.
- Screens pop in. HUD chrome (toasts, plan highlights, your world tag, result stars) is pastel too. Game colours that mean something (rugs, food, the golden croissant) are unchanged.
- Files: client/src/ui/cozy.css (the look) and client/src/ui/NightSky.ts (sky and logo).

## Game feel and juice (2026-12-02)

- **Dust puffs** under your feet when you walk (not when you sneak), and bigger ones when you drop loot, land off a ledge or climb out of a vent.
- **Gold sparkles and a springy boing** when you pick something up. Green sparkles when a friend is freed from a jar. Doors sparkle when they pop open.
- **The cat spotting you** sets off a red burst round it and a camera jolt. A pounce jolts harder, and getting jarred shakes your screen.
- **Winning a level** rains pastel confetti and everyone hops.
- All in render/Effects.ts (particles), ThirdPersonCamera.ts (shake), Characters.ts (boing) and GameScene.ts (`juice()`, which watches for these moments).

## Level 7 is the finale: the Golden Croissant, the Roomba, a coquette bedroom (2026-12-02)

- **Seven levels now.** Level 8 (the kitchen) is cut. Level 7 is the last level, and its prize is THE GOLDEN CROISSANT, under the bed.
- **Only Pip can lift it.** It makes him slow and loud, and once it's lifted Sir Crumbs hunts its smell for the rest of the level ("...do i smell BUTTER"). Kiwi's cover matters most here.
- **He swipes into hide spots** he saw you duck into, and catches you if you're near the edge.
- **The Roomba** wanders and bumps loudly, and Sir Crumbs stomps over to glare at every bump. It shoves anyone in its way. Press E to ride it (silent, but you can't steer) and E again to hop off.
- **The look:** pastel coquette:
  - blush striped wallpaper;
  - a canopy bed with a tufted headboard, bows and a ruffled skirt;
  - a lace table, a vanity with an oval mirror, and a toy chest with a plush bunny;
  - bunting, heart prints and a plushie shelf;
  - a pastel Roomba with a bow.
- **The end:** finishing Level 7 shows the Crow's finale line and "The end!".
- **Tests:** only Pip lifts the croissant and the hunt starts, the swipe, the Roomba bumping and being ridden (138 shared, 70 server).

## Level 6: the laundry room, lights out and the boost (2026-12-01)

- **Lights out.** Mochi holds E on a wire for 2 s: the lamps go out for 25 s. Sir Crumbs can barely see (2.5 tiles) but hears better. His eyes glow yellow so you can still find him, the screen edges darken, and a chalk timer counts down. Each wire works once. There are two: behind the washer, and the lamp cord.
- **The boost.** Pip stands at the tall machine, a friend stands right next to him, and both hold F for 2 s. Up goes the friend onto the machine, hidden, where the cat ignores them.
- **The sock.** Up there, Kiwi presses E to take the sparkly sock quietly. Boost Mochi instead and she pushes it off: CRASH, it lands by Pip and the cat comes running. Then E hops back down.
- **The look:**
  - The room: white tiled panelling, pale aqua walls and a grey-blue checker floor.
  - Two dryers with clothes tumbling behind the glass, two washers full of suds, and the tall stacked machine in between whose top is the ledge.
  - A utility sink, a detergent shelf, laundry-basket tables to hide under and a wicker hamper.
  - A clothesline of shirts and socks, a "LOST SOCKS" board, a laundry rota ("Sun: a sock vanishes"), an ironing board, and a high curtained window for the moonlight.
  - The green bath mat hides Kiwi with no food at all.
- **On screen:**
  - Tags for the wires and the boost spot.
  - Prompts: "Hold E — Chew the wire", "Hold F — Boost Kiwi up (both hold F)", "Take the sock (quietly)", "Hop down".
  - Callouts: "Lights out!", "Pip boosted Kiwi up!", "CRASH!".
  - Level 6's plan and ability cards.
- **Fix:** pressing E the moment you arrive now works. The server uses the newest position you sent, not the one from a moment before, so doors, vents, food and wires all feel snappier.
- **Tests:** chewing and lights out, the boost, Kiwi taking the sock, Mochi pushing it off, only Pip boosting, and a run of the whole level (143 shared, 67 server).

## Level 2: the thimble starts in the sewing basket (2026-12-01)

- **A first hand-off.** The thimble is now inside the sewing basket. Only Mochi fits: from beside it she presses E, climbs in and nudges it out onto the floor with a little clink the cat can hear ("Thimble incoming!"). Then Kiwi or Pip carries it home, since Mochi's arms are too short. Kiwi and Pip get a line if they try ("A basket full of pins? I'll pass, thanks.").
- So teamwork now builds up level by level: Level 1 needs two of you to free a jarred friend, Level 2 needs Mochi plus a carrier, Level 3 pairs Pip with Kiwi's cover, Level 4 lets Pip or Mochi open the door, and Level 5 needs all three.
- The basket has a "Thimble inside" tag with Mochi's face, the plan starts with Mochi's step, Mochi's ability card says "Nudge the thimble out", there's a callout when it pops out, and a new tutorial card explains it. The Crow now says the thimble is *in* the basket.
- The thimble sits at (15, 1) beside the basket (it used to be on the floor in the far corner).
- Dev: the client now notices edits in `shared/` while `npm run dev` runs. Before, it kept the old rules until a restart.
- **Tests:** only Mochi can nudge it out, the thimble can't be picked up before, the clink, and the level check for the basket (139 shared, 62 server).

## Team play: Level 5 works, and the screen says what to do (2026-12-01)

- **Level 5 is playable** (the Phase 6 parts it needs, done early):
  - Food: strawberry, cheese and blueberries sit on the floor and grow back 25 s after they're taken.
  - Kiwi presses E on food to eat it and turns that colour for 20 s. Her body changes colour, flashes for the last 3 s ("Uh oh, I'm fading. Somebody feed me!"), then goes back to leaf green.
  - Standing still on a rug of her colour makes Kiwi invisible. Sneaking across it, she's much harder to notice. Walking breaks it.
  - Mochi presses E on food to stuff it in her cheeks (up to 3), which puff up as they fill. Next to Kiwi she presses E to hand over the oldest one, and Kiwi eats it at once.
  - Pip leaves food alone ("Not my department. I do loot, not lunch.").
  - The blue button is a big blue sewing button. A coloured Kiwi turns what she carries her colour too.
- **The plan, on screen.** Every level has a plan on the right: the goal, then the steps with the faces of who does each one.
  - Steps tick off as the team does them, yours say "you", and the next one is highlighted.
  - Hold Tab for the full plan with tips and all the keys.
  - The briefing shows the same plan, with your job and your keys for that level.
- **Tags in the world.** Labels over everything you can use (vents, latches, locked doors, the bell, the item, food, the exit), with the faces of who can use it. Yours are yellow with the key to press.
- **Edge markers** for teammates and the exit when they're off screen, and pings now show the pinger's face and point the way, so Mochi can really be the lookout.
- **Callouts** on the left say what the team just did: the door opening (and who opened it), who has the item, the bell, Kiwi's colour, Mochi's pouch, jars and rescues.
- **Your status** above the prompt: Hidden, Blended into the rug, Covered by Kiwi, He's noticed you, He's after you.
- **Ability cards per level:** each role sees the two things it does in this level ("Cover Pip", "Ring the bell", "Pick the pet door"), plus Kiwi's colour timer or Mochi's pouch.
- **Fixes:**
  - Vents now need you on the grate (0.6 tiles). In Level 5's closet, grabbing the blueberries used to send Mochi back down the vent.
  - On smaller screens the plan is narrower, and the prompt no longer hides under the ability cards.
- New tutorial cards: the plan and Tab (Level 1), and the tags (Level 2).
- **Tests:** food, the pouch, the hand-off, Kiwi's colours and blending, the closet vent, and a run of Level 5's whole plan (136 shared, 61 server).

## Level 5 look: the family's living room (2026-12-01)

- **The room:** apricot wallpaper with little white flowers, cream panelling, and a basket-weave parquet floor (three slats a tile, turning tile to tile, so tiles are easy to count).
- **Rugs, drawn whole:** each rug is now one rug with a darker border, a band of diamonds, a medallion and a cream fringe, instead of a striped tile on every tile. Most of each rug is its plain colour, so it's easy to tell which one you're on. This changes Levels 7 and 8's rugs too.
- **Furniture** in the low-poly style:
  - The long teal couch, with cushions, a knitted throw, the remote and a book left face down.
  - Sir Crumbs's plum velvet cushion at his perch, with gold tassels.
  - The old TV (rabbit ears, switched off) on its cabinet, facing him, with the kids' toy chest, a teddy, a basket of toys and the board games in front.
  - A side table with a red rotary phone, books, tea and a trailing plant; a magazine rack by the wall.
  - Two coffee tables: a half-done jigsaw and the popcorn on one, snakes and ladders on the other.
- **Walls and ceiling:**
  - A windmill painting over the couch, floating shelves (radio, plants, a tiny Sir Crumbs), a cuckoo clock and photos.
  - The closet door with a "NO CATS! (means you)" note, and shelves and a broom inside the closet.
  - A sunburst mirror, the kids' crayon drawings ("MR CRUMBS") and a height chart by the spawn.
  - Painted plates by the porch, bookshelves and a "THE CAT WHO ATE THE MOON" poster on the south wall (close view).
  - A skylight over the blue rug, where the moonlight comes in (close view).
- **The blue button** is now a big blue sewing button instead of a gold cube.
- **Fixes:**
  - Level 5's porch door was drawn side-on, so it looked open. A door over several tiles now always spans them.
  - An item or a tap-pad lying on a rug (Level 5's button, Level 8's tap-pad A) now counts as that rug, as PLAN.md says, so the rug is drawn whole under it.
- **Tests:** the rug rule for things lying on a rug (127 shared, 55 server).

## Level 4 look: the bakers' study (2026-12-01)

- **The room:** walnut panelling under green striped wallpaper, dark walnut floorboards and dark beams. It's the study at night, so it's darker and cozier than the shop.
- **Furniture** in the low-poly style:
  - The writing desk, with a typewriter, a green banker's lamp and a recipe book.
  - A leather desk chair and its footstool to hide under, and a big plum wingback armchair with a knitted throw.
  - In the hall: a hat stand ringed by round hat boxes, a rack of long coats to hide among, archive boxes of old recipes ("do not throw away!") and the bench.
- **Walls:**
  - Bookshelves full of colourful books, a portrait of Sir Crumbs (monocle and all) and a "Best Loaf, Village Show 1987" certificate.
  - Grandma's rolling pins, a clock, and a croissant blueprint ("81 layers. Yes, I counted.").
  - In the hall: a cork board of recipe cards, family photos, a cross-stitch sampler ("Home is where the bread is"), an oval mirror and a brass "STUDY, please knock" plaque by the locked door.
  - A brick fireplace with a glowing fire, and candles, a photo and a little trophy on the mantel (close view only, on the south wall).
- Room themes can now pick their own floorboard colours.
- The map and rules didn't change.

## Mochi's counter bell (2026-12-01)

- **New in Level 3: the counter bell.** A brass service bell on the end of the display counter, with a pink ribbon down to the floor so small paws can reach.
  - Only Mochi can ring it (E). Sir Crumbs always comes over to look, wherever he is, unless he's already chasing someone. Ring it, then run.
  - It needs 12 seconds before it rings again. The prompt says "The bell needs a moment..." meanwhile.
  - Kiwi and Pip get a line instead: "Ring a bell? On purpose? Absolutely not." / "I don't ring bells. I'm a professional."
  - Mochi says "Ding ding! Shop's open, big guy!" or "Yoo-hoo! Free samples over here!" when she rings it.
  - A ding-ding sound, the bell wobbles, and a new tutorial card replaces the old "distract" card in Level 3.
- Level files can now list bells (`bells` in a LevelDef). The level checks make sure every bell can be reached and has a spot beside it for the cat.
- **Tests:** who can ring it, its reach, the level check, the cat coming over, the cooldown, and Pip getting a line (126 shared, 55 server).

## Level 3 is the bakery shop (2026-12-01)

- **Polish pass:**
  - Mint-and-cream striped wallpaper above the panelling (the stripes keep their width on every wall).
  - A cream bread rack with a mint back, so the golden bread stands out.
  - Bigger cakes with price cards, and the display case lights left on.
  - Little fairy lights in the bunting.
  - "Crumb & Co." hanging over the counter (close view).
  - Hanging plants on the west wall, and a cake display in the shop window.
- Speech bubbles from someone off screen now park clear of the HUD's team and ability cards.

- **Level 3 is now "The Bakery Shop"**: the bakery's shop front, closed for the night. Same map and rules; new name, look and furniture.
  - Pastel room: blush-pink panelling, mint walls, white trim, a cream-and-latte checker floor (two squares per tile, so tiles are easy to count), and bunting along the walls.
  - The big glass display counter: layer cakes, cupcakes, doughnuts, croissants and macarons in the case, with the till, a bell, a tip jar and the cake of the day under a glass dome on top.
  - A bread rack full of loaves, croissants and baguettes, and flour sacks for tomorrow.
  - Hiding spots: a round café table with a gingham cloth and tea for two, a dessert trolley with a tiered cake stand, and the table by the shop window.
  - A tower of cake boxes with ribbons, and a chalk sign by the door ("HONEY BUNS! today only (sorry cat)").
  - On the walls: a menu chalkboard ("cat treats ... NO"), a clock, shelves of sweet jars, a "sorry, we're closed" sign with a little bell over the door, and the shop window with "Bakery" painted back to front (you're inside), seen in the close view.
- **Room themes:** each level can set its own floor and wall colours (`THEMES` in `game/LevelBuilder.ts`).
- **Furniture is baked** into a few meshes per piece (parts sharing a colour are merged), so a counter full of cakes stays cheap to draw.
- **Odd-shaped furniture** is split into rectangles: the biggest gets the named builder and the rest get "<name>_extra" (Level 3's flour sacks).
- **Fix:** friends' reaction lines during the jar scenes no longer pile up in the middle of the screen; they float at the sides of the stage.

## Level 2 look: the family's front hallway (2026-12-01)

- **Furniture** in the low-poly style, matching Level 1:
  - The staircase (left block): steps with a red runner, a banister and the cupboard under the stairs.
  - The long sideboard (right block): drawers with brass knobs, with a key dish, flowers, family photos, books, a fruit bowl and a bread basket on top.
  - An open umbrella propped on the floor to hide under, next to the umbrella stand.
  - The wicker sewing basket with yarn and knitting needles.
  - A tall hall chair with a gingham cushion, and a padded bench with a scarf left on it.
  - The sage shoe cabinet with boots on top, and a big terracotta pot with a fiddle-leaf fig.
- **Walls:**
  - A coat rack with two coats, a scarf and a hat.
  - An oval mirror, family photos and a clock stuck at ten to midnight.
  - The moonlit window on the west wall, and key hooks by the front door.
- The map and rules didn't change. The left "sideboard" is drawn as the staircase; PLAN.md says so now.

## Opening cutscene, acted out (2026-12-01)

- **"The Royal Errand" is now acted out in 3D on the rooftop** instead of camera cuts over a subtitle bar. About 72 s, still skipped by everyone holding Space.
  - The smugglers lounge about, then scramble into line. Two of them bow and Pip doesn't.
  - The Queen flaps, her crown slips and she shoves it back, and later she points the way with a wing.
  - A quick close-up and name card (with their photo) for each smuggler.
  - The Big House windows go dark. The shopping list unrolls as a real paper receipt across the roof and down the wall, and the readable list pops up with tonight's item and the Golden Croissant highlighted. Mochi crayons item 9 onto it.
  - Headlights catch Sir Crumbs sitting in a window. Kiwi really turns grey.
  - A glowing Golden Croissant rises behind the Queen.
  - The three slide down the drainpipe into a new yard (Pip smoothly, Mochi tumbling, Kiwi clinging) and go in through the Big House's cat flap. Then the title card.
- **Speech bubbles over whoever is talking**, typed out with their blip voice. Someone speaking off screen gets their bubble at the edge of the screen. (In-game barks get this too.)
- **New lines:** the Queen's rules ("Rule one. Tiptoe. The floorboards are tattletales." and two more) and the Pip and Queen joke ("Then I hire new smugglers."). Cut for time: "Which item is that? / Item eight." and Pip's "Item one".
- The Queen has wings now. `?cutscene=1` plays the cutscene on its own, to preview it without three players.
- PLAN.md's script is updated to match.

## Jar scenes and the mason jar (2026-12-01)

- **Getting jarred plays a little cutscene** for the player who was caught (`game/JarStage.ts`):
  - Sir Crumbs's giant paw (pink toe beans and all) lowers you into a big mason jar and lets go.
  - It comes back with the lid, screws it on with a clink, and gives it two smug taps.
  - Letterbox bars show while the HUD steps aside. About 4 seconds.
- **Rescues happen on the same stage.** While friends hold F at your jar, you and they see the stage:
  - The helpers stand on crates either side of the jar, shoving at the lid. It twists and rises as the rescue fills.
  - With only one helper, the lid just rocks.
  - When it's done, the lid pops off spinning and the freed smuggler hops out while the helpers cheer.
  - Speech bubbles follow the characters onto the stage.
- **Mason jars** (`game/MasonJar.ts`) everywhere: aqua glass with a straight body, a rounded shoulder and a threaded neck, and a brass screw band over a flat lid. The room's jar is one too, lid on.
- The server still decides everything (caught, rescue progress, the pop). The stage is only a picture of it, so nothing about the rules changed.
- **Dev mode:** J puts the character you control in a jar, to try the scenes alone. The server only accepts it in solo dev rooms. Tested: 53 server tests.

## Indie 3D UI (2026-12-01)

- **New look for every screen and the HUD** (`client/src/ui/toy.css`, loaded after the older stylesheets, which still handle layout):
  - Chunky rounded panels with a thick ink outline and a solid ink "extrusion" underneath, like plastic toys.
  - Buttons are keycaps: they lift on hover and press down when clicked. Green for the main action, yellow for others, red for GO.
  - Extruded titles: the logo, level names, results and the kitchen timer.
  - Pill-shaped meters, chips and toasts. Toasts and tutorial cards pop in with a bounce.
  - The cat meter turns yellow and bobs when Sir Crumbs is suspicious, and turns red and shakes when he's angry.
  - The interaction prompt draws its key as a keycap ("Hold [E] Pick the lock").
  - Sliders, dropdowns and scrollbars match the palette.
- Tape strips stay only on the tutorial cards. The ink stamps and the shopping-list receipt keep their hand-made look.
- Palette colours only, no gradients, no blur, no glass. Animations stop when the system asks for reduced motion.
- **Character photos** instead of letter icons (`render/Portraits.ts`):
  - Each character is photographed from their real 3D model when the game starts: Kiwi, Mochi, Pip, Queen Corvina and Sir Crumbs.
  - Close-ups go in the round HUD icons and next to every intro line, and the Queen appears in the tin-can frame.
  - Whole-body "instant photos" are taped to the lobby cards and the cutscene name cards.
  - Each character has a backdrop colour that makes them stand out.
- **The rooftop behind the start screen** (`game/RooftopSet.ts`) gets the same low-poly look as the rooms:
  - A weathered plank deck and a brick parapet.
  - A brick chimney with clay pots and a crooked TV aerial, plus potted bushes and a crate.
  - String lights hanging on a real wire.
  - The Big House has clapboard walls, a shingled gable roof, framed glowing windows and two pine trees.

## Third-person camera and low-poly look (2026-12-01)

- **Third-person camera** while playing:
  - It sits behind the character you control and follows them.
  - Click the game to capture the mouse, then move the mouse to look around. Esc lets go. Holding the right mouse button and dragging also turns it. The wheel zooms in and out.
  - WASD now moves relative to the camera: W walks away from it.
  - The camera starts looking toward the way out.
- **Walls never hide you.** With room to spare, the camera moves in to stay inside the room. Backed into a wall, it stays behind the wall and that wall is cut away (like a doll's house). In a corner, both walls are cut. Shelves and windows on a cut wall hide with it.
- **The overview stays** for the intro and briefing. The ceiling and full south wall show only in the close view; the overview keeps the low cut-away wall.
- **Low-poly "cute realism" art** in place of the painted textures:
  - Flat-shaded, matte, solid colours.
  - A floor of separate honey-coloured planks.
  - Sage beadboard walls with a walnut rail and baseboard, cream plaster above.
  - A beamed ceiling.
  - Faceted characters, cat, furniture and props.
  - Flour sacks get a red band.
- Characters are drawn at 1.1× instead of 1.35×, so Pip fits under a hide-spot table.
- Soft fog in the close view; no tilt-shift blur there.
- Pings (1–4) go to the middle of the screen while the mouse is captured.
- **Tests:** camera-relative movement (`cameraRelative` in `shared/src/rules/movement.ts`), 121 shared tests in all.

## Phase 5 — Story, sound and feel for the LAN Party (2026-11-24)

- **Screens:**
  - "Click to begin" note, which unlocks audio.
  - Start screen over a live 3D rooftop: Queen Corvina on her tin-can throne, the three smugglers, string lights, the Big House with a cat silhouette crossing a lit window, and a slowly circling camera.
  - Settings tab, and the Esc menu in rooms (Settings, Controls, Leave room).
- **Opening cutscene "The Royal Errand"** (86 s, once before Level 1):
  - Camera shots on the rooftop, a speech bubble for every line, the name cards, and the list unrolling (with Mochi's crayon line).
  - Then the cat silhouette and the title card.
  - Skipped when everyone holds Space for 1 s, with "(n/3)" shown.
- **Level intros:** a tin-can portrait, each line spoken, then the level's tutorial cards.
- **Tutorial cards:** top-left, one at a time, dismissed after 6 s or with Enter, and remembered once seen. The first squeak, stir, sighting and jar also bring up cards.
- **Barks and thought bubbles:**
  - Every in-game bark from Section 3: spotted, jarred, teammate jarred, rescued, grab, hiding, squeak, cat gives up, left behind and idle. Queued barks wait for the cooldowns.
  - Sir Crumbs's thought bubbles on state changes (at most one every 3 s), with a chirp, meow or hiss.
- **Blip voices** from the Section 12 table: text appears letter by letter in time, and long lines are said a little faster to fit their slot.
- **Sound effects:** about 35, all made in code (footsteps, squeak, bell, purr, chirp, meow, hiss, whoosh, pat pat, jars, items, locks, doors, vents, pings, UI). Positional sounds get quieter with distance.
- **Music:** layered calm, tension and chase music made in code, crossfading on the cat's mood, plus the kazoo fanfare, the level-complete jingle and the "Caught!" sting.
- **Results:** the level-complete receipt prints line by line (level, time, item, who made it home), the stars stamp on, and the Crow's line types out. "Caught!" is an ink stamp over a sketch of two jars.
- **Pings** on keys 1–4 at the mouse: Go here, Cat!, Wait, Help, each with a stamp and a sound.
- **Art pass:**
  - Self-hosted fonts and the "boil" wobble on titles.
  - Post-processing: tilt-shift, bloom, colour grade, vignette and grain.
  - Lamp-pool decals with bulbs, fading moon shafts, and 200 dust motes.
  - Low graphics (no post-processing or shadows, pixel ratio 1) in Settings, or `?low=1`.
- `CREDITS.md`.
- **Tests:** every bark, bubble and intro line id has words, and every card exists. Server tests cover barks, cards, bubbles, the cutscene skip and pings (52).

## Phase 4 — Voice chat and LAN (2026-11-24)

- `client/src/net/Voice.ts`: a WebRTC mesh between the 3 browsers.
  - The room relays offers, answers and ICE candidates (`rtc`), and the lower session id makes the offer.
  - It uses Google's public STUN server.
  - A player with no mic still connects and hears everyone.
- **Talking:** push-to-talk on V (the default) or open mic, and M mutes. The first V press asks for the mic if Test mic wasn't used.
- **Routing:** each remote voice goes through its own gain node and filter into the voice bus. The Chrome muted-`<audio>` quirk is handled.
- **Speaking indicator:** an AnalyserNode per stream counts above 0.02 RMS for 100 ms as speaking. It shows as sound waves over the character, a "talking" tag on the portrait, and a bouncing lobby card.
- **Filters:** the jar muffle (700 Hz low-pass on a jarred player's voice) and an optional walkie-talkie band-pass with light distortion.
- **Lobby:** Test mic with a level meter, plus push-to-talk and walkie-talkie checkboxes (saved in the browser). A muted, denied or missing mic shows "(mic off)" to everyone (`mic` message, `micOff` in the state).
- **HUD:** a push-to-talk indicator in the bottom-right corner.
- `client/src/audio/AudioBus.ts`: one AudioContext with music, sfx, blips, voice and ui buses, unlocked by the first click or key press.
- **Test options:** `?fakemic=1` sends a beeping test tone instead of the mic, and `?nomic=1` never asks for the mic.
- `TESTING.md`: step-by-step voice test on 3 laptops on the same Wi-Fi.
- **Tests:** the server relays `rtc` only to `to` and shows the mic state (45 server tests).

## Phase 3 — Lobby, level flow, first abilities (2026-11-24)

- **Screens:**
  - Start screen: name luggage tag, Host a heist, Join with code.
  - Join screen: 4 letter boxes, with error cards.
  - Lobby corkboard: code sticky note with Copy, three character cards to claim, Ready checkbox, the host's level picker and a GO stamp.
- **Server lobby:** role claiming (a taken role is refused; click again to give it back) and ready. GO needs 3 players, 3 roles and everyone ready. The room locks when it leaves the lobby.
- **Level flow:**
  - Intro: title card, then the Crow's tin-can lines.
  - Briefing: up to 20 s, with the camera looking straight down, paw prints along the cat's route and an arrow over the exit.
  - Then playing, then results. Everyone pressing Ready skips ahead. The host's results card has Retry, Next level and Level select.
- **Pip:**
  - Lifts heavy loot: slower, footsteps of radius 4, ×1.3 detection.
  - Picks locks: hold E for 4 s, a click every 0.8 s; progress holds for 2 s, then drains at 10%/s.
- **Kiwi:** cover (hold Q). The nearest teammate within 1.2 tiles is muffled to ×0.4 and hidden when both stand still. Kiwi moves at sneak speed.
- **Mochi:** vents (1.2 s to the paired vent, invisible and silent) and latches (1 s, silent).
- **Doors:** a swinging panel. An open door lets players and the cat through and doesn't block vision.
- **Interaction rule:** one shared function decides "what would E do here?" for both the server and the prompt.
- **Barks:** wrong-role and ability barks (one per character every 4 s, one anywhere every 1.5 s), shown as speech bubbles.
- **HUD basics:** cat face meter, level label, team portraits with status tags and your detection meter, ability cards, prompts with hold progress.
- **Tests:** 114 shared (interaction targets added) and 43 server (abilities, lobby and flow).

## Phase 2 — The cat (2026-11-24)

- **Sir Crumbs** (`server/src/game/CatBrain.ts`): every state from Section 4.5 except HUNT (sleep, stir, patrol, perch, investigate, chase, pounce, catch, search, give up, return).
  - He moves along A* paths and hears noise (walls halve the radius).
  - Each player has a detection meter with every multiplier from Section 4.4, plus the 5 s grooming grace at the start.
  - Bumping into him starts a chase, and he paws at a hide spot he saw you duck into.
- **Hide spots:** standing still or sneaking under a T tile hides you.
- **Jars and rescue:**
  - A caught player is jarred where they stood (moved out of a hide spot if needed), and a carried item drops with a crash.
  - Two friends holding F for 2.5 s free them. One alone gets "Need one more friend!", and progress drains when nobody holds.
  - A jarred player can wobble the jar.
- **Small items:** Kiwi and Pip pick up and put down with E; Mochi can't.
- **Ending a level:**
  - The exit zone, finishing when everyone is home, or "Hold F — Call it a night" with 2 or more.
  - Stars, the lose rule (2 jars, then "Caught!" after 1.5 s), and the host's Retry and Next level buttons.
- **Client:**
  - The cat model with state animations and his vision cone, cut off by walls. The cone is pale yellow when calm, orange when suspicious and red when chasing.
  - "?" and "!" marks, glass jars with a rescue ring, and the gold thimble on the floor or on the carrier's back.
- **HUD:** level label, interaction prompt with hold progress, toasts, detection meter (shows "Hidden"), and the Caught and Level complete cards.
- **Dev mode:** a character you switch away from keeps holding F, so you can test rescues alone.
- **Tests:**
  - Detection, light and hearing maths (shared).
  - 19 simulation tests covering the cat, jars, rescue, items, winning and losing, including the Phase 2 acceptance cases.

## Phase 1 — Walk around together (2026-11-24)

- Level 1 in 3D: plank floor, plaster walls (low south cut-away), cracked squeaky boards, rugs, exit gaps, placeholder furniture boxes, and hide-spot tables with legs and room underneath.
- Toon shading (3-step gradient) and ink outlines (inverted hull); hemisphere light, moon with shadows, lamp and moon point lights.
- The diorama camera: 28° field of view, 55° down from the south, framing the whole room and drifting 25% toward your character.
- Kiwi, Mochi and Pip as primitive toys with procedural animation: breathing, blinking, walk bounce, roll and squash, and a low lean when sneaking.
- Local movement with the shared collision code, Shift to sneak, and `pos` sent 20 times a second.
- The server checks every move (speed limit, walls, no jumping through walls) and sends `correct` to snap back a bad one.
- Remote players are drawn 100 ms in the past, interpolated between snapshots.
- Server-made footsteps and squeaky-board noise, drawn as wobbly ink rings. Footstep rings under 1 tile aren't drawn, so sneaking leaves none.
- Dev mode (`?dev=1`, plus `&level=N`): one browser controls all three characters, backquote switches between them, and the mouse wheel zooms.
- F1 overlay (dev mode or `?debug=1`) shows grid lines, fps, positions and tiles, and recent noise radii.
- Tests: movement and noise rules (shared), plus server tests for corrections, wall checks, footsteps, squeaks and dev mode.

## Phase 0 — Setup (2026-11-24)

- npm workspaces: `shared/`, `server/` (from `npm create colyseus-app@latest`, Colyseus 0.18), `client/` (Vite 8, Three.js r187).
- `shared/`: `tuning.ts` (Section 4.10), `types.ts`, `roles.ts`, `grid.ts` (map parsing, tile rules, circle collision, DDA raycast, 8-direction A*, flood fill, exit zone), all 8 level files with maps copied from PLAN.md, and the Section 5 map validator.
- Tests (`npm test`, Vitest): the map checks for all 8 maps, gating for Levels 4, 5 and 8, a character-for-character comparison with PLAN.md, tests that broken maps are caught, and grid/collision/raycast/A* tests. 79 tests.
- Server: `heist` room with 4-consonant room codes used as the room id, up to 3 players, a host who hands over when they leave, and a 30 s reconnection window. Server tests via `npm run test:server`.
- Client: Vite on HTTPS with the `/colyseus` WebSocket proxy; a blank Three.js scene that creates or joins a room and logs the state.
- `npm run dev` starts both.

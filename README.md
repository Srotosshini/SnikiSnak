# SnikiSnak: Midnight Sneaky Snack

**Three snack smugglers, one giant house, one very fluffy guard. Talk, hide, and don't get jarred.**

A 3-player online co-op stealth heist in the browser. Three tiny smugglers sneak through a sleeping house to fetch Queen Crow's shopping list while dodging Sir Crumbs, the house cat.

### [▶ Play it](https://snikisnak.onrender.com/)

<sub>It runs on a free server that sleeps when nobody is playing, so the first load can take about 30 seconds.</sub>

![SnikiSnak title screen: a night-time rooftop with the SnikiSnak menu](docs/title-screen.jpg)

## The game

- **3 players, 3 roles.** Kiwi the chameleon blends into matching colours and covers teammates. Mochi the hamster crawls through vents, unlatches doors and chews wires to cut the lights. Pip the raccoon picks locks, carries heavy loot and boosts others onto ledges.
- **Nobody can do it alone.** Each role's weakness is covered by a teammate. Kiwi's colour fades unless Mochi brings food, Mochi can't reach ledges without Pip, and Pip is loud unless Kiwi covers him.
- **A cat you can read.** You always see Sir Crumbs's vision cone and hear his collar bell. Get caught and you're trapped under a jar until two teammates rescue you.
- **8 levels**, from the mudroom to the kitchen. Each one adds one new idea.
- **Voice chat and pings** built in, because the levels are made for calling out timing to each other.

## How to play

| Key | Action |
| --- | --- |
| W A S D | Move |
| Shift (hold) | Sneak: half speed, much quieter |
| E | Interact: pick up, eat, vent, pick lock, lift and more |
| Q (hold) | Cover a teammate (Kiwi) |
| F (hold) | Team action: rescue, boost, call it a night |
| 1–4 | Ping: go here, cat!, wait, help |
| V (hold) | Push-to-talk |
| Tab (hold) | Shopping list and team status |

One player clicks Pip's **host** sign (gently: the cat is asleep) and shares the 4-letter code. The other two click Mochi's **join** sign.

## How it's built

- **Client:** Three.js and TypeScript, built with Vite. The UI is plain HTML and CSS.
- **Server:** a [Colyseus](https://colyseus.io/) room in Node.js that owns the game state: the cat, doors, items, jars, and winning and losing. Clients only send their input and position.
- **Shared logic:** the grid, collision, raycasts, A* pathfinding and the cat's detection maths live in `shared/`, used by both sides and covered by unit tests.
- **Audio:** every sound effect, the blip voices and the music are synthesized in code with the Web Audio API.
- **Voice:** peer-to-peer voice chat between the three players.

## Run it locally

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Then open https://localhost:5173. The browser warns about the self-signed certificate the first time. Click **Advanced**, then **Continue**.

```bash
npm test
```

runs the unit tests for the shared game logic.

## Credits

Game by Maliha Nahiyan Srotosshini: design, writing, art direction and code. Made for CGDD, Fall 2026. See [CREDITS.md](CREDITS.md) for fonts and libraries.

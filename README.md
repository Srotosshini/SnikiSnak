# SnikiSnak: Midnight Sneaky Snack

A 3-player co-op stealth game in the browser. You're three tiny snack smugglers stealing food from a sleeping house for Queen Corvina the crow, and Sir Crumbs the cat is on guard.

**[Play it here](https://snikisnak.onrender.com/)** (free server, it naps when nobody's playing so the first load can take ~30 seconds)

![SnikiSnak title screen](docs/title-screen.jpg)

## Who's who

- **Kiwi** (chameleon): turns invisible when she stands still, and hides friends in her circle
- **Mochi** (hamster): fits in vents, opens latches, chews wires to kill the lights
- **Pip** (raccoon): picks locks, carries heavy stuff, boosts people onto ledges

You need all three. 7 levels, voice chat built in. If the cat gets you, you go in a jar until your friends let you out.

## Controls

| Key | |
| --- | --- |
| WASD + mouse | move, look around |
| Shift | sneak |
| E | use things |
| Q | hide your friends (Kiwi) |
| F | team stuff: rescue, boost |
| 1-4 | pings |
| V | talk |
| T | type to your team (Enter sends, Esc closes) |
| M | mute |
| Tab | the list and what to do |

One person clicks **host** and shares the 4-letter code, the other two click **join**.

## Running it

Needs Node 22+.

```bash
npm install
npm run dev
```

Open https://localhost:5173 and click past the certificate warning. `npm test` runs the tests.

`client` is the game (Three.js), `server` is the Colyseus server, `shared` is the rules both of them use.

Game by Maliha Nahiyan Srotosshini, made for CGDD, Fall 2026. Fonts and libraries are in [CREDITS.md](CREDITS.md).

# For the Waves

Open-water neon pixel wave racer. Ride the bay, chain tricks, feed the meter, or feed the shark.

**Play:** https://loci03.github.io/for-the-waves/

![The rebuilt game on every position of the iPhone Duo](docs/pictures/duo-every-pose.png)

Plays on any phone, tablet or computer, held or folded any way you like. Add it to your home screen and it runs
full-screen and offline.

## Working on it

```
npm install
npm run dev      # play the source at http://localhost:8080, rebuilt on every reload
npm run verify   # types, tests and the build
```

`main` is what players get: GitHub Pages serves `index.html` from its root. That file is **built** from `src/`, so never
edit it by hand. Run `npm run build` and commit `index.html` and `sw.js` along with your change; the checks fail if they
do not match the source.

| Folder | What is in it |
|---|---|
| `src/core` | Maths, seeded random numbers, the colours of the day, the 21 levels |
| `src/sim` | The whole game as rules: no drawing, no sound |
| `src/art`, `src/audio` | Every sprite as pixels in text, every song as notes |
| `src/gfx`, `src/scene` | The drawing engine, and what it draws |
| `src/ui` | Screen layouts, gauges and menus |
| `src/app` | The loop, touch, saving, and the link to the iPhone app |
| `ios` | The iPhone app around the game: [docs/IOS.md](docs/IOS.md) |
| `tests` | What must stay true about all of it |

How the pieces fit together is in [docs/CONTRACT.md](docs/CONTRACT.md). To see any moment on any screen without a phone:

```
node tools/shot.mjs --out /tmp/shots --device all --scene ride
```

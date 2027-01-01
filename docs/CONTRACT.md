# Rebuild contract

How the pieces of the rebuilt For the Waves fit together. Read this before writing any module.
The classic game is `classic.html` in the reference folder named in your brief (9,421 lines, one
script). It is the specification for WHAT the game does. This file says HOW the new one is built.

## The rule that matters most

It must still be the same game: same world, handling, timings, scores, jokes and pixel art. Copy
numbers exactly. Do not "improve" tuning, wording or art unless the brief lists the change. Do not
copy the classic's structure, comments or global state: write clean TypeScript of your own.

Changed on purpose since, because the owner asked for it on 23 December, so do not "fix" these back:

- **Speed.** The ski cruises at `CRUISE` = 185 (55 knots; the classic did 150) and turns a little quicker. Police, raider,
  pink rider, rivals, gators, the shark and the ring regrowth are tuned to that number. Change it and you retune them all.
- **Ramps.** They have two slopes, back to back (asked for on 25 December): you ride up from either end and leave from the ridge
  (`src/sim/ramps.ts`), at the height the picture shows: rules and drawing share `src/core/ramp.ts`. Dead straight up the
  middle is a PERFECT jump from both ends; whoever comes down on the far slope rides down it; the sides are solid; a flick on the
  way up counts. Planes' wings and wrecks still launch you on contact, as in the classic.
- **Rivals keep off the sand.** They used to cut across islands when you crowded them or they fled; now they go along the beach.
- **Handling**, as in the iPhone app of 17 December. A held turn digs its edge in (`carveHold`) and starts again on the other
  side; the keel stops a slide sooner than the engine gets going; in the air the ski holds its line. A small hop skims, a
  long drop squashes, costs a little speed and bounces (`rebound`), and spray comes off the outside of a turn.
- **Rails and wrecks take tricks** while you slide, as many as fit before the end. Level 1 starts with its 60 extra rings. A
  jump that ends in a crash pays nothing, not even on the next landing.
- **How the shark hunts**, also from 17 December (`src/sim/shark/hunt.ts`). It reads your line (`K.read`): every few seconds it
  comes past beside you and snaps without biting, and if you hold a straight line too long it comes up ahead of you, once in
  a row, with a closing ring and CUT! for a warning. `pressure(g)` in `deep.ts` is how close it is, 0 to 1: the hunt music and
  the heartbeat you feel both follow it. The hunt music has its own steps, so the level's song goes on where it was.
- **The shark's look.** All of it is one solid made of cubes (`src/art/shark3d.ts`, posed by `src/scene/shark/body.ts`): near
  black, scarred, with a harpoon stub, and with a red mouth after its first kill. The fin at the surface is a solid as well
  (`sail`), turned the way it swims. None of the classic's shark pictures are left. Since 31 December:
  - Its skin is lit by the way it looks (`Cubes.round` and `hide`), in five flat steps, and not by the faces of its cubes: near
    black skin went from black to grey and back while it rolled.
  - One shark, one size (`DEEP`, `WHOLE`, `HEADS` in `body.ts`), growing by the same quarter over the laps in every picture.
    Only jaws right in front of the camera are bigger, and they grow into it.
  - It comes about instead of turning on the spot, and lies in the turn (`helm` in `scene/shark/common.ts`), and there is never a
    shape under the water while its head is out of it.
  - The strike from below reckons with 0.8 s of your way (`MAW_LEAD`). Before, it came up behind the bottom of the screen for
    everybody who kept going. At speed it still misses you, by 120 instead of 225; only below a fifth of cruising speed
    does it get somebody it did not get before. A strike that winds up behind the edge of the picture is drawn at the edge.
  - Since 1 January it is alive all over: side fins that scull, steer and come down to strike, gills that breathe and tear open
    for a bite, jaws that take a moment (`gaping`), and a tail that beats faster in a hurry (`stroke`). Looks only.
- **It terrorizes the bay all the time**, not only at feeding time (`src/sim/shark/`):
  - `rampage.ts`: it takes people where you can see them and nowhere else. It stays on somebody's tail until they are in front
    of you, gives up after 5 s, and ploughs on at a bit more than half your speed while it eats so that you see all of it. Up to two in a
    row, less than one a minute. If nobody is there for a while, a rival you left behind turns up ahead (`somebodyAhead`).
  - There are ten ways to go (`MealStyle`, drawn in `scene/shark/meals.ts`), never the same twice running where there is a
    choice. `ACTS` has how long each takes and what is said when; `MEALS` who may go how.
  - `prowl.ts`: a dark shape passes under your ski, and from level 2 on it may come back up where your line takes you, with a
    closing ring for a warning. A bite costs your ski and 5 rings, never the run. A dodge pays 1,000, a jump over it 5,000.
  - It stays in the water. Every place it is seen at is checked against the sand as it is drawn (`afloat`, `clearWay` and
    `offshore` in `land.ts`), so it swims round an island and whoever stays close to a beach is safe. After every sight of it
    there are at least 7 s of peace, and the fin or a tail shows every 20 to 36 s: seeing it less is what makes it count.
  - In a hunt it can go out of sight for 2 to 3 s (WHERE DID IT GO?). The strike comes as soon as that is over.
- **Jokes.** The victims get them, the shark is never the joke: it stays frightening. Last words, a gull that takes the fin for
  a post (`scene/shark/gull.ts`), what it spits out (`Debris.what`) and the line under EATEN (`EPITAPHS`).
- **Vibration and hands.** Rings (at most one knock every 75 ms), the boost and the end of a rail can be felt. The pause menu
  sets vibration to off, light or full, and puts turbo under the left thumb; speed and loot then change corners with it.
- **Radio** (`src/audio/radio/`, asked for on 25 December). Nine places on the dial: THE WAVES is the game's own music, one song a
  level; seven stations play four songs each, shuffled, on and on through levels and crashes; MUSIC OFF is silence, hunt music
  included, while effects and the heartbeat stay. Songs are written out as notes (`score.ts` explains the notation and refuses a bar that
  does not add up), all of them ours but for the classical tunes, whose composers are long dead. Rings are tuned to whatever is
  playing (`key`). A song that is much louder than the others gets a `level`. The dial opens from the title, the pause menu and, half
  folded, the results; the hunt music takes over from every station but MUSIC OFF.
- **The title has a score** (`theme.ts`) and sounds of its own (`intro...` in `sfx.ts`, sent by `sim/show.ts`): six bars are one round of
  the film, and the bar before the shark jumps goes round until it does. The sounds are at full strength in the first round only.
- **Waking the sound.** A browser keeps a page silent until it is touched, so there the first tap says TAP TO PLAY and starts
  the title again with its sound, and the second one rides. The app plays from the start, and one tap rides.
- **PRIVACY** in the pause menu opens the privacy policy. The App Store wants it inside the app.

## Layers (imports only point downwards)

| Folder | Job | May import |
|---|---|---|
| `src/core` | maths, seeded random numbers, colours, day palette, level table | nothing |
| `src/sim` | the whole game as pure logic. No DOM, no canvas, no audio, no `Math.random`, no `Date` | core |
| `src/art` | every sprite as plain pixel data (`Px`), no DOM | core |
| `src/gfx` | WebGL2 painter, sprite atlas, water and sky shaders | core, art |
| `src/scene` | draws a `Game` with the painter, one file per domain | core, sim types, art, gfx |
| `src/audio` | songs, effects, mixer (Web Audio) | core |
| `src/ui` | screen layout for every device pose, HUD, title, pause, results | all above |
| `src/app` | main loop, touch and keys, storage, native bridge | all |

## Sim conventions

- One plain object, `Game` (`src/sim/types.ts`), passed as the first argument `g` everywhere.
  Old `S.wx` is `g.rider.wx`, `S.score` is `g.run.score`, `S.shake` is `g.fx.shake`, `T` is `g.t`,
  `S.ents` is split by kind into `g.bay.rings`, `g.bay.boats` and so on, `S.pw.turbo` is `g.rider.turbo`,
  `S.pw.comp` is `g.comp`, `S.laps` is `g.run.laps`, `S.runT` is `g.run.t`. `curLevel(g)` is in `sim/progress.ts`,
  `endRun(g, why)` there is the classic `gameOver`.
- The sim steps at a fixed 1/120 s. Anything the classic did "per frame" (`v *= 0.965`) was tuned at
  60 fps: use `decay60(0.965, dt)`. Chances written as `Math.random() < dt * k` stay `g.rng.chance(dt * k)`.
- Two random streams. `g.rng` for anything that changes the run (spawns, AI, choices).
  `g.crng` for looks and sounds only (particles, pitch, which yell). Never mix them up.
- Coordinates: world units, +x east, +y south, heading `h` 0 = north, clockwise.
  Forward is `(sin h, -cos h)`, right is `(cos h, sin h)`.
- Every module already exists as a typed stub with the functions other modules call. Fill them in; keep the
  signatures. If another module needs to offer you something new, say so in your report instead of editing it.
- Sounds: `sfx(g, 'hop')`, or `noise(g, dur, vol, f0, f1)` / `tone(g, f, dur, wave, vol)` for one-offs; vibration: `buzz(g, 22)`; delayed events: `later(g, secs, fn)` (game clock, so
  pausing pauses them). Never call audio from the sim.
- Effects helpers live in `src/sim/fx.ts`: `part spray splashCrown sharkSplash plume shockwave pop banner
  shake flash slowmo lapBurst`. Use them.
- Land: `src/sim/land.ts`: `coastR(isle, ang)` is the real shoreline at that world angle,
  `landAhead`, `avoidLand`, `runAground`. The coast you crash on is the coast you see.
- State your module alone uses goes in your own interface; widen the types in `types.ts` only for your own
  domain, and keep fields other modules read (named there) working.
- No module-level mutable state in `src/sim`. Two games must be able to run side by side (the tests do).

## Drawing conventions

- `Painter` (`src/gfx/painter.ts`) draws in game pixels. It has the canvas calls the classic used:
  `push pop translate rotate scale rect img lit sil part line clip unclip` and `alpha`.
  `cx.drawImage` is `p.img`, `dLit` is `p.lit`, `cx.fillStyle` + `fillRect` is `p.rect(x, y, w, h, col, alpha)`.
  Sprites are `Px` pictures (`src/gfx/px.ts`); the painter puts them on the GPU the first time they are used.
- Skis and riders are solids: little cubes in `src/art/ski3d.ts`, photographed by `src/gfx/voxel.ts` at the game's own pixel
  size, from the camera's angle, into a `Live` picture. `src/scene/ski.ts` has a function for each case (`shootSki`,
  `shootOther`, `shootLoose`, `shootRider`, `shootOverboard`); draw what it returns with `p.live`. One cube is one game pixel.
- What they are doing is worked out for every frame in `src/scene/moves/`: `rider.ts` (yours), `tricks.ts` (one move per trick)
  and `crew.ts` (rivals, pink rider, raider). They start from a body in `src/art/poses.ts` and `strike` a pose or `sway` it.
  They only read the game and never change it. A new action needs a line in `ACTIONS` in `tests/moves.test.ts`.
- Scene functions get `(p, v, g)`: painter, `View` (`src/scene/view.ts`) and game.
  `v.sx(wx, wy)`, `v.sy(wx, wy)` or `v.to(wx, wy)` place a world point on screen.
  `v.w v.h v.hor v.px v.py` are the view size, horizon row and rider's place on screen.
  NEVER assume 270 wide, HOR = 92 or any fixed size: the view can be 180 to 700 pixels either way.
- Three kinds of function, exported per file and called by `src/scene/scene.ts` in this order:
  `underX(p, v, g)` for flat marks on the water (wakes, shadows, foam, rings of foam, things below the surface);
  `queueX(v, g)` adds everything that stands on the sea with `v.queue(wx, wy, margin, drawFn, thing)`, which culls
  and sorts far to near, then calls `drawFn(p, v, g, thing, x, y)` with whole-pixel screen coordinates
  (use a module-level function, not a new closure each frame);
  `overX(p, v, g)` for what is above everything (things in the air, speech, overlays).
- Allocate as little as possible per frame. No closures or arrays per particle.
- Upright things sit on whole pixels (round them). Turned things use `translate` + `rotate(e.h - v.head)`.
- `v.light(wx, wy, radius, '#col', strength 0..1)` adds a coloured light for this frame (sirens, blasts, lamps,
  lightning). It tints nearby water and `lit` sprites. Call it from `queueX`. Use it with restraint.
- Drawing never changes the game: no `g.rng`, no spawning particles, no state changes from a draw function.
  The classic did all three; move those into the sim.
- `g.t` is the clock for blinking and bobbing.
- Text: `text(p, str, x, y, { sc, col, align, out, wave })` from `src/ui/text.ts`, same meaning as `drawText`.
- Colours are strings, `#rrggbb` or `rgba()`; prefer the named ones in `core/palette.ts`.

## Sprites

`src/art/index.ts` re-exports every flat sprite under the name it has in the classic (`sprSki`, `sprFin`, `MAW_F`,
`RING_F`, ...), as a `Px` or an array of `Px`. Import them from `'../art'`.

Everybody in the bay is made of cubes instead, one cube to a pixel: `ski3d.ts`, `kit3d.ts` (what each rival wears),
`fleet3d.ts` (boats, helicopter), `folk3d.ts` (people and their poses) and `beasts3d.ts` (animals). So are the ramps
(`ramps3d.ts`, posed by `src/scene/ramps.ts`). The scene
photographs them from the side you see them from: `src/scene/album.ts` keeps the pictures, `ski.ts`, `fleet.ts` and
`life/*.ts` pose them. `stills.ts` has one fixed picture of each for the shark's jaws and the results.

## Tests

`tests/<area>.test.ts` with vitest. Test behaviour a player would notice (a turbo hit wrecks a rival; the
shark leaves when fed), not implementation details. Keep each file under a few seconds.
`npx tsc --noEmit` must stay clean for your files. Run only your own test file while you work.

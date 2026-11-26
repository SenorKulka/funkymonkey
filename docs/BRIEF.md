# Funky Monkey: brief for the next session

> **Status, 2026-11-26 (later the same day):** items 1 to 3 are built and handed to the owner to play. What was decided and why is in `docs/DECISIONS.md` (the kick in section 2, the rising river in 3b, the fast firefly line in 5, the scripted players in 8). Items 4 and 5 wait for the owner's reaction. There are now 12 tests, and `npm run bot` also runs the patient and low-grabbing players and must end with "nobody stuck".

Written 2026-11-26. You are taking over a playable prototype. Your job is five additions the owner has chosen, listed below in build order. Read `docs/DECISIONS.md` next: it describes the game as built and why. This brief tells you what to add, what must not break, and what the last agent learned the hard way.

## The game today

A one-thumb landscape web game. A macaque swings through a jungle on vines.

- **One action.** Hold to grab a vine and hang on; lift to let go and fly. Holding in the air grabs the first vine any of the four limbs can reach.
- **Real momentum.** On a grab the monkey becomes a pendulum where it is and keeps the speed it has across the vine. A small push while hanging is the only thing that adds speed.
- **Early or late.** Hold early and the lead hand grabs with the vine still ahead: a long swing that gains speed. Hold late and a foot grabs after the vine has passed: a short flick, head-down.
- **Failure by degrees.** A fast flat fall skips off the river; a grab near a low tip drags the feet in it.
- **The jungle.** Vines hang from the canopy or from low boughs, 3.2 to 6.4 body lengths (BL) long, with extra vines in some wide gaps, rotten vines from vine 10, plain fireflies along good flights and gold ones low over the water.
- **Between runs.** Fireflies go in a jar; a ladder of missions pays into it; the jar buys limb colours.

The owner's reaction to this build was "this looks way better". They have not yet given detailed feedback on how it feels to play.

## Where things are

Repository: `/Users/bushi/.t3/projects/funkymonkey`. Plain JavaScript modules and one canvas; no build step, no dependencies, Node 20 or newer.

| File | What it is |
| --- | --- |
| `src/sim.js` | All the rules. No browser code, so it runs in the page and under `node --test`. |
| `src/meta.js` | What lasts between runs: jar, missions, colours. No browser code. |
| `src/render.js` | Drawing only. Reads the game state and never changes it. |
| `src/main.js` | The page: input, the fixed-step loop, storage, the jar panel. |
| `src/sfx.js`, `src/tune.js` | Synthesised sound; the slider panel behind the gear button. |
| `tools/bot.mjs` | Scripted players (`early`, `late`, `sloppy`), used for tuning and by the tests. |
| `test/sim.test.js`, `test/meta.test.js` | 10 tests, all passing. |
| `serve.mjs` | A small static server on port 5173. |

Commands: `npm test`, `npm run bot`, `npm start`.

Units: lengths in BL, time in seconds, y grows downwards, the canopy is y = 0, the river surface is `riverY` (7.5). Every tunable number is in `PARAMS` in `src/sim.js` and shows up as a slider by itself.

## Settled: don't reopen

- **Landscape, one thumb, one action.** No second button, no swipe, no throw gesture.
- **Real momentum.** Nothing may reset or fake the monkey's speed. A new mechanic that needs speed changed must do it as a visible physical event (a kick, a drag, a skip).
- **No timed pass-or-fail catch, and no grades.** The first two builds had them and the owner found them no fun.
- **Original identity.** No bananas, no snakes as vines, no burning ropes, no jetpack-style power-ups. Do not copy another game's characters, art or levels.
- **The monkey is a Japanese macaque** (owner's request).
- **`src/sim.js` and `src/meta.js` stay free of browser code,** and every new number goes in `PARAMS` with a slider.
- **No build step and no dependencies.**

## The jungle's guarantees: every change must keep them

These are tested in `test/sim.test.js` ("the jungle varies its vines…") and they are easy to break.

1. **A patient player can always reach the next vine.** For every neighbouring pair of vines, a full swing from the highest, shortest grip on the first (`MIN_RADIUS`) reaches the second (`fairGap`), and so does a full swing from the lowest grip (`canReach`).
2. **No player can get stuck.** Run `npm run bot`: it must report no run that neither finishes nor falls. The `early` player must finish all 40 jungles.
3. **A monkey hanging from any tip keeps its body out of the river.**

Two traps the last agent fell into, both found only by the scripted players:

- **Feet drag beat the push,** so a monkey under a low vine could never swing out. Fix in place: the drag acts on the first swing after a grab only.
- **A long, low swing flew under a vine that hung close and high.** Fix in place: `canReach` from the lowest grip, and the jungle redraws a vine that fails it.

When you add a mechanic, ask what a player who never lets go, and one who always grabs as low as possible, will do with it. Then make the bot do that and watch.

## The work, in build order

Build one at a time. After each: `npm test`, `npm run bot`, and a look in a browser. The numbers given are starting points; put each on a slider.

### 1. Make the late grab a real choice: the kick

**Problem.** Holding early is better in almost every case, so the late flick is not a choice.

**Idea.** Letting go from a foot grip, the monkey kicks off: a burst of extra speed along the direction it leaves in. Early is then the safe way to build speed over a long swing; late is quick and gets the kick, but still loses badly when the monkey is falling onto the vine.

- Start with about +15% speed on release, or a flat 1.5 BL/s. Try both.
- The somersault already drawn on a foot-grip release is the natural picture for it. Add a sound and a puff.
- Keep the hard swing limit in mind: speed that would carry the next swing past `maxAmp` is clipped at the next grab.

**Done when** the `late` scripted player is roughly as fast as the `early` one on flat approaches and clearly worse on falling ones, and the title screen's "grab late" line says what it gives.

### 2. Fireflies on the fast line

**Problem.** Fireflies are laid along a full, high swing (`addFlies`). The fastest scripted player lets go early and flat, flies under them, and catches about 3 in 36.

**Idea.** Lay some sets along a flat, fast flight instead: a low release angle at a realistic fast speed. The jungle grows about 40 BL ahead of the monkey, so it can use the streak the player has when that stretch is made.

**Done when** the `early` player catches a fair share (aim for a third or more) without the patient player losing its own.

### 3. Pressure on dawdling: the rising river

**Problem.** Nothing stops a player from swinging back and forth on one vine for ever. Only rotten vines punish waiting.

**Idea.** While the monkey hangs on one vine past its first swing, the river slowly rises. It drops back when the monkey moves on. No timer on screen: the water is the timer.

This one touches almost everything. Check each:

- **Guarantee 3 and the drag.** Tips hang about 1 BL above the resting river. A risen river reaches low grips first, which is right, but the monkey must still be able to leave.
- **Guarantee 1.** A patient player needs one or two swings back to build a full swing. The river must not rise so fast that this kills them; it should punish the fourth swing, not the second.
- **The skip** measures speed at the river surface. Decide whether it works on a risen river.
- **Gold fireflies** sit low. A risen river should not swallow them for long.
- **Rotten vines** already punish waiting. Make sure the two do not stack into an unfair death.
- `render.js` draws the river at a fixed line (`riverPx`) and the camera pull-back relies on that line staying put.

**Done when** endless waiting ends a run, a normal recovery (one swing back) never does, and the scripted `patient` players still get through.

### 4. Carrying fruit

**Problem.** Nothing in a run changes how the player has to play for a while.

**Idea**, from the original design. A fruit hangs in the jungle. Fly through it and the monkey carries it in its hands, so the hands are full and only the feet can grab. Carry it to a nest further on and it pays a large reward.

- With hold-to-grab this forces late grabs for a stretch, which is why it comes after the kick.
- The grab rule lives in `candidate` in `src/sim.js`: with full hands, skip limbs 0 and 1.
- **Not bananas.** Mango, fig, papaya: your choice.
- No throw gesture. Banking happens by swinging through the nest.
- Decide what a skip or a fall does to the fruit, and whether the player can choose to drop it. Simplest: it is lost on a skip, and there is no way to drop it.
- Guarantee 1 must hold with feet only. A foot grab starts on the far side of the vine, so check reach from there, or keep fruit stretches to easy gaps.
- It suits a mission or two in `src/meta.js`.

**Done when** a first-time player can tell their hands are full without a word of text, and a scripted player that takes every fruit still has fair jungles.

### 5. Zones

**Problem.** The jungle looks and plays the same at 500 BL as at 50.

**Idea.** Every 100 BL or so the jungle changes character, with a short banner naming the zone. Each zone is a set of jungle numbers plus a look. Suggestions:

- **Waterfall:** mist, long vines, wide gaps, many gold fireflies.
- **Ruins:** short stiff vines from low stone lintels, close together, quick rhythm.
- **Night:** dark, the fireflies and the limb dots are the light.

Notes:

- The generator (`growJungle`) reads `PARAMS` directly. Give it a per-zone overlay rather than changing `PARAMS`, so the sliders still mean something.
- Guarantees 1 to 3 must hold inside every zone and across each boundary.
- Zones are natural mission targets ("reach the ruins").
- **Art.** The backdrop (`assets/bg-jungle.jpg`) is a portrait picture shown as a band, tiled by mirroring. Zones are the moment to get landscape backdrops. The first build's art came from the image models Sol (backdrop) and Astra (canopy, icon), delegated from the agent; do the same. Everything else is drawn by code, and should stay so.

**Done when** a player can say which zone they died in.

## Stop and report

- **After items 1 to 3,** stop and hand the build to the owner to play. Those three change the feel; 4 and 5 are content and should wait for their reaction.
- Stop also if a guarantee cannot be kept without cutting part of an item. Say what you would cut.

## How to check your work

- `npm test` and `npm run bot` after every change.
- **Tests: extend, don't add.** Find the test that already covers a behaviour and add a case to it. A new behaviour (the kick, fruit, zones, the rising river) may get one test of its own, named after the behaviour, in the file for that module. Keep fixtures small and never sleep.
- **In a browser.** The server is usually already running on port 5173 (`npm start` if not). The last agent drove the page with `playwright-core` from the npx cache and the Playwright headless Chromium under `~/Library/Caches/ms-playwright/`; `window.funky` exposes `game`, `params` and `meta` for scripted play. Check landscape (844×390) and an upright phone (390×844), where the stage is turned a quarter.
- **Not yet checked by eye:** the somersault, and the upright view since the jar button was added. Look at both.
- You cannot tell whether it is fun. Say so, and say what a person should look for.

## Housekeeping

- **Nothing is committed.** The repository has one commit (the first README) and no remote; every other file is untracked. Commit only if the owner asks. If they do, `main` is the only branch.
- **Saved data on the owner's phone:** tunings under `fm.tune.v4`, best score under `fm.best.v2`, jar and missions under `fm.meta.v1`. If your change alters what a saved number means, bump the key. Do not wipe the jar.
- Record every decision and its reason in `docs/DECISIONS.md`, and keep its "open questions" list current.

## How to report

Tell the owner, in plain words: what now works and how you know, what you could not check, what to look for when they play, and the address for their phone (`npm start` prints it; it was `http://192.168.0.19:5173`).

## What comes after this brief

`docs/BRIEF-2-vertical.md` is the next round: a jungle built out upwards, a two-vine stretch that flings the monkey like a catapult, and points for tricks. **Do not build any of it now.** Two things to keep in mind while you work, so that round is not made harder:

- When you touch the camera, the river line or the jungle generator, do not add new assumptions that the world is one storey tall. Zones in particular: give the per-zone overlay room to carry more than gap and length numbers.
- The rising river will later meet a monkey that can be two screens above it. Keep the rule simple enough to restate for that case.

One idea the owner has not picked, for context only: a daily shared jungle with a ghost of your best run.

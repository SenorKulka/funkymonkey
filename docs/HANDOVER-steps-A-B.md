# Funky Monkey: review and finish steps A and B of the tall-jungle brief

> **Status, 2026-11-26:** done. Steps A and B were reviewed and finished by Claude Fable 5.2 on the branch `agent/tall-jungle-steps-a-b`. `docs/DECISIONS.md` (sixth pass) is the record of what was kept and what was changed. This file is kept for its account of the first tries; its "state of the tree" and "what is left" no longer hold.

Written 2026-11-26 by Claude Opus 5.5, which started steps A and B and was stopped partway. This file is for the next agent (Fable). Your job: review what was done, keep what is sound, fix or redo what is not, and finish steps A and B. Then stop and tell the owner how to try it on their phone.

## Read first

1. `docs/BRIEF-2-vertical.md`: the brief. Steps A (height, a camera that follows) and B (the two-vine stretch) only. Stop after B.
2. `docs/DECISIONS.md`: the game as built before this work (fifth pass). It does not yet mention anything below.
3. `docs/BRIEF.md`: its sections "Settled: don't reopen", "The jungle's guarantees", "How to check your work", "Housekeeping" and "How to report" apply unchanged.

Two things to tell the owner. The vertical brief says to start only after the owner has played the fifth pass, and `DECISIONS.md` says nobody has played it yet; the owner asked for A and B anyway. Items 4 and 5 of `BRIEF.md` (fruit, zones) are not built, so the fruit question in step B does not arise.

## The state of the tree

- **Nothing is committed.** The repository has one commit (the first README) and every other file is untracked. Do not commit unless the owner asks.
- **A copy of the tree from before this work** is at `/private/tmp/claude-501/-Users-bushi--t3-projects-funkymonkey/6e553719-df5f-4897-a350-0f387787a93f/scratchpad/before/`. It sits in a temporary folder and may be cleared. Diff against it to see every change (`diff -ru <that folder>/src src`, and the same for `tools` and `test`).
- **Files changed:** `src/sim.js` and `tools/bot.mjs` (a lot), and one line in `test/sim.test.js` (`s.ignoreId = -1` became `s.ignoreIds = []`). `src/render.js`, `src/main.js`, `src/sfx.js`, `src/tune.js` and `docs/DECISIONS.md` are **untouched**.
- **New art, made for this work and not yet used by the page:**
  - `assets/bg-jungle-tall.jpg` (768×2304, by GPT-6.2 Sol): one tall portrait backdrop that climbs from dark undergrowth through the trunks and a middle canopy to treetops and a pale sky. It replaces the one-band backdrop when the camera moves vertically.
  - `assets/leaves-band.png` (1024×341, by GPT-6.2 Astra): a leaf layer with leaves on both its top and bottom edges and transparent alpha above and below. It tiles sideways seamlessly (checked) and is for drawing each leaf layer, the old canopy included, as a band the monkey flies through.
- **Right now the build is broken:** `npm test` has 4 of 12 failing, and `npm run bot` shows every player except `early eager` losing most runs. The cause is the last change to the stretch rule (see "What went wrong"). Before this work: 12 of 12 passing, and the numbers in `DECISIONS.md` section 8.
- The static server was already running on port 5173 (`npm start` if not).

## What was done in `src/sim.js`

Review each item. None of it has been checked in a browser yet.

**Step A (rules side):**
- `STOREY = 9` and `LEAF_LAYERS = 3` (exported): leaf layers hang at y = 0, −9, −18. Nothing is solid; leaf layers are only scenery.
- The generator no longer assumes the last vine in `s.vines` is the first storey's frontier: it keeps `s.lastLow`. `hang(s, vine)` inserts in order of x, so more than one vine can share an x. Pruning is a `filter` that keeps `s.cur`, `s.lastLow` and the vines of a stretch.
- A debug jungle behind a new slider, `tallTest` (0/1, off by default). Every 36 BL, `hangTallSet` adds five vines marked `tall: true`: a giant vine from the top layer (y = −18) whose tip reaches y = 3, two short vines up at the top, and two from the middle layer to come down by. Back-of-envelope: grabbed low (radius about 22), a swing pumped to 72° tops out near y = −12, and one at the hard limit (86°) near y = −19. That is about two screens up, which is what "done" for step A asks. **Not yet checked by running it.**
- `vinesAhead` (used by the hints, `reachesNext` and the bots) skips `tall` vines, so the first storey behaves exactly as before for them.
- Not done: what the rising river does to a monkey up high. The flood stops 1 BL under the canopy, so a monkey that never lets go of an upper vine is never swept. That only matters in the debug jungle for now, but step C will need an answer; say so in `DECISIONS.md`.

**Step B (the stretch):**
- A new mode, `'stretch'`. State: `s.pair = [front, back]`, each `{ vine, limb, L, ext }`, with `s.pos`/`s.vel` as a point mass. Grabbing calls `stretchGrab`, stepping calls `stepStretch`, and `lift` calls `releaseStretch`.
- Grab bookkeeping (score, streak, river reset, the `catch` event) was moved out of `grab` into `arrive(s, vine, ev)`, which both grabs use. A stretch scores and counts against the river as a grab of the vine further on. Its `catch` event has `stretch: true`, `limb2`, `x2`, `y2`.
- `s.ignoreId` became `s.ignoreIds` (an array), so letting go of a stretch ignores both vines for `regrabMs`.
- The physics in `stepStretch`: each vine is a spring from its anchor that pulls only when stretched past `L`, the length it had at the grab. Its stiffness is set by `stretchPeriod` (k = (2π/T)²). Gravity is the swing's (`swingG`). `stretchDrag` (share of speed lost per second) makes a monkey that never lets go come to rest. A hard limit, `MAX_STRETCH` (2.5 BL), stops a vine stretching further. Nothing changes the speed on the grab.
- The river while stretched: one forward swing is counted for every `period` seconds stretched. After the first the monkey is dawdling, so the flood comes after `riseSwings` periods. The river code was pulled into `riseOrEbb(s)`, which the vine mode also uses.
- Release: the monkey keeps its velocity, plus `flingPush` (1.5 BL/s, capped at half its speed, like the kick), along the way it is going. It emits a `release` event (`stretch: true`) and a `fling` event.
- `releaseVel`, `reachesNext` and `previewRelease` handle the stretch. `stretchOf`, `stretchK` and `stretchPower` are exported for drawing the "how hard it will throw" sign. (`stretchOf` measures anchor to body; change it if the model changes, see below.)
- New `PARAMS` with sliders: `stretchOn`, `stretchSpan`, `stretchPeriod`, `stretchDrag`, `flingPush`, `tallTest`. New constants: `MAX_STRETCH`, `STRETCH_MIN`, `PAIR_APART`.

**`tools/bot.mjs`:** every player now handles being stretched. It lets go when rising and `reachesNext`; if the stretch comes to rest (over 1.5 s and under 0.4 BL/s) it lets go, drops, and grabs again. There is a new `stretch` player: thumb up until `pairCandidate` says yes, otherwise it holds at the last chance, like `low`. The report gains "stretched on N% of grabs", "came to rest and dropped", and a summary of the stretching player's throws (speed out over speed in, and how high they rose).

## What was learned, and what went wrong

**The trigger.** Holding is the only action, and the thumb is down the whole time on a vine. So "free limbs grab a second vine while hanging" (the owner's picture) cannot tell an intended stretch from an accident:
- With speed, it fires on a sloppy player who is merely late letting go. A 0.2 s late let-go moves the feet about 34° further round, into reach of vines up to about 5.6 BL away.
- Only near the top of a swing, it fires on every patient player at full swing, and there is no speed left to throw with.
- Either way, a vine grabbed while swinging towards it goes slack. It catches the swing back and throws the monkey forward again, which is a swing, not a catapult.

So the build moved the grab into the air: **hold with the body between two vines and grab both.** A thumb held all the way in grabs the first vine a limb reaches, as before, which happens before the body is between two vines. So a stretch takes a deliberate late hold.

- **Version 1, limbs must touch** (lead hand within `reach` of the vine ahead, last foot within `reach` of the one behind): accidents were negligible (sloppy and early 0.0%, patient early 0.1% of grabs). But the window is tiny: a falling body touches both vines of a 3 BL pair for about 0.08 BL of travel. No thumb can hit that.
- **Version 2, the current code** (`pairCandidate`: the body anywhere between two vines up to `stretchSpan` = 4 BL apart, at a height where it could hang from either; and in `step` the pair is checked before the single grab whenever the thumb is down): this is what broke everything. Players stretch by accident on 8 to 21% of grabs, including thumbs held early, because the body is often between two vines 3 to 4 BL apart at the moment a hold comes. Then they mostly come to rest and fall. **Revert or rethink this.** Directions worth trying:
  - only allow a pair when no single grab was possible a moment earlier (the thumb came down while between, not held in from before);
  - a smaller span (3 BL or so) together with requiring the body to be falling (`vel.y > 0`), which is the case the stretch is for;
  - marked pairs of vines that visibly belong together, the brief's fallback, if accidents cannot be tuned out.

  Measure every option with `npm run bot` ("stretched on N% of grabs" for `sloppy`, `early` and `late`).

**The physics.** A trace with version 2: two canopy vines 3 BL apart, the monkey falling in at (6, 8.5) BL/s. The vertical bounce works: 0.2 s later it is rising at 8.7 BL/s. But the forward speed comes back reversed, (−1.7, −8.7), because each vine was tied to the middle of the body. The rear vine's line slants hard, so it yanks the monkey backwards: a slingshot, not "forward-and-down comes back as up-and-forward". Over the whole bot run, the stretching player was thrown out at only 25 to 41% of the speed it brought and rose about 0 BL. The trace script is `/private/tmp/claude-501/-Users-bushi--t3-projects-funkymonkey/6e553719-df5f-4897-a350-0f387787a93f/scratchpad/s/trace.mjs`, run as `node trace.mjs vx vy gap y0` (it may be gone; it is 25 lines and easy to rewrite).

**The fix being made when work stopped** (not started in code): tie each vine to a grip point at a fixed offset from the body, not to the body's middle. The grip sits where the limb took hold, at the vine's own x, and the body is spread between the grips like a bar that only translates. Each rope is then nearly upright:
- a downward stretch bounces the monkey straight back up;
- forward motion tilts both ropes together, like a swing seat on two ropes, so forward speed mostly survives the bounce and turns into height as the ropes tilt.

A rough estimate: a falling entry at (6, 8.5) should leave at about (3, −8.5). Store `ox, oy` per end at the grab (grip minus body). Measure `L` from the anchor to the grip, and update `stretchOf`, `stretchPower` and the `MAX_STRETCH` projection to use the grip. Then check the numbers with the bot's throw summary and the trace.

**Expectations to set with the owner:** real momentum means a stretch can only give back the speed it is brought, plus the small push. At first-storey speeds (12 to 13 BL/s) a throw straight up rises only about 3 BL with flight gravity. So the stretch alone will not lift a monkey from the first storey to the second. It is a way to turn a long fall or a fast dive back into height. The giant vine (and in step C, upper boughs) is the way up from the first storey. Say this plainly. If the owner wants the stretch itself to climb, the honest lever is a pump while stretched (like the push while hanging, capped), which conflicts with the brief's "must come to rest". That is the owner's call.

## What is left to do

1. **Fix the stretch trigger and physics** as above. The rule tests must pass again with the pre-work numbers intact: the `early` player finishes all 40 jungles, and the late, low and sloppy numbers match `DECISIONS.md` section 8 within noise. The stretching player must never be stuck, and `sloppy` should stretch on well under 1% of grabs.
2. **Tests** (`test/sim.test.js`; extend, don't add, per `~/.claude/CLAUDE.md` and `BRIEF.md`). There should be one test of its own for the stretch, pinning: "held between two vines, the monkey is thrown back with the speed it brought" (with `stretchDrag` 0 the speed when both vines are back at their grab lengths equals the speed brought, to within gravity's share, and a falling entry leaves rising); a stretched monkey that never lets go comes to rest and can leave (lift, drop, grab again); and the river sweeps a monkey that sits stretched in the first storey. Add a debug-jungle case to the jungle test: with `tallTest` on, the first storey's vines and guarantees are unchanged.
3. **`src/render.js` (step A):** nothing is done yet. The plan:
   - a vertical camera offset, so that `sy(y)` also adds it, with a dead zone: no movement while the monkey stays below about the canopy line, so ordinary play looks exactly as now. It follows above that, with a look-ahead on vertical speed (up when rising, down when falling, so the river comes back into view early) and a hard clamp so the monkey never leaves the screen. The pull-back at speed must still work; it zooms about the resting river line, which can now be off screen.
   - The backdrop is drawn from `bg-jungle-tall.jpg` with vertical parallax.
   - The leaf layers at y = 0, −9 and −18 are drawn as bands from `leaves-band.png`. The old canopy strip stays only as the very top or goes.
   - The trunks, the undergrowth at their feet, the river, the dark foreground leaves, the speed streaks and the "furthest" line all slide vertically or are placed on the screen rather than from the canopy line.
   - Boughs droop from the leaf layer above their anchor, not always from y = 0.
   - The camera's x focus handles `'stretch'`.
4. **`src/render.js` (step B):** draw the stretch so it reads at a glance: both vines bent from the anchor to the grip, the monkey spread between them, and a sign of how hard it will throw. Suggested: tension colour on the vines, plus a short preview of the release flight, since the velocity right now is what the throw keeps. With the thumb up in flight, ring both limbs when `pairCandidate` says a stretch is on offer. Handle the `fling` event (puff, sound in `sfx.js`, the back vine's swing via `backId`/`backTheta`), and draw `'stretch'` mode in `targetPose`.
5. **`src/main.js`:** hints for the stretch (the first few times, for example "HOLD between them!" when a pair is on offer, and "LET GO!" while rising). Handle the mode in the hints. Add a title-screen row for the stretch.
6. **Check in a headless browser** (see `BRIEF.md`: `playwright-core` from the npx cache, Chromium under `~/Library/Caches/ms-playwright/`, `window.funky`) at 844×390 and 390×844. Throw the monkey two screens up in the debug jungle, confirm the camera keeps it on screen and settles, and get a stretch on purpose.
7. **`docs/DECISIONS.md`:** add a sixth pass covering the height, the camera, the stretch, and why the trigger is a hold in the air and not a grab while hanging (the evidence above). Update the open questions, scripted players and art sections. Update `README.md` if a command or file changed.
8. **Report** to the owner per `BRIEF.md` "How to report", with the phone address (`npm start` prints it; it was `http://192.168.0.19:5173`) and how to turn on the debug jungle (gear button, "debug: hang tall test vines").

## Rules that still bind

- Hold to hang on, lift to let go: no second button, no swipe, and no timed pass-or-fail catch. Missing a stretch must leave the player with an ordinary grab, not a failure.
- Real momentum: nothing fakes speed. Any gain is a visible event on a slider.
- `src/sim.js` and `src/meta.js` stay free of browser code. Every new number goes in `PARAMS` with a slider. No build step, no dependencies.
- The first storey stays exactly as fair as it is: the guarantees in `BRIEF.md`, and `npm run bot` must end with "nobody stuck".
- Saved data on the owner's phone: `fm.tune.v4` (tunings; it saves only changed params, so new params need no key bump unless a meaning changed), `fm.best.v2`, `fm.meta.v1`. Never wipe the jar.

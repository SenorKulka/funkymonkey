# Funky Monkey: creative decisions

Decisions made while building the prototype, each with its reason. This file describes the game as built. `docs/BRIEF.md` is the brief for the next round of work; the original design brief, now superseded, is `docs/archive/BRIEF-2026-11-25-first-build.md`. Every number here is on a slider behind the gear button, so "starting value" means just that.

There have been five passes:

1. **2026-11-25/26, first build.** Portrait, one kind of vine, a timed four-limb catch, score by distance.
2. **2026-11-26, second pass,** after the owner played the first build. Landscape, varied vines, coloured vines, a flow speed-up. The owner's verdict: Benji Bananas is far more fun.
3. **2026-11-26, third pass.** The core was rebuilt around what makes that kind of game fun (see below).
4. **2026-11-26, fourth pass,** the rest of that plan: vines at different heights with a choice of route, a camera that pulls back with speed, and a reason to replay (missions, a firefly jar, colours to buy). The owner's verdict on seeing it: "this looks way better".
5. **2026-11-26, fifth pass,** items 1 to 3 of `docs/BRIEF.md`: a kick off a foot grip, fireflies along the fast line, and a river that rises under a monkey that dawdles. This file describes the game after it.

No person has played the fifth pass yet, and the owner has not yet said how the fourth feels to play. The rules were checked with scripted players (`npm run bot`, see section 8) and by driving the page in a headless browser.

## Why the core was rebuilt

The first two builds were a timing test: touch within a few tenths of a second as the limbs pass the vine, get graded HAND, FOOT or TOE, or fall. A swinging game is fun as a physics toy: one continuous action, speed that carries, and arcs that are a little different every time. So the third pass changed three things:

| | Before | Now |
| --- | --- | --- |
| Input | Hold, lift and touch each meant something different | Hold to hang on, lift to fly. Nothing else. |
| The grab | A timed touch; a miss locked the hands out and usually ended the run | Hold in the air and the monkey grabs the first vine a limb can reach |
| Speed | Every catch put the monkey at the bottom of the swing with a computed speed; "flow" sped up the clock | The monkey swings from where it is and keeps the speed it really has |
| Failure | Caught or drowned | A bad swing costs height and speed first; a fast fall skips off the river |

Cut with the old core: the HAND/FOOT/TOE grades, the miss lockout, the early-touch buffer, the hands-only and feet-only vines, the flow speed-up, the freeze on a catch.

## 1. One action

**Hold to grab and hang on. Lift to let go.** Holding in the air grabs the first vine any limb can reach (0.75 BL from a limb). With the thumb up, nothing is grabbed.

- The first vine of a run is grabbed by itself.
- The vine just left cannot be grabbed again for 0.3 s, and after that only by a monkey that is dropping beside it (under 3 BL/s sideways), not one flying on. Dropping and grabbing the same vine again, lower, is a legal way to get a longer swing.

## 2. Real momentum

**On a grab the monkey becomes a pendulum where it is:** about the vine's anchor, at the distance its body is from it. It keeps the speed it has across the vine; speed along the vine is lost in the jolt. Nothing is reset.

- **Where you grab the vine matters.** High on the vine is a short, quick swing. Low is a long, slow one that throws further but hangs near the river.
- **When you grab matters, and this is what the four limbs are for now.** Hold early and the lead hand grabs while the vine is still ahead: the body starts behind the vine and swings all the way through, gaining speed on the way down. Hold late and a foot grabs after the vine has passed: the body starts on the far side and only flicks up. A grab by a foot still flips the monkey head-down.
- **Falling onto a vine, grab early.** Early, the fall turns into swing (the test case keeps over 75% of the speed). Late, the vine takes it (under 50%). A grab that loses a lot of speed shakes the screen and sounds dull.
- **A push while hanging** (5 BL/s² along the swing, up to a 72° swing) adds speed. It puts back what the jolts take, and lets a monkey that is hanging still work its swing up. So speed is earned: clean grabs lose little and the monkey gets faster and faster up to the limit; sloppy ones bleed it away.
- **Letting go from a foot grip, the monkey kicks off:** 1.5 BL/s more, along the direction it is leaving in. This is what makes the late grab a choice (fifth pass). A late grab is a short flick with no time for the push to work, and the kick makes up for that: on a flat approach a late grab now carries 103% of the monkey's speed through the vine against 104% for an early one. Falling onto a vine it carries 87% against 108%, because the vine has already taken the fall and a kick cannot give it back. So: early is the safe way, and the only way when falling; late is as fast when flying flat, and quicker off the vine.
  - **A flat 1.5 BL/s, not a share of the speed.** Both were tried. With +15% the late player ended up 9% faster than the early one and its top swing speed rose from 17 to 20 BL/s, because a share grows with speed. A flat kick is worth most to a slow monkey and little to a fast one, so the two players travel at the same pace (12.6 and 12.7 BL/s) and the top speed does not move. The share is still on a slider, at 0.
  - A slow monkey has little to kick off with: the kick is never more than half the speed it has, so a monkey hanging still gets nothing.
  - A vine that snaps gives no kick.
  - The kick is a visible event: the somersault that was already drawn on a foot-grip let-go, a puff where the feet pushed off, and a thump.
  - Speed that would carry the next swing past the hard limit (86°) is still clipped at the next grab.

The scripted player that holds early and lets go as soon as it can keeps 91% of its speed at each grab and travels at about 12.6 BL/s; the one that holds late, the same. One that reacts up to 0.2 s late at each hold and each let-go keeps 87%, travels at about 5 BL/s, and lasts about 30 vines.

## 3. Failure by degrees

- **A fast, flat fall skips off the river** like a stone: at 6.5 BL/s or more sideways, the monkey bounces up about 2 BL and keeps 78% of its forward speed. Each skip costs speed, so they run out by themselves; a slow fall just sinks. A skip is a second chance, not a rescue: there has to be a vine long enough to grab on the way.
- **Grabbing low, the feet drag in the river** and the swing loses speed, with spray. It happens only near the tips of the lowest vines, which is where a skip usually lands you and where the gold fireflies are.
- **Vines reach low** (tips down to about 1 BL above the river), so a monkey that has lost height can still grab one.
- **The drag lasts for the first swing only.** After that the monkey tucks its feet up, so it can always work its way out. (Without this, a scripted player got stuck for ever under a low vine: the drag beat the push.)

### 3b. The rising river (fifth pass)

Nothing used to stop a player swinging on one vine for ever. Now the river is the clock, and there is no timer on screen.

- **It rises under a monkey that dawdles:** one that is past its first swing on a vine. It drops back (1.5 BL/s) as soon as the monkey lets go, and goes on dropping once it grabs a vine further on.
- **First it creeps, then it floods.** The creep is a warning: 0.1 BL/s, and it stops 0.4 BL up, which is short of sweeping a monkey off even the lowest grip there is. When the monkey has finished its fourth forward swing on the vine and is still there, the river floods at 1.5 BL/s. Water 0.6 BL over the middle of the body sweeps the monkey off and ends the run ("swept away!").
- **Why swings and not seconds.** A long, low grip swings slowly (2.7 s a swing) and is 0.1 BL from the water; a short, high one swings in 1.6 s and is 5 BL from it. Any rise measured in seconds that was fair to the low grip left the high grip dawdling for half a minute. Counting forward swings gives every grip the same allowance, in the terms the brief asked for: it punishes the fourth swing, not the second. A monkey that never lets go of the first vine is swept off after about 10 s.
- **A monkey still building its swing is owed one to leave on.** The flood also waits until the monkey has had two forward swings at full stretch. With the push as it is this changes nothing (a monkey hanging dead still has a full swing by its third forward swing). It is there so that turning the push down on its slider cannot make the river unfair.
- **The river does not slow a swing after the first.** The feet-drag rule is as it was (first swing only), measured from wherever the water now is. So a monkey in creeping water can always still leave.
- **Only getting further on resets it.** Grabbing the same vine again, or an earlier one, counts as one more swing spent. Otherwise letting go and grabbing the same vine would be a way to wait for ever.
- **A risen river is still water.** A fast flat fall skips off it where it stands, and a fall into it ends the run there.
- **Gold fireflies** hang 0.6 BL over the resting river, so the creep (0.4 BL) never covers them. A flood does, until the monkey moves on.
- **Rotten vines** do not stack with it: a rotten vine snaps on its second forward swing, two swings before a flood could start, and the creep cannot sweep anyone.
- **After a fall the river goes down again,** so the next run starts on a resting river.
- **On screen** the resting river line stays where it was (the camera pull-back is anchored to it); only the surface is drawn higher. Rising water is rougher, paler and white-edged, a flood throws spray, and there is a low swell that turns into a climbing roar. The first three times, a line of text says so ("the river is rising", then "GO!").

How it was checked: with the river on, every scripted player has exactly the results it has with the river off (same runs finished, same falls, none swept), including the patient ones that swing back on every vine and the one that grabs as low as it can. The same holds with the push turned down to 3, the push limit turned up to 88°, and the swing period at 2.4 s.

## 4. Vines, heights and a choice of route

- **Height.** About 45% of vines hang from a bough that droops out of the canopy, up to 2.4 BL down; the rest hang from the canopy itself. Vines are 3.2 to 6.4 BL long, shorter on a low bough so the tip stays about 1 BL above the river. So the line of tips goes up and down, and the monkey has to as well.
- **Gap.** Each gap falls between 3 BL and the widest a full swing can cross from the highest, shortest grip there is: about 3 to 9 BL in practice. Early gaps sit about 30% of the way from closest to widest, late gaps (after 40 vines) about 70%, with a wide random spread. A tip that hangs high above the vine before is hard to meet, so such a vine gets a shorter gap.
- **Two guarantees for every pair of vines:** the highest grip on the first can reach the second with a full swing, and so can the lowest (a long, low swing can fly under a vine that hangs close and high; the jungle checks for that and draws the vine again).
- **Extra vines.** Half of the gaps wider than 5 BL get an extra vine between, kept only if it meets both guarantees in both directions. They are a choice of route (take it, or fly past to the vine after) and something to grab on the way down.
- **Gold fireflies** hang under a quarter of the vines whose tips are low. Only a monkey holding near the tip swings through them, with its feet in the river. They are worth 10 points against 3, and 3 in the jar against 1. This is the low, rich line; the plain fireflies along the flight are the high, safe one.
- **Rotten vines, from vine 10:** one swing back, no more. It flashes on the second forward swing and snaps at the top of it. Never two in a row.
  - **Always the top of a forward swing** (fixed in the fifth pass). The rule used to count turns of the swing, so a monkey that took hold almost at a standstill, at the back of the swing, had the vine snap at the back. That dropped it onto the vine before, facing a stump and a gap twice as wide as any swing can cross: stuck for ever. A scripted patient player found it. It now counts forward swings.
- **A third guarantee for every pair of vines** (fifth pass): a monkey hanging by a foot kicks as it lets go, so its full swing can carry it too far. Some swing, up to a full one, must still get it to the next vine from the highest grip and from the lowest. The jungle already met this in every case tried (22,000 pairs over four sets of sliders), so the generator did not change; the test now checks it.
- Scripted players: the early, late and patient-early ones get through all 40 jungles tried, 120 vines each. Nobody gets stuck. See section 8.

## 5. Scoring

- **A grab scores the distance gained, times the multiplier.** Each grab in a row on a vine further on raises the streak: ×2 at 2, up to ×5 at 8. Swinging back to build speed, going back to an earlier vine, a skip, or a snapped vine ends it.
- **Fireflies** hang along a flight that really does reach the next vine. Each is worth 3 times the multiplier; a gold one 10 times. The dice are thrown for 60% of gaps; a set is laid only where such a flight exists, which comes to about 47% of gaps.
- **Two lines of fireflies** (fifth pass). The **high line** lies along a flight off a full, high swing: the patient player's flight. A player in flow lets go early and flat and flies under those arcs: the fast scripted player took 14% of the fireflies it passed. So for a monkey in flow the jungle lays most sets along the **fast line** instead: the flattest flight that gets from one vine to the next at the speed the monkey has really been leaving vines at.
  - The jungle grows about 40 BL ahead, so it uses the streak the monkey has when that stretch is made: no fast sets until 3 grabs in a row, then more, up to 80% of sets at 8 in a row (the top multiplier).
  - "The speed it has been leaving at" is a running average over the last few let-goes. A fixed speed would suit only one kind of player: at 10 BL/s a monkey drops 1.3 BL further over a 5 BL gap than at 13 BL/s, which is more than a firefly's reach.
  - A fast set suits a let-go at the flattest angle that reaches, or up to 6° later, so the sets are not all on one line.
  - Result: the fast player takes 54% of the fireflies it passes (66% of those on the fast line), about 0.35 a vine. The patient player takes 69%, about 0.33 a vine, as before: its own line is untouched because it is never in flow for long. In the page itself, where the scripted player can only act once a frame, the fast player took 53%.
  - The vines of a jungle never depend on how it is played: both dice are thrown whichever line is laid.
- **Best score** is kept on the device. The furthest distance reached is drawn in the jungle as a dotted yellow line.

## 5b. A reason to come back

- **The jar.** Every firefly caught goes in a jar that is kept on the device: 1 for a plain one, 3 for a gold one.
- **Missions,** one at a time, on a ladder of 14 and then for ever (travel further each time). Examples: grab 5 vines in one run, grab 4 in a row, skip off the river and then grab a vine, catch 2 gold fireflies. A mission pays fireflies into the jar the moment it is met, and the next one counts what the run has already done. The mission in hand shows on the title screen, at the top left during a run, and under the score after a fall.
- **Colours.** The jar buys colours for the monkey's hands and feet: four sets at 60, 120, 200 and 300 fireflies. The ✦ button (between runs only, so it cannot be hit by mistake) opens the jar.
- A scripted run of 26 vines put 75 in the jar, so the first set comes after one or two decent runs.

Why colours and not power-ups: anything that changes the swing would have to be balanced against the jungle's guarantees, and the brief rules out jetpack-style boosts. Upgrades that stay inside the physics (a stronger push, one more skip) are the next thing to try if colours are not reason enough.

## 6. The screen

**Always landscape, 9.5 BL tall, about 20 BL across on a phone. The held vine sits 24% in from the left, the zoom is fixed, the camera never moves vertically.**

- A phone held upright, or locked to portrait, gets the picture turned a quarter, so the player only has to turn the phone on its side (top to the left).
- **The camera pulls back with speed,** up to 22% further out once the jungle is going by at about 13 BL/s, and eases in again when it slows. The river stays where it is on screen; the canopy grows.
- **Let go from a foot grip, the monkey turns a somersault** on its way out. It is drawn only: the rules never see it.
- A held vine is drawn taut from the branch to the gripping limb, with the rest hanging slack below.
- With the thumb up in flight, the limb that would grab right now is ringed.
- The river's surface is drawn where the rules say it is (see 3b). The line it rests at never moves on screen.
- Speed shows in the scenery (tree trunks and foreground leaves sliding at different rates, streaks of air) and in a ribbon behind the monkey that grows with its real speed.
- One-word prompts (HOLD, hold…, LET GO!, HOLD!) for the first five grabs of a first visit.

## 7. Tech stack

**Plain JavaScript modules and one HTML canvas. No build step, no dependencies.**

- `src/sim.js` is the whole rule set with no browser code, so the same file runs in the page and under `node --test`.
- `src/meta.js` holds what lasts between runs (jar, missions, colours), also with no browser code.
- `src/render.js` only draws; `src/sfx.js` synthesises every sound; `src/tune.js` is the slider panel.
- `serve.mjs` is a small static server that prints the address for a phone.

## 8. Scripted players

`npm run bot` plays the game with scripted players (`tools/bot.mjs`) and is the only way some faults have ever been found. It must end with "nobody stuck".

| Player | What it does |
| --- | --- |
| `early` | Holds the moment a limb can reach. |
| `late` | Holds once the body has passed the vine: a foot grabs. |
| `low` | Holds at the last moment a limb still reaches: as far down the vine as it can. |
| `sloppy` | Up to 0.2 s late at every hold and every let-go. The nearest thing to a person. |
| eager / patient | Eager lets go as soon as the flight would reach. Patient swings back until its swing is full first (but leaves a rotten vine at once). |
| never lets go | Holds the first vine for ever. The river must end that run. |

A run ends by finishing 120 vines, by a fall (it says which: `fell`, `snap` or `swept`), or it is **stuck**: a minute on one vine. Stuck must never happen. The table's last lines give the kick's numbers: the speed carried through a vine on flat and on falling approaches.

In the fifth pass the patient players were added to the 40-jungle table (they found the rotten-vine trap above), and the patient player was taught not to wait on a rotten vine: before that it died on them by its own stubbornness, which hid everything else.

## Open questions for the next playtest

- **Is the top speed too fast for a thumb?** At about 12 BL/s a vine goes by every half second. "Push stops at this swing" lowers the top speed; "game speed" slows everything. The kick was chosen so as not to raise it.
- **Is the late grab now a choice you can feel?** The numbers say late equals early when flying flat and loses when falling. Whether a thumb can tell a flat approach from a falling one in time is for a person to say. If the kick feels weak, turn up "kick off a foot grip"; if late now always feels better, turn it down.
- **Does the river read as a clock?** Look for: do you notice the creep before the flood, does the flood feel like your own fault, and is four forward swings too kind or too mean ("forward swings on one vine before the river floods").
- **Do the fast-line fireflies pull you along,** or do they just get collected by accident? And do the high arcs still tempt a player in flow to slow down for them?
- **Does the monkey still live too high on the screen?** Low boughs and gold fireflies pull it down, but swings still throw it upwards.
- **Are colours reason enough to replay?** See 5b for what would come next.
- **Do the extra vines read as a choice,** or just as clutter? "Wide gaps with an extra vine between" turns them down or off.

## Art

- `assets/bg-jungle.jpg`: backdrop by GPT-6.2 Sol, tiled by mirroring. It is a portrait picture; the wide screen shows a band through its middle.
- `assets/canopy.png` and `assets/icon-*.png`: by GPT-6.2 Astra.
- The monkey (a Japanese macaque, at the owner's request), vines, fireflies, tree trunks, river and effects are drawn by code.

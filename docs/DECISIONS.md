# Funky Monkey: creative decisions

Decisions made while building the prototype, each with its reason. This file describes the game as built. `docs/BRIEF.md` is the brief for the next round of work; the original design brief, now superseded, is `docs/archive/BRIEF-2026-11-25-first-build.md`. Every number here is on a slider behind the gear button, so "starting value" means just that.

There have been ten passes:

1. **2026-11-25/26, first build.** Portrait, one kind of vine, a timed four-limb catch, score by distance.
2. **2026-11-26, second pass,** after the owner played the first build. Landscape, varied vines, coloured vines, a flow speed-up. The owner's verdict: Benji Bananas is far more fun.
3. **2026-11-26, third pass.** The core was rebuilt around what makes that kind of game fun (see below).
4. **2026-11-26, fourth pass,** the rest of that plan: vines at different heights with a choice of route, a camera that pulls back with speed, and a reason to replay (missions, a firefly jar, colours to buy). The owner's verdict on seeing it: "this looks way better".
5. **2026-11-26, fifth pass,** items 1 to 3 of `docs/BRIEF.md`: a kick off a foot grip, fireflies along the fast line, and a river that rises under a monkey that dawdles.
6. **2026-11-26, sixth pass,** steps A and B of `docs/BRIEF-2-vertical.md`: a jungle with height and a camera that follows the monkey up (section 4b and section 6), and the two-vine stretch (section 2b). This file describes the game after it. Steps C (upper storeys) and D (tricks) are not built.
7. **2026-11-26, seventh pass,** at the owner's request: a monkey with arms and legs that works the swing with its body, and a prettier jungle (the last part of section 6). Only the drawing changed: no rule, no number.

8. **2026-12-03, eighth pass,** after the owner played the game against Benji Bananas. The owner's verdict: that game's vines "give more option to swing, because they start already moved to the left", it is "more vertically built with more variety on the vines", and here "grabbing in between doesn't help anything" and is "almost impossible to do". So: vines tied back towards the monkey (section 4), a catapult in place of the two-vine stretch (section 2b), a storey above with high roads and lianas (section 4b), and springy vines. The owner played it and had it merged on 2026-12-04.
9. **2026-12-04, ninth pass,** on the owner's two remarks after playing the eighth: "the catapult requires a lot of reflex, it would be nice if it allowed a moment to gather yourself, and then find the right timing", and "water just starts raising all of the sudden. Some sound cue would help to understand it's about to happen". So: a catapult that holds the monkey until it lets go (section 2b), and a river that counts the swings out loud (section 3b). The owner played it ("it's better") and had it merged on 2026-12-04.
10. **2026-12-04, tenth pass,** on the owner's next remark: "one more, similar issue with the wavy vine - impossible to take advantage of". So: a springy vine that holds the monkey, bounces it higher each time, and throws it on (section 2b). This file describes the game after it. It is on the branch `agent/springy-vine-holds`, not on `main`, until the owner has played it.

No person has played the tenth pass yet. The rules were checked with scripted players (`npm run bot`, see section 8) and by driving the page in a headless browser.

The first nine passes are on `main`.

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

- A catapult or a springy vine is taken with hands and feet at once (section 2b).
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

## 2b. The catapult and the springy vine (eighth pass)

**The two-vine stretch of the sixth pass is gone.** It asked the player to let a vine go by with the thumb up and hold within about a tenth of a second, and it gave back only the speed it was brought, turned upwards, into a storey with nothing in it. The owner found it impossible to do and worth nothing. Its physics is kept; what it is attached to has changed.

### The catapult

- **What it is.** Two golden vines hung 2 BL apart and drawn back to one knot, 4.4 BL below where they hang from and 1.6 BL behind the nearer one. Both are stretched already. A thread holds the knot to a root in the river.
- **How it is taken.** Fly in with the thumb down: any limb that reaches either vine within 2.2 BL of the knot (`slingHold`) takes both. So the window is that of an ordinary grab.
- **It holds the monkey until the monkey lets go** (ninth pass). In the eighth pass the grab sprang it at once, and the throw had to be let go of within a third of a second, or the vines yanked the monkey back. The owner found that all reflex. Now:
  - **The knot is tied down,** so it takes up the speed the monkey brought, and draws the monkey in to hang by the knot wherever it took hold. That is the moment to gather yourself.
  - **There the monkey rocks,** drawing the vines further and letting them back: between 70% and all of their full stretch, once every 1.6 s (`slingRock`). The vines warm from green to hot orange with the draw, the dotted line shows the throw it would give now, and the camera rises 3.5 BL to show where that goes.
  - **The top of the draw rings.** From 94% drawn the catapult is ready: a ring, a bright dotted line, LET GO!. That lasts 0.47 s, and comes round again 1.6 s later.
  - **Letting go cuts the thread.** The vines throw the monkey and it flies when they are slack, by itself: one let-go, not two. The throw is drawn as far as the draw shown and rung at that moment. It lasts 0.6 s at most: vines too weak to go slack by then (the sliders turned right down) let the monkey go with the speed it has, so a let-go always ends in flight.
  - **What it throws depends only on how far it is drawn,** because every monkey is thrown from the same place by the knot. At the top of the draw: about 21 BL/s, 56° up, rising 6.4 BL, through the canopy onto its high road. Let go at once, barely drawn: a hop of 9 BL/s forward that tops out at the canopy line and comes down in the first storey.
  - **The river is its clock.** A monkey that never lets go is thrown nowhere: the river counts its swings (one for every 1.7 s), warns, floods and takes it. The old way out, hanging on until the bounce died, is gone, since nothing bounces.
- **It stores the speed a monkey at rest gets** (`slingPower`, 23 BL/s). The speed the monkey brings no longer adds to the throw: the knot has taken it. This is a jolt like any grab's, and it is why the power went up from 19.
- **Afterwards** its two vines hang straight and are two ordinary vines. The jungle goes on from the further one, with the usual promises.
- **Where.** On the way the monkey has to go, about every 14 vines (`slingEvery`), from the sixth vine on, never next to a rotten vine. A catapult that the vine before cannot reach fairly is left out. So is one whose throw starts no high road (section 4b): with its power turned right down, or the roads turned off, there are no catapults.
- **Its other numbers** (how far apart its vines hang, where the knot is, how far the rocking draws it) are fixed shapes, kept with the jungle's other shapes at the top of `src/sim.js`, not on sliders.
- **Why this is still real momentum.** The speed is stored in vines that are visibly drawn tight, and given by a visible event, as the rules of the first brief ask. It is the same idea as a vine tied back (section 4), with a spring in place of height.
- **The shape was chosen by measuring the throw.** Thrown from rest, a knot almost under the nearer vine throws at 73° up, with 5 BL/s forward: a monkey that arrives upstairs nearly standing. With the knot 1.6 BL behind it the throw is at 56°, with 12 BL/s forward.

### The springy vine

- **What it was** (eighth pass): a coil that hung straight and was a spring while held. A monkey that fell onto it was thrown back up, if it let go in the instant the vine went slack; a monkey flying flat was slowed. The owner found it "impossible to take advantage of".
- **What it is now** (tenth pass): the catapult's little sister. A pale blue-green coil, tied back 36 to 44°, hung as an extra vine in a wide gap (half of the extras, `bungeeRate`, from the eighth vine on): never on the way a monkey has to go.
  - **It holds the monkey until the monkey lets go.** Taken anywhere along it, with the thumb down, it takes up the speed brought and draws the monkey in to hang near its end.
  - **There the monkey bounces, and each bounce draws the vine further:** 60% of its full stretch, then 80%, then all of it, one bounce every 1.2 s (`bungeeRock`). The top of each bounce rings, a note higher each time, for about a third of a second.
  - **Letting go throws the monkey the way the vine leans,** forward and up, and it flies by itself. On the first ring: a hop of about 3.5 BL at 10 BL/s. On the second: 6.6 BL. On the third: about 11 BL at 16 BL/s (`bungeePower`, 17 BL/s). So waiting buys distance, and the river is counting: its first knock comes just after the second ring (1.7 s against 1.6).
  - **Fireflies lie along the highest throw,** four of them, so the vine shows what it is worth.
  - **Afterwards** it hangs straight and is an ordinary vine.
- **Where it may hang.** Only its end needs room between its neighbours (1.6 BL each side), like a liana's: the rest of it reaches over the vines beyond. It is promised that the vine before can get to it. It is not left by swinging, so nothing is promised about leaving it but the throw.
- **It counts for distance from where its end hung,** like a liana, because where it hangs from can be beyond the next vine. So the vine a throw lands on is further on: it scores and keeps the row of grabs going. (The independent review found the first build counting it from where it hangs from, which made that next grab a step back.)
- **The flood can always take a monkey it holds.** A short springy vine holds the monkey higher than the river, which stops 1 BL under the canopy, can get deep over. There, as deep as the river can get counts.
- **The power sliders tell on a hold in progress,** for both kinds: the draw is read from them at every step.
- **It is the catapult's rule with one vine:** the same holding, the same ring, the same single let-go, the same clock. A player who has learnt one has learnt the other. What differs is what waiting buys: the catapult's throw is the same at every ring, the springy vine's grows.

### What both share

- **Two holds and a seat.** The lead hand and the last foot each take hold: on a catapult one vine each, on a springy vine both on the one. The monkey hangs at one place, wherever it took hold. Each hold is a spring from where its vine hangs to its grip (`stretchPeriod`, 0.4 s; a springy vine held twice pulls as one vine), and does nothing until the monkey lets go.
- **The throw** runs on those springs with the swing's gravity until they are slack, 0.6 s at most, and adds the push (`flingPush`, 1.5 BL/s). What it gives depends only on how far the hold was drawn.
- **The river's clock** counts one swing for every swing period (1.7 s) the monkey is held, warns and floods: a monkey that never lets go is taken (tested for both).
- A hold scores, and counts against the river, as a grab of the vine (of a catapult, the further one).
- **Gone with the tenth pass:** the free bounce on a vine held as a spring, the drag that brought it to rest (`stretchDrag`), and the monkey left hanging when it had. Nothing uses them now.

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

**The river counts the swings out loud** (ninth pass). The owner found that the water "just starts raising all of the sudden". Each forward swing a dawdling monkey finishes, short of the one that floods, is now a warning: one knock after the first swing, two after the second, three after the third, each set higher and louder, and the last with a swell of water under it. Then the flood. The creep's own sound also has a band a phone's small speaker can play; before, it was a 75 Hz swell that one cannot. A monkey held in a catapult hears the same count, one knock for every 1.7 s. So does one that spends its swings by letting go and grabbing the same vine again.

How it was checked (fifth pass): with the river on, every scripted player has exactly the results it has with the river off (same runs finished, same falls, none swept), including the patient ones that swing back on every vine and the one that grabs as low as it can. The same holds with the push turned down to 3, the push limit turned up to 88°, and the swing period at 2.4 s.

## 4. Vines, heights and a choice of route

- **Most vines are tied back towards the monkey** (eighth pass): 70% of them (`leanRate`), by 12 to 38° (`leanMax`). A thin thread holds the vine's end up in the leaves; a grab snaps it, and from then on the vine hangs straight.
  - **What it gives.** The monkey becomes a pendulum where it is, as ever, and that is now far behind where the vine hangs from. The swing starts high, and gravity turns the height into speed. A monkey arriving at 5 BL/s on a vine that hangs straight swings to 32° and can cross 3.5 BL; on one tied back 25° it swings to 52° and can cross 6.5 BL (arithmetic). A fast monkey gains little, because its swing is already near the limit.
  - **What it costs: let go on the way up.** A monkey that lets go lower than it took hold trades height for speed. On straight vines the scripted player that let go 14° round the swing, the moment a flat flight would reach, was the fastest (12.6 BL/s). On tied-back vines it sinks to the ends of the vines within ten grabs and falls: 4 runs of 20 finished. Let go 29° round or later it finishes them all. The title screen and the LET GO! prompt now say "on the way up".
  - **A gap is measured to the free end of the vine,** which is what a flight has to get over: a flight that passes over the end meets the vine, whichever way it leans. A tied-back vine's end hangs higher than its length, so it gets a shorter gap by the same rule as before.
  - **The fast fireflies follow the monkey's own flight** now: its grip, its let-go and its speed, each a running average. They used to lie along the flattest flight that reaches, which is the flight that sinks.
  - **A few lean away** (8%, `awayRate`, from vine 14, by 10 to 22°): the hard ones. A grab starts past the vine and only flicks up.
- **Height.** About 45% of vines hang from a bough that droops out of the canopy, up to 2.4 BL down; the rest hang from the canopy itself. Vines are 3.2 to 6.4 BL long, shorter on a low bough so the tip stays about 1 BL above the river. So the line of tips goes up and down, and the monkey has to as well.
- **Gap.** Each gap falls between 3 BL and the widest a full swing can cross from the highest, shortest grip there is: about 3 to 9 BL in practice. Early gaps sit about 30% of the way from closest to widest, late gaps (after 40 vines) about 70%, with a wide random spread. A tip that hangs high above the vine before is hard to meet, so such a vine gets a shorter gap.
- **Two guarantees for every pair of vines:** the highest grip on the first can reach the second with a full swing, and so can the lowest (a long, low swing can fly under a vine that hangs close and high; the jungle checks for that and draws the vine again).
- **Extra vines.** Three quarters of the gaps wider than 4 BL (to the next vine's end) get an extra vine between. An ordinary one is kept only if it meets both guarantees in both directions. Few pass: about one gap in 25. Some extras are springy vines or lianas (sections 2b and 4b): those need room only for their ends, in gaps from 3.2 BL, and only the way to them is checked. They are a choice of route (take it, or fly past to the vine after) and something to grab on the way down.
- **Gold fireflies** hang under a quarter of the vines whose tips are low. Only a monkey holding near the tip swings through them, with its feet in the river. They are worth 10 points against 3, and 3 in the jar against 1. This is the low, rich line; the plain fireflies along the flight are the high, safe one.
- **Rotten vines, from vine 10:** one swing back, no more. It flashes on the second forward swing and snaps at the top of it. Never two in a row.
  - **Always the top of a forward swing** (fixed in the fifth pass). The rule used to count turns of the swing, so a monkey that took hold almost at a standstill, at the back of the swing, had the vine snap at the back. That dropped it onto the vine before, facing a stump and a gap twice as wide as any swing can cross: stuck for ever. A scripted patient player found it. It now counts forward swings.
- **A third guarantee for every pair of vines** (fifth pass): a monkey hanging by a foot kicks as it lets go, so its full swing can carry it too far. Some swing, up to a full one, must still get it to the next vine from the highest grip and from the lowest. The jungle already met this in every case tried (22,000 pairs over four sets of sliders), so the generator did not change; the test now checks it.
- **The last resort** (eighth pass). A vine that fails the guarantees is drawn again, up to seven times; the eighth hangs straight and as low as a vine can. That one used to be taken unchecked. It now takes the gap nearest the one wanted that both grips can cross. With several sliders at their far ends at once there may be none, and then the gap wanted stands: the guarantees are promised for the sliders' usual ranges, not for every corner of them.
- **A bough never droops so low** that the shortest vine (2.8 BL) would reach the river from it. With the river slider at 6 it used to.
- Scripted players: nobody gets stuck. See section 8 for how each fares.

## 4b. The storey above (eighth pass)

- **Leaf layers hang a storey apart** (`STOREY`, 9 BL): the canopy at y = 0, then 9 and 18 BL above it. **Nothing above the first storey is solid, and nothing there is promised.** The first storey's promises are the only ones, and letting go anywhere above leads back down to it.
- **High roads.** A run of 2 to 5 vines (`roadLen`) hung from the leaf layer above the canopy, or from boughs up to 4.5 BL under it, all tied back. Each vine is hung where the flight off the one before comes down: the jungle works that flight out (one forward swing, let go 10° before its top) and hangs the next vine with its end 1 to 1.8 BL under it.
  - A road starts at every catapult, and at a liana. At a catapult three throws are worked out: let go at the top of the draw, at the edge of it (94%), and between. The first vine of the road must suit all three, so a let-go anywhere in the ring's half second reaches it; where no vine does, there is no catapult.
  - Since the ninth pass every monkey is thrown from the same place, so how it took the catapult no longer changes the throw. (In the eighth pass it did, and the independent review found an approach that missed the road at every moment of letting go.) A throw let go of before the ring is weaker, and can still miss.
  - **Its gaps suit that one flight, not every flight,** and it ends in the air. So a monkey up there comes down sooner or later. This is the brief's "sparser, and no promise of a next vine".
  - **The last vine of a road hangs low,** from a long bough, so the fall from the end of the road is a short one.
  - Fireflies lie all along the way: up to five on each flight, against three below.
- **Lianas.** A vine 13.7 to 14 BL long from the leaf layer above, tied back 24 to 31° so that its end hangs 3 to 3.5 BL under the canopy, in the first storey. It is an extra vine: never on the way a monkey has to go. Taken by its end it carries the monkey about 17 BL in one swing, 1.5 BL clear of the river, and lets it go near the canopy line, where the first vine of a road hangs.
  - **It does not throw the monkey a storey up by itself.** A vine can only be tied back as far as its end still hangs in reach, and that is not far enough: the first swing tops out about level with the canopy. Only the catapult throws higher.
- **A grab up there scores double.**
- **The river cannot reach a vine of the storey above,** and does not rise under one. What ends a wait up there is the monkey's grip: after as many forward swings as the river allows below (four), and two full ones to leave on, it slips at the top of the swing and falls. This is the answer the sixth pass left open.
  - Water that has already risen is still water. A monkey that dawdled below and then takes a liana low down, while the river is still dropping back, can be swept off it.
- **Coming down is the risk.** A monkey that misses a road falls 7 BL or more and crosses the first storey fast. See section 8 for what that costs a player who reacts late.
- **Tried and taken out: a brake of leaves.** Slowing a fall through the canopy to 7 BL/s spoiled the planned flights that cross the canopy line on their way to a low road vine: the early player finished 25 runs of 40, down from 39.
- The debug tall vines of the sixth pass are gone, with their slider.
- **Under the bonnet,** the storey above has dice of its own, and its vines are numbered apart. The scripted players and the hints of the first storey (`vinesAhead`) leave them out; `reachesNext` counts them.

## 5. Scoring

- **A grab in the storey above scores double** (eighth pass). A liana counts from where its end hangs, not from where it hangs from.
- **A grab scores the distance gained, times the multiplier.** Each grab in a row on a vine further on raises the streak: ×2 at 2, up to ×5 at 8. Swinging back to build speed, going back to an earlier vine, a skip, or a snapped vine ends it.
- **Fireflies** hang along a flight that really does reach the next vine. Each is worth 3 times the multiplier; a gold one 10 times. The dice are thrown for 60% of gaps; a set is laid only where such a flight exists, which comes to about 47% of gaps.
- **Two lines of fireflies** (fifth pass). The **high line** lies along a flight off a full, high swing: the patient player's flight. A player in flow lets go early and flat and flies under those arcs: the fast scripted player took 14% of the fireflies it passed. So for a monkey in flow the jungle lays most sets along the **fast line** instead: since the eighth pass, the flight the monkey has really been making (as far down the vine as it has been taking hold, let go as far round the swing as it has been letting go, at the speed it has been leaving at).
  - The jungle grows about 40 BL ahead, so it uses the streak the monkey has when that stretch is made: no fast sets until 3 grabs in a row, then more, up to 80% of sets at 8 in a row (the top multiplier).
  - "The speed it has been leaving at" is a running average over the last few let-goes. A fixed speed would suit only one kind of player: at 10 BL/s a monkey drops 1.3 BL further over a 5 BL gap than at 13 BL/s, which is more than a firefly's reach.
  - A fast set suits a let-go within 2° of the monkey's habit, so the sets are not all on one line. If that flight misses the next vine, the set is laid for the nearest let-go within 12° that gets there. (Until the eighth pass it was the flattest let-go that reaches, or up to 6° later: on tied-back vines that is the flight that sinks.)
  - Result, in the fifth pass: the fast player took 54% of the fireflies it passed (66% of those on the fast line), the patient player 69%. Section 8 has the eighth pass's numbers.
  - The vines of a jungle never depend on how it is played: both dice are thrown whichever line is laid.
- **Best score** is kept on the device. The furthest distance reached is drawn in the jungle as a dotted yellow line.

## 5b. A reason to come back

- **The jar.** Every firefly caught goes in a jar that is kept on the device: 1 for a plain one, 3 for a gold one.
- **Missions,** one at a time, on a ladder of 17 and then for ever. The three of the eighth pass are on the end of the ladder, because a saved place on it is a number: a save from the ladder of 14 keeps its place, and one that had gone past its end gets the new three and then goes on from the distance it had reached (travel further each time). Examples: grab 5 vines in one run, grab 4 in a row, skip off the river and then grab a vine, be thrown by a catapult, grab 3 vines above the canopy, catch 2 gold fireflies. A mission pays fireflies into the jar the moment it is met, and the next one counts what the run has already done. The mission in hand shows on the title screen, at the top left during a run, and under the score after a fall.
- **Colours.** The jar buys colours for the monkey's hands and feet: four sets at 60, 120, 200 and 300 fireflies. The ✦ button (between runs only, so it cannot be hit by mistake) opens the jar.
- A scripted run of 26 vines put 75 in the jar, so the first set comes after one or two decent runs.

Why colours and not power-ups: anything that changes the swing would have to be balanced against the jungle's guarantees, and the brief rules out jetpack-style boosts. Upgrades that stay inside the physics (a stronger push, one more skip) are the next thing to try if colours are not reason enough.

## 6. The screen

**Always landscape, 9.5 BL tall, about 20 BL across on a phone. The held vine sits 24% in from the left and the zoom is fixed. In the first storey the camera stays level; above it, the camera follows the monkey up.**

- A phone held upright, or locked to portrait, gets the picture turned a quarter, so the player only has to turn the phone on its side (top to the left). The owner said on 2026-11-26 that the game is landscape only, so the turned picture is kept but no longer checked. (It was checked once in the sixth pass, and worked.)
- **The camera pulls back with speed,** up to 22% further out once the jungle is going by at about 13 BL/s, and eases in again when it slows. The river stays where it is on screen; the canopy grows.
- **Let go from a foot grip, the monkey turns a somersault** on its way out. It is drawn only: the rules never see it.
- A held vine is drawn taut from the branch to the gripping limb, with the rest hanging slack below.
- With the thumb up in flight, the limb that would grab right now is ringed.
- The river's surface is drawn where the rules say it is (see 3b). The line it rests at never moves on screen.
- Speed shows in the scenery (tree trunks and foreground leaves sliding at different rates, streaks of air) and in a ribbon behind the monkey that grows with its real speed.
- One-word prompts (HOLD, hold…, LET GO!, HOLD!) for the first five grabs of a first visit.

### The camera's rise (sixth pass)

- **Still in the first storey.** While the monkey is below the canopy line (y = 0) the camera does not move up or down, so ordinary play looks as it did. Checked in the page: level for every frame of an ordinary run.
- **Above the canopy line it follows.** Over the first 3 BL the camera goes from still to following fully. High up, the monkey rides 42% of the way down the screen.
  - It looks ahead by 0.2 s of the monkey's vertical speed: up to 3 BL upwards when rising, 2.5 BL downwards when falling.
  - That speed is smoothed first, so a grab does not jerk the view.
  - High up, the monkey can move 1 BL before the camera stirs, so a swing on a short grip does not bob the screen.
  - Falling, the camera heads for home 0.3 s before the monkey gets there, so the river is back in view in time. As the monkey passes 1 BL under the canopy the camera is on average 0.8 BL short of home; without this it was 1.9.
- **The monkey is never let off the screen.** A monkey rising fast is given room above it (1 BL, and 0.12 s of its rise more). Whatever else, it is kept 0.5 BL from the top, 1.5 BL from the bottom while the camera is up, and 1.5 BL from either side.
  - The side rule also mends an older fault: a far swing back on a long first-storey vine carried the monkey off the left edge.
  - On a vine whose swing is wider than any first-storey swing (7.5 BL to a side), the camera goes with the monkey.
- **The pull-back at speed** still zooms about the line the river rests at on screen, whether or not the river is in view.
- **How it was tuned and checked.** A scripted climber played the debug jungle against the camera rule, without the page. With the first numbers the monkey spent a ninth of its time pinned to the top edge on fast rises; with these it is between 30% and 60% of the way down the screen most of the time. Then in the page at 844×390: a 32 s run with climbs to 13.8 BL above the canopy and back, 1,805 frames, the monkey on screen in every one.
- **Whether it makes a player seasick, nobody can say yet.** On the giant vine the monkey goes 15 BL up and down every 2.3 s, and the camera has to go with it. The camera is quickest, about 40 BL/s for a moment, when the monkey starts to fall and the view heads for home ahead of it. The numbers are at the top of `src/render.js`.

### The scenery, now that it slides up and down

- **The backdrop** is one tall picture, drawn 2.25 screens high: undergrowth, trunks, a middle canopy, treetops and sky. The first storey shows its trunks. It slides down at about a third of the camera's rise, so its top is in view when the camera is as high as it goes.
- **Each leaf layer** is drawn as a band of leaves with leaves on both edges. The monkey is drawn in front of it and flies through.
- **The rows of trunks and the dark foreground leaves** drop away at their own pace as the camera rises: the nearer, the faster. The river is drawn where it is, and leaves the screen.
- **A bough** droops from the leaf layer above its vine's anchor.

### The eighth pass on screen

- **A vine that is tied back** hangs at its lean, with a thin pale thread from its end up into the leaves. A grab snaps the thread with a few sparks and a tick.
- **A catapult** is golden: two vines down to a knot that quivers, and a thread from the knot to the river. While it holds the monkey the thread is still there; letting go snaps it, says CATAPULT! and shakes the screen a little.
- **A springy vine** is a pale blue-green coil, tied back like the others. Held, it warms with each bounce like a catapult's vines; its ring climbs a note a bounce; letting go says "boing!".
- **Held with hands and feet,** both vines run taut to the limbs and change colour with how hard they pull, from green through yellow to hot orange. The dotted line shows the flight the monkey would take if it let go now: dim while the vines still pull, bright once they throw it.
- **It explains itself** until a catapult has thrown the player a few times: a line under the knot ("catapult: fly in holding"), then "hold… wait for the ring", then LET GO! at the top of the draw. A springy vine says the same its first few times. The title screen says "a golden pair or a pale coil holds you: let go when it rings".
- **A slip** off a vine upstairs says "slipped!".
- In the page at 844×390, a scripted player ran 70 s with no errors. The monkey was off the screen for 2 frames of 2,650, as a catapult threw it.

### The monkey and the look of the jungle (seventh pass)

The owner asked for arms in place of the four coloured dots, for a monkey that puts its body into the swing, and for a look at what else could be prettier.

- **Arms and legs, with a hand or foot at the end of each.** Every limb has an elbow or a knee and a dark line round it. The hands and feet carry the two colours the jar buys, where the dots were. An open hand shows fingers; a hand or foot that holds a vine is a fist. The limb that would grab is still ringed, and drawn a little bigger.
- **The hands and feet are still exactly where the rules have them.** In flight the four pass a vine in a row, so the body rides 0.3 BL above that row and each limb reaches down to its place in it. The near arm reaches out ahead and the far leg trails; the two in the middle are tucked.
- **Hanging, the monkey works the swing with its whole body,** as a child does on a swing. Going forward it throws its legs ahead, and as the swing rises in front it reaches for the next vine with its free hand. At the back it arches, legs behind. On the way back it tucks its legs up. The free arm swings against the legs, as a runner's does. Held by a foot it hangs head-down and its arms do what the legs did.
  - How far it throws itself follows the real swing: where the vine is and how fast it turns. A small swing moves the body a little, a full one a lot.
  - It is drawn only. The body's middle stays within about 0.1 BL of where the rules have it, and the grip is where the vine is held.
- **The head is smaller than it was** (0.33 BL from its middle to the edge of its fur, from 0.40), and sits a little forward of the neck while the monkey hangs. Before, the head hid the whole arm that held the vine, which is why only a dot showed.
- **Its face says a little more:** a grin with a tongue in flight, wide eyes when falling fast, a blink now and then, and it is turned slightly the way the monkey is going.
- **Fireflies glow.** Each has a soft light that breathes and a bright heart; a gold one twinkles. The glow is painted once and stamped, so it costs one small picture a firefly.
- **Vines carry pointed leaves** in two greens that grow down and outwards, and end in a pair of leaves. The leaves of boughs and the leaves a grab shakes loose are the same shape.
- **Light slants down through the canopy** in a few pale shafts far behind the vines. They drift by slowly.
- **The river has a line of light along its edge** at rest (it was drawn only when rising), and **the monkey casts a shadow on the water** that tightens and darkens as it comes down, so its height can be read at a glance.
- **The lower corners of the screen are a little darker.** That is a layer of the page (`#shade` in `index.html`), not of the canvas, because a full-screen picture drawn every frame was the one costly addition. It stays clear of the top, where the score and the jar are.
- **Left out on purpose:** drifting specks of pollen in the light. They would look like fireflies, which are worth points.
- **Cost.** Timed in a headless browser at a phone's pixel count (2532×1170), a frame takes within a tenth of what it took before. That browser draws without a graphics chip, so it says nothing certain about a phone: see the open questions.

## 7. Tech stack

**Plain JavaScript modules and one HTML canvas. No build step, no dependencies.**

- `src/sim.js` is the whole rule set with no browser code, so the same file runs in the page and under `node --test`.
- `src/meta.js` holds what lasts between runs (jar, missions, colours), also with no browser code.
- `src/render.js` only draws; `src/monkey.js` is the monkey's pose on a vine and its picture; `src/sfx.js` synthesises every sound; `src/tune.js` is the slider panel.
- `serve.mjs` is a small static server that prints the address for a phone.

## 8. Scripted players

`npm run bot` plays the game with scripted players (`tools/bot.mjs`) and is the only way some faults have ever been found. It must end with "nobody stuck".

| Player | What it does |
| --- | --- |
| `early` | Holds the moment a limb can reach. |
| `late` | Holds once the body has passed the place on the vine a limb would take: a foot grabs. |
| `low` | Holds at the last moment a limb still reaches: as far down the vine as it can. |
| `sloppy` | Up to 0.2 s late at every hold and every let-go. Falling faster than 9 BL/s it holds without waiting for a vine, as a person does. The nearest thing to a person. |
| eager / patient | Eager lets go once the flight would reach a vine ahead, no sooner than 29° round the swing (`rise`). Patient swings back until its swing is full first (but leaves a rotten vine at once). |
| stays down | Aims at no vine of the storey above and takes none on purpose. |
| never lets go | Holds the first vine for ever. The river must end that run. |

A run ends by finishing 120 vines, by a fall (`fell`, `fell from above`, `snap` or `swept`), or it is **stuck**: a minute on one vine. Stuck must never happen.

**Held in a catapult,** a player lets go at the top of the draw (the sloppy one up to 0.2 s after it rings). One that stays down lets go as soon as a throw would reach a first-storey vine. **On a springy vine,** a player lets go at the top of a bounce whose throw would reach a vine ahead. Any player lets go after 4 s whatever the throw.

**Two habits changed in the eighth pass,** and the numbers before it are not comparable:

- The eager player used to let go 14° round the swing. On tied-back vines that sinks (section 4), so it lets go at 29° or later.
- The sloppy player used to wait for a vine to come into reach even while falling. It now holds when falling fast.

**What each part of the eighth and ninth passes does to the same players** (40 jungles of 120 vines; the sloppy player over 120 jungles):

| Player | Straight vines, nothing new | Tied-back vines only | Everything, eighth pass | Everything, ninth pass |
| --- | --- | --- | --- | --- |
| early | 7.8 BL/s | 9.7 BL/s | 10.4 BL/s, 39 of 40 finished, 39% of the time above the canopy | 10.9 BL/s, 37 finished, 43% above |
| late | 4.5 BL/s | 9.4 BL/s | 8.5 BL/s, 39 finished, 27% above | 10.9 BL/s, 36 finished, 47% above |
| low | 3.8 BL/s | 6.7 BL/s | 8.6 BL/s, 33 finished, 30% above | 9.5 BL/s, 38 finished, 40% above |
| early, patient | 2.6 BL/s | 3.9 BL/s | 3.9 BL/s, 38 finished, 21% above | 4.3 BL/s, 40 finished, 26% above |
| sloppy | 45 grabs, 5.1 BL/s, score 774 | 57 grabs, 7.5 BL/s, score 1,917 | 42 grabs, 7.4 BL/s, score 2,167 | 48 grabs, 8.5 BL/s, score 3,618 |

- **Nobody is stuck,** and the player who never lets go is swept off after 10.4 s.
- **Tied-back vines help every player,** and most the ones who are late or low.
- **The catapult that holds the monkey is kinder to every player than the one that had to be caught.** The late-reacting player starts 5 high roads a run where it started 3, and loses a sixth of its run to the storey above (57 grabs down to 48) where it lost a quarter. The early and late players spend more of the run upstairs and are faster, and lose a few more runs for it (37 and 36 of 40 finished, against 39): falls from above.
- The early player takes about 14 high roads a run and makes a third of its grabs upstairs. Keeping to the first storey it finishes 37 of 40 at 9.8 BL/s.
- Catapults: out at 21.2 BL/s, 56° up, rising 6.4 BL.
- **The tenth pass changes the players' numbers very little** (early 10.7 BL/s and 38 of 40 finished, late 10.8 and 37, the sloppy player 50 grabs at 8.6 BL/s), with or without springy vines. The scripted players mostly take the first ring, a hop: 425 throws left at 10.3 BL/s on average. What the vine is worth to a person who waits for the third ring, no scripted player says.
- **Fireflies,** measured in the eighth pass with no catapults and nothing upstairs: the early player takes 50% of those it passes (57% of the fast line), the late player 61%, the patient one 77%. With everything on, a player flies over much of the first storey and takes about 30 upstairs in 60 vines.

## Open questions for the next playtest

From the tenth pass:

- **Can you take advantage of the springy vine now?** Look for: do you wait for the second or third ring, and is the throw worth the wait.
- **Is it too like the catapult,** or is the likeness what makes it easy to learn?
- **Do you see it in time to choose it?** It hangs only in wide gaps: about one in 140 BL.

From the ninth pass:

- **Does the catapult give you time now,** and is finding the top of the draw a pleasure or a wait? If it rocks too slowly or too fast: "catapult: one rock back and forth".
- **Is the ring enough to time by,** with the sound on and with it off?
- **Does the camera's rise while the catapult holds you help,** or does losing sight of the river bother you?
- **Do you hear the river's count,** and does the flood now feel earned?
- **A catapult now stops the monkey dead.** Does that break the flow of a fast run?

From the eighth pass:

- **Do tied-back vines feel like more ways to swing?** Look for: does a slow monkey get going again without swinging back, and do you find yourself choosing where on the vine to take hold.
- **Is "let go on the way up" learned in a run or two,** or does the monkey keep sinking to the ends of the vines? If it sinks, the levers are "vines tied back (share)" and "furthest a vine is tied back".
- **Does the catapult feel like a catapult?** And is every 14 vines too often, for a player who is thrown before they are ready? ("a catapult about every so many vines"; "catapult: the speed it would give".)
- **Can you get back down alive?** The scripted late player often cannot. If that is how it feels, the next thing to try is a springy vine hung under the end of every road.
- **Is there a reason to go up, and a reason not to?** Up: double score and long trails of fireflies. Down: the gold ones, and safety.
- **Do the lianas and the springy vines get noticed?** They hang only in wide gaps, so there are few: about one of each in 200 BL early on.
- **Do the vines that lean away read as hard, or as broken?**
- **Is the screen too busy** with threads, golden pairs and coils?

From the seventh pass (the look):

- **Does it run as smoothly on the phone as before?** The drawing could only be timed in a browser without a graphics chip. If it stutters, the shafts of light are the first thing to take out (`drawLight` in `src/render.js`).
- **Can you still tell at a glance which limb will grab?**
- **Does the swinging body look like effort, or like flailing?** The amounts are at the top of `hangPose` in `src/monkey.js`.
- **Does the shadow on the water help you judge a low flight?**
- **Does the camera make you seasick** when a catapult throws you up and you fall back? And is the river in view soon enough?

From before:

- **Is the top speed too fast for a thumb?** At about 10 BL/s a vine goes by every half second. "Push stops at this swing" lowers the top speed; "game speed" slows everything. The kick was chosen so as not to raise it.
- **Is the late grab now a choice you can feel?** The numbers say late equals early when flying flat and loses when falling. Whether a thumb can tell a flat approach from a falling one in time is for a person to say. If the kick feels weak, turn up "kick off a foot grip"; if late now always feels better, turn it down.
- **Does the river read as a clock?** Look for: do you notice the creep before the flood, does the flood feel like your own fault, and is four forward swings too kind or too mean ("forward swings on one vine before the river floods").
- **Do the fast-line fireflies pull you along,** or do they just get collected by accident? And do the high arcs still tempt a player in flow to slow down for them?
- **Does the monkey still live too high on the screen?** Low boughs and gold fireflies pull it down, but swings still throw it upwards.
- **Are colours reason enough to replay?** See 5b for what would come next.
- **Do the extra vines read as a choice,** or just as clutter? "Wide gaps with an extra vine between" turns them down or off.

## Art

- `assets/bg-jungle-tall.jpg`: the backdrop, by GPT-6.2 Sol. One tall portrait picture (768×2304) that climbs from undergrowth to sky, tiled sideways by mirroring.
- `assets/leaves-band.png`: a leaf layer, by GPT-6.2 Astra, with leaves on both edges. It repeats sideways without a join.
- `assets/icon-*.png`: by GPT-6.2 Astra.
- `assets/bg-jungle.jpg` and `assets/canopy.png`: the backdrop and canopy of the first five passes. The page no longer loads them.
- The monkey (a Japanese macaque, at the owner's request), vines, fireflies, tree trunks, river and effects are drawn by code.

# Funky Monkey: creative decisions

Decisions made while building the prototype, each with its reason. This file describes the game as built. `docs/BRIEF.md` is the brief for the next round of work; the original design brief, now superseded, is `docs/archive/BRIEF-2026-11-25-first-build.md`. Every number here is on a slider behind the gear button, so "starting value" means just that.

There have been seven passes:

1. **2026-11-25/26, first build.** Portrait, one kind of vine, a timed four-limb catch, score by distance.
2. **2026-11-26, second pass,** after the owner played the first build. Landscape, varied vines, coloured vines, a flow speed-up. The owner's verdict: Benji Bananas is far more fun.
3. **2026-11-26, third pass.** The core was rebuilt around what makes that kind of game fun (see below).
4. **2026-11-26, fourth pass,** the rest of that plan: vines at different heights with a choice of route, a camera that pulls back with speed, and a reason to replay (missions, a firefly jar, colours to buy). The owner's verdict on seeing it: "this looks way better".
5. **2026-11-26, fifth pass,** items 1 to 3 of `docs/BRIEF.md`: a kick off a foot grip, fireflies along the fast line, and a river that rises under a monkey that dawdles.
6. **2026-11-26, sixth pass,** steps A and B of `docs/BRIEF-2-vertical.md`: a jungle with height and a camera that follows the monkey up (section 4b and section 6), and the two-vine stretch (section 2b). This file describes the game after it. Steps C (upper storeys) and D (tricks) are not built.
7. **2026-11-26, seventh pass,** at the owner's request: a monkey with arms and legs that works the swing with its body, and a prettier jungle (the last part of section 6). Only the drawing changed: no rule, no number.

No person has played the fifth or the sixth pass yet, and the owner has not yet said how the fourth feels to play. The vertical brief says to start only once the owner has played the fifth pass; the owner asked for steps A and B anyway. The rules were checked with scripted players (`npm run bot`, see section 8) and by driving the page in a headless browser.

The seventh pass is on the branch `agent/prettier-monkey`. `main` holds the sixth pass until the owner has tried this one.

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

- Holding with the body between two vines grabs both: the stretch (section 2b).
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

## 2b. The two-vine stretch (sixth pass)

**Hold with the body between two vines and the monkey grabs both:** the lead hand takes the vine ahead, the last foot the one behind. The vines stretch as they take its speed up, and throw it back. Letting go keeps the velocity it has at that moment.

### When it happens

- **In the air, not while hanging.** The owner's picture was a second vine coming within reach of the free limbs of a monkey that hangs from the first. That cannot work with one action: the thumb is down the whole time on a vine, so nothing tells a stretch that is meant from one that is not.
  - If it fires while the monkey has speed, it fires on a sloppy player who is merely late letting go: 0.2 s late moves the feet about 34° further round, into reach of vines up to about 5.6 BL away.
  - If it fires only near the top of a swing, it fires on every patient player at full swing, and there is no speed left to throw with.
  - Either way, a vine grabbed while swinging towards it is slack. It catches the swing back and throws the monkey forward again: a swing, not a catapult.
- **So it takes a deliberate act in the air:** let a vine go by with the thumb up, and hold once past it. A thumb held all the way in grabs the first vine a limb reaches, as ever, which is before the body is between two vines.
- **The rule.** Both vines must be beyond the body's own length (0.9 BL from its middle to the lead hand or the last foot), and within reach. For a stretch the lead hand and the last foot reach out up to 1.2 BL sideways (`stretchReach`); up and down they reach 0.75 BL, as for any grab. So the two vines hang 1.8 to 4.2 BL apart.
- **The window.** Between two vines 3 BL apart the thumb can come down anywhere along 1.2 BL of flight: about a tenth of a second at full speed (12 BL/s), a quarter of a second at a beginner's 5 BL/s. The window is that wide for vines up to 3.3 BL apart, and narrows to nothing at 4.2 BL. An ordinary grab's window is 3.3 BL.
- **Missing it is an ordinary grab,** never a failure. Too early, with the body not yet clear of the vine behind, a foot takes that vine: a late grab. Too late, the lead hand takes the vine ahead: an early grab.
- **Never:** on the first grab of a run, on a rotten vine (too weak), or on a vine just let go of (until the monkey is dropping beside it, as for any grab).

### How the reach was chosen: accidents

The brief's check is that the `sloppy` scripted player almost never stretches by accident. Three rules were measured over 40 jungles each:

| Rule | Stretches by accident, share of grabs | Window between vines 3 BL apart |
| --- | --- | --- |
| Hand and foot must each touch a vine (reach 0.75 BL) | 0.1% or less | 0.08 BL: no thumb can hit it |
| Body anywhere between two vines up to 4 BL apart | 8 to 21%, even for players who hold early | all of it |
| As built, reach 1.5 BL | sloppy 0.6% (patient 1.8%): 17 of 1,810 grabs | 1.2 BL |
| **As built, reach 1.2 BL** | **sloppy 0.3% (patient 0.8%): 9 of 1,959 grabs** | **1.2 BL** |
| As built, reach 1.0 BL | sloppy 0.2% (patient 0.3%): 5 of 1,973 grabs | 0.8 BL |

- The early and late players stretch on 0.0 to 0.3% of grabs.
- Most of what is left is a monkey falling steeply between two vines, neither of which it reached on the way down. Holding there gives a bounce where it used to give a jolt. That is not a harm.
- The `low` player, which holds at the last moment a limb still reaches, stretches on 1.3% of grabs (2.2% when patient). The last moment is often between two vines, which is the gesture itself.

### The physics

- **Two springy ropes and a seat.** Each limb takes hold of its vine where the vine hangs, at the limb's height. From then on the monkey is spread between the two grips like the seat of a swing on two ropes: the grips ride with the body. Each vine is a spring from its anchor to its grip. It pulls when stretched past the length it had at the grab; slack, it does nothing. Gravity is the swing's. Nothing changes the monkey's speed on the grab.
- **Why grips, and not the middle of the body.** The first try tied both vines to the middle of the body. The rear vine's line then slants hard and yanks the monkey backwards: a fall in at (6, 8.5) BL/s came out at (−1.7, −8.7), and over whole runs the throw kept 25 to 41% of the speed brought. With grips at the vines the ropes start upright: a fall bounces straight back, and forward motion tilts both ropes together.
- **What comes out** (speed in, speed out when both vines are slack again, in BL/s):

  | In | Out | Speed kept |
  | --- | --- | --- |
  | falling: (6, 8.5) | (3.1, −9.6) | 97% |
  | falling: (8, 8) | (4.5, −9.6) | 94% |
  | diving: (4, 14) | (1.9, −14.4) | 100% |
  | nearly flat: (12, 3) | (6.4, −7.8) | 82% |
  | flat: (13, 0) | (5.8, −8.1) | 77% |

  The speed not kept is height gained while stretched: the test holds total energy to within 2%. So forward-and-down comes back as up-and-forward, which is what the brief asked for. Flat speed is turned upwards too, because the ropes tilt as the monkey runs on under them.
- **How springy** (`stretchPeriod`, 0.4 s: the time of one bounce on one vine). A longer bounce stretches deeper and turns more of the forward speed upwards: at 0.5 s the first row comes out at (2.2, −9.5) and the last at (3.3, −8.5). At 0.4 s a fall at 8.5 BL/s stretches the vines about 0.5 BL, and one at 20 BL/s about 1 BL.
- **The first throw is free; holding on after it is not.** While the vines throw the monkey back the first time, nothing is lost. A monkey that holds on past the top of that throw soaks the bounce up with its legs (`stretchDrag`, 2 per s), so one that never lets go comes to rest in about 3 s. The first design had one drag for the whole stretch (0.5 per s). That weak, a monkey takes about 6 s to come to rest; strong enough to stop it in 3 s, it would take about a quarter of the speed out of the first throw.
- **At rest, its feet let go.** A stretched monkey moving slower than 0.8 BL/s for 0.3 s lets go of the vine behind and is left hanging from the vine further on: a pendulum where it is, as after any grab. No new grab is scored. The reason: at rest between two vines 4 BL apart, no limb is within ordinary reach of either. A monkey that let go there would drop into the river, which is what the scripted players did in the second version. This way a stretch can always be left the way a vine can.
- **The push** (`flingPush`). Letting go, the monkey pushes off both vines: 1.5 BL/s along the way it is going, never more than half its speed. It is the same size and the same rule as the kick, and a visible event: a puff and a twang.
- **A hard limit.** A vine stretches no more than 2.5 BL. Nothing tried came near it: a fall of 21 BL arrives at 32.6 BL/s and stretches the vines 1.6 BL.

### Scoring and the river

- A stretch scores, and counts against the river, as a grab of the vine further on.
- **The river's clock** counts one swing for every swing period (1.7 s) the monkey stays stretched. Past the first it is dawdling. A stretch ends by itself after about 3 s, and then the vine's own rule goes on with the swings already spent. With the drag turned to 0 a stretch never ends: the river floods after four periods and takes the monkey (tested).
- A monkey left hanging after a stretch starts from rest, so it is owed its full swings before a flood, like any monkey still working its swing up. Without this the patient scripted players were swept off 2 to 21 times in 40 jungles.
- Chest-deep water sweeps a stretched monkey off, as it does off a vine. A hard dive caught between the tips of two low vines can stretch them that far.

### What to expect from it

- **It gives back the speed it is brought, and the push. No more.** At first-storey speeds (12 to 13 BL/s) the scripted player's throws rise 3 BL on average. So the stretch alone does not lift a monkey from the first storey to the second.
- **It turns a fall back into height.** A fall from 12 BL above the canopy arrives at 27.7 BL/s and is thrown back up to 13.6 BL above it. This is what step C needs it for.
- **Stretching between the same two vines again and again climbs, slowly:** each bounce adds the push. Fourteen bounces in 8.4 s raised the top of the throw by 3.2 BL. The river does not stop it, because it drops back during every flight. Whether that should be a way up is the owner's call (see the open questions).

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

## 4b. A jungle with height (sixth pass)

- **Leaf layers hang a storey apart** (`STOREY`, 9 BL): the canopy at y = 0, then 9 and 18 BL above it. A vine can hang from any of them, or from a bough below one.
- **Nothing above the first storey is solid, and everything there is optional.** Every leaf layer can be flown through. Letting go anywhere above leads back down to the first storey, so its guarantees are still the only ones that have to hold.
- **There are no upper-storey vines yet:** that is step C. To try height now there is a debug jungle behind a slider ("debug: hang tall test vines", off by default). Every 60 BL it hangs five vines:
  - a giant vine from the top layer, its tip 3 BL below the canopy;
  - two vines from the top layer, where the giant vine's throw tops out;
  - two from the middle layer, to come down by.
- **What the giant vine does.** Grabbed low, it is a swing 21 BL long. Working it up to a full swing takes about 10 s (two swings back). Let go 55° up the third forward swing, the flight tops out 10 to 12 BL above the canopy, and the vines hung there carry the monkey to 13 or 14: about two screens above the river.
- **Coming down is not safe by itself, and step C should know it.** A scripted climber made 32 such throws over 12 jungles and fell into the river 3 times, each time after letting go of the last debug vine and dropping straight down. A monkey falling at 20 BL/s crosses the part of the first storey where vines can be held in a quarter of a second, and a straight drop between two vines more than 3.3 BL apart reaches neither. The stretch widens the catch to 4.2 BL. So "a fall from the second storey lands in the first" (the brief's reason to go up) holds only for a player who catches something on the way.
- **The first storey is unchanged by it.** The debug vines are numbered apart and use none of the jungle's dice; the test compares the first storey with them and without. The hints and the scripted players look only at first-storey vines (`vinesAhead`).
- **Under the bonnet,** the generator no longer takes the last vine in the list for the first storey's frontier, vines are kept in order of x with more than one allowed at the same x, and pruning keeps the vines in hand.
- **Not decided: the river and a monkey up high.** The flood stops 1 BL under the canopy, so a monkey that never lets go of an upper vine is never swept off. Today that can only happen in the debug jungle. Step C needs an answer.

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

### The stretch on screen

- **Both vines run taut to the limbs** and change colour with how hard they pull: from the green of a held vine through yellow to hot orange, and thinner.
- **The monkey is spread between them:** hands on the vine ahead, feet on the one behind.
- **How hard it will throw** is shown as a dotted line: the flight the monkey would take if it let go now. It is dim while the vines are still taking its speed up, and bright yellow once they throw it back.
- **With the thumb up, a stretch on offer** rings the lead hand and the last foot, with a dashed line from each to its vine.
- **Sound:** a creak as the vines take the speed up, a rising twang on the throw.
- **It explains itself** until the player has made three throws: a line between two vines that hang close enough ("let go, then HOLD between", on a dozen pairs at most), HOLD! when it is on offer, and LET GO! while the vines throw the monkey back. The title screen has a line for it.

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
| `late` | Holds once the body has passed the vine: a foot grabs. |
| `low` | Holds at the last moment a limb still reaches: as far down the vine as it can. |
| `sloppy` | Up to 0.2 s late at every hold and every let-go. The nearest thing to a person. |
| `stretch` | Lets a vine go by when another hangs close beyond it, and holds once between the two. Otherwise holds early. |
| eager / patient | Eager lets go as soon as the flight would reach. Patient swings back until its swing is full first (but leaves a rotten vine at once). |
| never lets go | Holds the first vine for ever. The river must end that run. |

A run ends by finishing 120 vines, by a fall (it says which: `fell`, `snap` or `swept`), or it is **stuck**: a minute on one vine. Stuck must never happen. The table's last lines give the kick's numbers: the speed carried through a vine on flat and on falling approaches.

**Stretched, every player** lets go once the vines have thrown it and the throw would reach a vine ahead. If none would, it holds on until the bounce has died and it is left hanging. The table says how often each player stretched and how many of those came to rest.

**After the sixth pass** (40 jungles of 120 vines each):

| Player | Finished | Pace, BL/s | Stretched, share of grabs |
| --- | --- | --- | --- |
| early | 40 | 12.6 | 0.0% |
| early, patient | 40 | 3.0 | 0.1% |
| late | 40 | 12.7 | 0.0% |
| late, patient | 37 | 1.8 | 0.3% |
| low | 37 | 7.4 | 1.3% |
| low, patient | 39 | 1.8 | 2.2% |
| sloppy | 0 (33 grabs on average) | 4.7 | 0.3% |
| sloppy, patient | 0 (16 grabs) | 1.8 | 0.8% |
| stretch | 39 | 9.2 | 7.3% |
| stretch, patient | 40 | 2.6 | 7.2% |

- Nobody is stuck, and nobody is swept off. The first eight rows match the fifth pass: as many runs finished, and the paces are within 0.3 BL/s.
- The stretching player let go on 418 throws. They left at 91% of the speed it brought, counting the push and the height gained. Every one that came in falling was thrown upwards, rising 3 BL on average.
- It is slower than the early player (9.2 against 12.6 BL/s) because a throw goes up more than along.

In the fifth pass the patient players were added to the 40-jungle table (they found the rotten-vine trap above), and the patient player was taught not to wait on a rotten vine: before that it died on them by its own stubbornness, which hid everything else.

## Open questions for the next playtest

From the seventh pass (the look):

- **Does it run as smoothly on the phone as before?** The new drawing could only be timed in a browser without a graphics chip. If it stutters, the shafts of light are the first thing to take out (`drawLight` in `src/render.js`).
- **Can you still tell at a glance which limb will grab?** The hands and feet are smaller than the dots were. The ring is unchanged.
- **Does the swinging body look like effort, or like flailing?** The amounts are at the top of `hangPose` in `src/monkey.js`.
- **Does the shadow on the water help you judge a low flight?**

From the sixth pass:

- **Can you get flung on purpose within a few tries?** The window is 1.2 BL of flight between two vines up to 3.3 BL apart. If it is too tight, turn up "stretch: how far the lead hand and the last foot reach out"; accidents rise with it (section 2b has the numbers).
- **Does a throw feel like a catapult, or like a hop?** From first-storey speeds it rises about 3 BL. Real momentum allows no more than the speed brought. The levers are the push ("stretch: push off both vines") and the springiness.
- **Should stretching between the same two vines again and again be a way up?** It is today, slowly, through the push. If the stretch itself should climb faster, the honest way is a pump while stretched, which fights the rule that a stretched monkey comes to rest. If it should not climb at all, the push can be given once per pair of vines.
- **Does the camera make you seasick,** above all on the giant vine? And when you fall back, is the river in view soon enough?
- **Does the stretch read at a glance?** Look for: do you see that both vines hold you, and does the dotted line tell you when to let go.
- **What should the river do about a monkey up high?** Today nothing: see section 4b.

From before:

- **Is the top speed too fast for a thumb?** At about 12 BL/s a vine goes by every half second. "Push stops at this swing" lowers the top speed; "game speed" slows everything. The kick was chosen so as not to raise it.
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

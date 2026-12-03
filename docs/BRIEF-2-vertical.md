# Funky Monkey: second brief, the tall jungle

> **Status, 2026-12-03:** the eighth pass replaced step B's two-vine stretch with a catapult and built step C as high roads and lianas (`docs/DECISIONS.md`, sections 2b and 4b). Step D is not started.
>
> **Status, 2026-11-26 (later the same day):** steps A and B are built, at the owner's request, and wait for the owner to play them. What was decided and why is in `docs/DECISIONS.md` (the stretch in section 2b, height in 4b, the camera in 6). Steps C and D are not started. The owner has also said the game is landscape only: no upright-phone checks.

Written 2026-11-26, before the work in `docs/BRIEF.md` was built. **Do this one only after that one is done and the owner has played it.**

The owner wants three things, and wants them tied together:

- **A jungle built out upwards,** not one flat line of vines.
- **The two-vine stretch:** the monkey held between two vines and flung like a catapult.
- **Tricks:** points for showing off.

The tie: the stretch is the way up, the height gives long flights and long drops, and long flights are where tricks happen.

## Read first

1. `docs/DECISIONS.md`: the game as built, with reasons. It will have changed since this brief was written.
2. `docs/BRIEF.md`: the brief before this one. Its sections "Settled: don't reopen", "The jungle's guarantees", "How to check your work", "Housekeeping" and "How to report" apply here unchanged. They are not repeated.

Where this brief disagrees with `docs/DECISIONS.md`, that file wins, because it describes what exists. If something built since then (the rising river, zones, fruit, the kick) makes part of this brief not fit, say so to the owner before building around it.

## What the code assumes today

Everything below was true on 2026-11-26. Check it again; then expect to change it.

**The world is one storey tall.**

- `src/sim.js`: the canopy is the line y = 0 and y grows downwards. A vine is `{ x, y, len }` with `y` from 0 to 2.4 (a low bough). The river is at `riverY` (7.5). Heights above the canopy are negative y; nothing uses them.
- `GRIP_MIN` (1.4): the top of every vine cannot be held, "lost in the leaves".
- `growJungle` lays one line of vines from left to right. The guarantees (`fairGap`, `canReach`) are checked between neighbours in x. `vinesAhead`, the hints and the scripted players all pick "the next vine" by x.
- The score counts distance in x only.

**The monkey holds one vine.**

- On a vine the whole state is one pendulum: `cur`, `R`, `theta`, `omega`. `candidate` (which limb can reach which vine) answers only in flight.

**The camera never moves up or down.**

- `src/render.js`: `sy(y) = anchorPx + y * S`. `layout()` pins the river to a fixed screen line (`riverPx`), and the pull-back at speed keeps it there.
- The canopy picture is tiled from the top of the screen down to the canopy line. The backdrop is one band of a portrait picture, sliding sideways only. The river and the dark foreground leaves sit on the bottom edge. The speed streaks are placed from the canopy line.

**The somersault is drawn only.** `render.js` turns the monkey once on a foot-grip release (`flip`). The rules know nothing of it, so nothing can score it yet.

## The work, in build order

Build in this order; each step is the ground for the next.

### A. A world with height, and a camera that follows

Do this first, with no new mechanics, and get it feeling right.

- Let vines hang from anchors above the canopy line (negative y). Decide what the old canopy becomes: one leaf layer among several, with the monkey free to fly through it.
- The camera follows the monkey up and down, smoothly, with a dead zone so that an ordinary swing does not bob the whole screen. The river drops out of view when the monkey is high and comes back as it falls. The pull-back at speed must still work.
- The backdrop, the leaf layers and the scenery need to slide vertically as well as sideways. The backdrop is a single portrait picture; you will need taller art. The image models Sol and Astra made the current art; ask them.
- To test it before step C exists, hang a few fixed tall vines in a debug jungle behind a slider.

**Rule for everything above the first storey: nothing is solid, and everything is optional.** No platforms, no floors. The first storey stays exactly as fair as it is now, and letting go anywhere above must lead back down to it. That keeps the guarantee that nobody gets stuck without having to prove it for every upper vine.

**Done when** the monkey can be thrown two screens up in the debug jungle and the camera neither loses it nor makes the player seasick, in landscape and on an upright phone.

### B. The two-vine stretch

**The owner's picture:** while the monkey hangs from one vine, a second comes within reach of its free limbs. They grab it, the monkey is stretched between the two, and letting go flings it like a catapult.

Decisions that are yours:

- **The physics.** "Real momentum" is settled: nothing may fake the monkey's speed. Two stiff vines pulled taut would pin the monkey dead and throw its speed away. A recommended starting point: treat both vines as springy while stretched. The monkey's speed stretches them, they throw it back, and letting go keeps whatever velocity it has at that moment. Forward-and-down speed then comes back as up-and-forward speed, which is what a tall jungle needs: a way to turn speed into height. A small gain, like the push while hanging, is allowed; say how much and put it on a slider.
- **When the second grab happens.** This is the hard part. Holding is the only action, and today a wide swing passes within reach of neighbouring vines all the time (extra vines hang as close as 2.2 BL). If any vine in reach is grabbed, the monkey will stretch by accident constantly. Options:
  - grab only near the top of a swing, when the monkey is moving slowly;
  - grab only with the limbs at the far end of the body from the gripping one, and only a vine the body is moving towards;
  - or make the stretch a feature of marked pairs of vines that visibly belong together.

  Try the general version first, since it is the owner's picture. Fall back to marked pairs if accidents cannot be tuned out.
- **Which limbs.** Held by the hands, the feet take the second vine, and the other way round. Decide what happens when the hands are full of fruit (if fruit was built).
- **What the player sees.** The stretch has to read at a glance: both vines bent, the monkey spread between them, and some sign of how hard it will throw.

Checks:

- The `sloppy` scripted player should almost never stretch by accident. Add a player that tries to stretch whenever it can, and make sure it never gets stuck and the game stays fair.
- A stretched monkey that never lets go must come to rest and be able to leave.
- If the rising river was built, decide what it does to a monkey that sits stretched.

**Done when** a player who has never seen it can get flung on purpose within a few tries, and a test pins the rule ("held between two vines, the monkey is thrown back with the speed it brought").

**Stop here and hand the build to the owner.** A and B change how the game feels. C and D are content on top.

### C. The upper storeys

Now give the height something in it.

- One or two storeys above the first, each about a screen tall, with their own boughs and vines. Sparser than the first storey: wider gaps and no promise of a next vine, so that a player up there will sooner or later come down.
- **Ways up:** the stretch; a very long vine from an upper bough, grabbed low, whose swing carries the monkey high; the kick, if it was built.
- **Why go up:** richer fireflies, long flights for tricks, and safety, because a fall from the second storey lands in the first and not in the river. This makes "height is health" literal.
- **Why not stay up:** it must not be simply better. Sparse vines, and perhaps no gold fireflies, which stay low over the water.
- The first storey's generator and guarantees stay as they are. Generate the upper storeys as a separate layer over the same stretch of x.
- Vines are kept sorted by x and pruned by x; more than one vine can now share an x. Check `vinesAhead`, the hints and the scripted players, which all assume one line.
- Decide whether height scores. Distance in x alone will undersell a climb.
- If zones were built, a zone is a natural place for a vertical set piece ("the great tree"). The per-zone overlay should be able to carry a storey plan.
- Missions in `src/meta.js`: reach the second storey, travel some distance without touching the first.

**Done when** the scripted first-storey player is exactly as safe as before, a scripted climber spends a fair share of a run upstairs, and a player can say why they chose to go up or stay down.

### D. Tricks

- **Move the somersault into the rules** (`src/sim.js`), so it can be scored and tested; the drawing then follows the rules, as everything else does.
- Tricks must come from what the player already does. There is no trick button. Candidates:
  - turns completed in one flight (single, double);
  - big air: height gained in one flight;
  - a long jump: distance in one flight;
  - a skim: passing just over the river without touching it;
  - a skip followed by a grab;
  - a catapult launch;
  - a drop of a whole storey, caught.
- Each names itself in a pop-up word, scores points times the multiplier, and can feed a mission. Keep the list short; a trick nobody can do on purpose is noise.
- **A decision to make deliberately:** whether a turning body changes which limb reaches a vine first. It would make flips matter to the swing, and it could also make grabs feel random. The safe first step is flips that are counted and drawn but do not move the limbs the rules use. If you go further, check with the owner.

**Done when** a player can name a trick they did on purpose, and the best scripted score comes from playing well, not from one trick repeated.

## What to watch for

- **The phone screen is 9.5 BL tall.** A storey has to fit on it with room to see where a throw will land.
- **More vines on screen is more to read.** The first storey must stay legible when there is a second one above it. Dim or shrink what the monkey cannot reach.
- **The river is where the tension comes from.** When the monkey is two storeys up, the river is out of sight and so is the danger. If that makes the top dull, the rising river (if built) is one answer.
- **Speed.** A catapult plus a long drop can give speeds the first storey was never tuned for. The grab clips speed at the hard swing limit (`maxAmp`); check that this still feels like momentum and not like a brake.

## Not in this brief

The daily shared jungle with a ghost of your best run. The owner has not picked it.

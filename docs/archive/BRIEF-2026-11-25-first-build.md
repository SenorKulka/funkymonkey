# Funky Monkey: brief for the next session

You are picking up a mobile game that has been designed but not built. The repository holds only `README.md` and `assets/icon.svg`. Your job is to build the first playable prototype and make it fun. Above all, the mechanics must be **simple and engaging**: when in doubt, cut a feature rather than add one.

## The game in one line

A monkey swings on jungle vines. **Hold** to hang, **lift** to let go, **touch** to catch. In flight, the monkey's four limbs pass the next vine one after another, so the moment you touch decides which limb grabs it.

```
 flight ─────────►                      vine
  last    first    second    lead        │
  foot    foot     hand      hand        │
   ●───────●══ body ══●────────●         │
  4th     3rd        2nd      1st   chance to grab
```

## Settled (don't reopen)

- **Landscape, one thumb.** The whole screen is one button. (The owner changed this from portrait on 2026-11-26, after playing the first build. Where this brief still says portrait, read landscape; `docs/DECISIONS.md` has what was built.)
- **Changed by the owner on 2026-11-26, after the second build:** the controls and four-limb rules below are replaced. Holding is now the only action (hold to grab and hang, lift to fly), a grab keeps the monkey's real speed, and which limb grabs is a matter of feel, not a pass-or-fail test. `docs/DECISIONS.md` describes the game as built; where it and this brief differ, it wins.
- **Controls:**
  - Thumb held: hang and swing.
  - Thumb lifted: let go along the swing direction.
  - Thumb down in flight: the nearest limb within reach grabs the vine.
  - Thumb down with nothing in reach: the monkey swipes at air and can't try again for a moment.
- **Four limbs in a fixed order:** lead hand, second hand, first foot, last foot.
  - Touching early catches with a hand: the monkey hangs upright.
  - Touching late catches with a foot: the monkey flips upside down.
  - Very late catches by a toe: a shaky last-chance save.
- **Height is health.** A sloppy catch loses speed, so the next swing is lower and the next jump shorter. The run ends when the monkey falls into the river. There is no health bar.
- **Original identity.** The plain hold, release and catch monkey loop already exists as *Benji Bananas*. The four-limb catch must be this game's identity from the first screen. Don't use bananas, snakes hanging as vines, burning ropes or jetpack-style power-ups.
- **Arcade physics, not a rope simulation:**
  - On the vine: an analytical pendulum (angle plus angular velocity), stepped at a fixed 1/120 s, velocity first, then position.
  - In flight: plain ballistic motion.
  - No physics-engine rope joints.

## Your creative decisions

Make these yourself, and record what you chose and why in `docs/DECISIONS.md`.

1. **What a foot catch costs or gives.** Recommended: make it a trade-off, not a penalty. Hands brake and lift you higher. Feet keep the speed and fly flatter and faster. If feet only lose speed, nobody will catch late on purpose.
2. **How portrait shows enough of what's ahead.** Portrait is about 12 body lengths wide, so the next vine can be off screen when you let go. Options include:
   - keeping the monkey near the left edge,
   - a gentle zoom-out at speed that never shrinks the monkey too far,
   - an upward diagonal course,
   - an edge marker for an off-screen vine.

   Pick one or two.
3. **Vine variety, in order of introduction.** Candidates:
   - thorn vines that only feet can hold,
   - slick vines that only hands can hold,
   - short and long vines (fast and slow swings),
   - swaying vines,
   - rotten vines that snap shortly after you grab.

   Add one at a time, only once the core loop feels good.
4. **Scoring and the reason to replay.** For example, distance times a streak of clean hand catches, or a daily seeded jungle with a ghost of your best run.
5. **Feedback.** It must read with the sound off.
   - A clean catch gets a tiny freeze (about 40–60 ms), a note that rises with the streak, and a leaf burst.
   - A foot catch gets a thud and the upside-down flip.
   - A toe catch gets a squeak and a trembling limb.
   - The style is yours.
6. **Tech stack.** Suggested: TypeScript and an HTML canvas, no engine, served as a web page you can open on a phone. Choose something else if it is clearly simpler.

Fruit that fills the hands (a hand holding fruit can't grab, and you bank fruit at nests) is a possible **stage 2** for later. It is not part of the first prototype. Don't add a throw or swipe gesture.

## Starting numbers (tune them all)

Lengths are in body lengths (BL). These came from hand arithmetic, not playtesting. Put each one on a slider.

- **Vine:** about 3 BL long, swing period about 1.7 s, which gives swing gravity of about 41 BL/s².
- **Flight gravity:** about 60% of swing gravity, so flights last long enough to react.
- **Auto-pump:** the swing grows by itself up to about 60–80°.
- **On catch:** keep the velocity across the vine, plus about half the velocity along it, then apply each limb's speed factor.
- **Limbs:** about 0.6 BL apart along the body, each reaching about 0.6 BL. That gives a grab window of about 250–370 ms in total, and roughly 75–110 ms for the lead hand.
- **Input buffer:** a touch up to about 80–100 ms early still counts.
- **Gap between vines:** start at about 4.5 BL and grow to about 7.5 BL. A weak 60° swing only flies about 3 BL, so the jungle generator must never spawn a gap the current swing can't reach.
- **First vine** of a run can't be missed. **Restart** is instant.

## Plan

1. **Day 1:** pendulum, release, flight and the portrait camera, with grey shapes (a body, four limb dots, lines for vines).
2. **Day 2:** the four-limb catch, upright and upside-down hangs, endless vines, the river, instant restart.
3. **Day 3:** the feedback from decision 5, one vine type from decision 3, and a debug slider panel.
4. **Then:** hand it to the owner to try on a real phone. iPhones won't vibrate from a web page, so don't depend on haptics.

## How to know it works

- A first-time player makes three catches in a row within 30 seconds, without help.
- Players can say why a catch was a foot catch.
- Asked for a foot catch, most players can produce one within three tries.
- Players restart without being asked.

If players can't tell the four limbs apart after you tune the spacing and reach, report that to the owner rather than piling on features.

## Background

The design came from a three-model council run on 2026-11-25. The full proposals are in `~/.local/state/council/2026-11-25-monkey-vines/`; `final-B.md` is the closest to this brief. Read them only if you need the reasoning. This brief overrides them where they differ.

import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, HANG, MIN_RADIUS, createGame, defaultParams, press, lift, step, bodyPos, canReach, candidate, fairGap, maxReachableGap, multiplier, reachesNext, riverLevel, swingG } from '../src/sim.js';
import { runBot } from '../tools/bot.mjs';

function drain(s) {
  const out = s.events.slice();
  s.events.length = 0;
  return out;
}

/** Steps until `until(s)` is true, collecting events. Fails rather than loop for ever. */
function run(s, until, maxSeconds = 20) {
  const events = [];
  for (let i = 0; i < maxSeconds / DT; i++) {
    step(s);
    events.push(...drain(s));
    if (until(s, events)) return events;
  }
  assert.fail('the game never reached the expected state');
}

/** A run that has just started, with the thumb up. */
function started(seed = 3, params = defaultParams()) {
  const s = createGame(params, seed);
  press(s);
  lift(s);
  drain(s);
  return s;
}

/** The monkey in the air at `pos` with velocity `vel`, clear of the vine it left. */
function flying(s, pos, vel) {
  s.mode = 'flight';
  s.cur = null;
  s.safe = false;
  s.ignoreId = -1;
  s.pos = { ...pos };
  s.vel = { ...vel };
  s.facing = vel.x >= 0 ? 1 : -1;
  return s;
}

/** The second vine of the run, made a plain one of a known shape, hung from the canopy. */
function secondVine(s, len = 4.5) {
  return Object.assign(s.vines[1], { y: 0, len, kind: 'plain', extra: false });
}

const speed = (s) => Math.abs(s.R * s.omega);
const energy = (s) => 0.5 * speed(s) ** 2 + swingG(s.p) * s.R * (1 - Math.cos(s.theta));

test('the first vine of a run grabs itself, then an untouched flight ends in the river', () => {
  const s = started();
  const first = run(s, (g) => g.mode === 'vine');
  assert.equal(first.find((e) => e.type === 'catch').limb, 0);
  // Hold, then let go near the top of a forward swing and never hold again.
  press(s);
  run(s, (g) => g.omega > 0 && g.theta > 0.9);
  lift(s);
  assert.equal(s.mode, 'flight');
  const rest = run(s, (g) => g.mode === 'dead');
  assert.ok(rest.some((e) => e.type === 'splash'));
  assert.ok(!rest.some((e) => e.type === 'catch'), 'nothing is grabbed with the thumb up');
  // Restart is instant once the splash has registered.
  run(s, (g) => g.deadT > 0.3);
  press(s);
  assert.equal(s.mode, 'flight');
  assert.equal(s.dist, 0);
  assert.equal(s.score, 0);
});

test('holding in the air grabs the first vine a limb can reach: early is the lead hand and a long swing, late is a foot and a flick', () => {
  // Level flight towards a vine that stands well clear of the one before it.
  const vineX = (s) => s.vines[2].x;
  const approach = () => {
    const s = started();
    // The vine before is out of the way; the one ahead hangs from the canopy.
    s.vines[1].broken = true;
    Object.assign(s.vines[2], { y: 0, len: 4.5 });
    return flying(s, { x: vineX(s) - 2.4, y: 3 }, { x: 8, y: 0 });
  };
  // Held all the way in: the lead hand grabs while the vine is still ahead of the body.
  const early = approach();
  press(early);
  const e1 = run(early, (g) => g.mode === 'vine').find((e) => e.type === 'catch');
  assert.equal(e1.limb, 0);
  assert.ok(early.theta < -0.2, 'the body starts behind the vine');
  // Held only once the body has passed the vine: a foot grabs, with the body already on the far side.
  const late = approach();
  run(late, (g) => g.pos.x > vineX(g) + 0.6);
  assert.ok(candidate(late).limb >= 2);
  press(late);
  const e2 = run(late, (g) => g.mode === 'vine').find((e) => e.type === 'catch');
  assert.ok(e2.limb >= 2);
  assert.ok(late.theta > 0.1, 'the body starts past the vine');
  // The early grab has the whole swing ahead of it; the late one only the way up.
  const sweep = (g) => {
    const from = g.theta;
    run(g, (x) => x.omega <= 0);
    return g.theta - from;
  };
  assert.ok(sweep(early) > sweep(late) * 2);
});

test('a grab keeps the speed across the vine, and the swing keeps it from there', () => {
  const noPush = { ...defaultParams(), pumpAccel: 0 };
  const grabAt = (dx, vel) => {
    const s = started(3, noPush);
    flying(s, { x: secondVine(s).x + dx, y: 3 }, vel);
    press(s);
    step(s);
    const e = drain(s).find((x) => x.type === 'catch');
    assert.ok(e, 'the grab happens at once');
    return { s, e };
  };
  // The monkey becomes a pendulum where it is: the body does not jump.
  const level = grabAt(-1.2, { x: 8, y: 0 });
  const b = bodyPos(level.s);
  assert.ok(Math.hypot(b.x - (level.s.vines[1].x - 1.2 + 8 * DT), b.y - 3) < 0.05);
  assert.ok(Math.abs(level.s.R - Math.hypot(1.2, 3)) < 0.05);
  // Moving across the vine, all the speed is kept; with no push, the swing neither gains nor loses energy.
  const square = grabAt(0, { x: 8, y: 0 });
  assert.ok(square.e.kept > 0.99);
  const e0 = energy(square.s);
  run(square.s, (g) => g.omega < 0);
  assert.ok(Math.abs(energy(square.s) - e0) < e0 * 0.01);
  // Falling onto the vine: grabbed early, the fall turns into swing; grabbed late, the vine takes it.
  const fall = { x: 6, y: 8 };
  const early = grabAt(-1.2, fall);
  const late = grabAt(1.2, fall);
  assert.ok(early.e.kept > 0.75, `early kept ${early.e.kept.toFixed(2)}`);
  assert.ok(late.e.kept < 0.5, `late kept ${late.e.kept.toFixed(2)}`);
  // The push while hanging puts speed back: a still monkey works its swing up.
  const hanging = grabAt(0, { x: 0.5, y: 0 }).s;
  hanging.p = defaultParams();
  const before = energy(hanging);
  run(hanging, (g) => g.turns >= 2);
  assert.ok(energy(hanging) > before + 10);
});

test('letting go from a foot grip kicks: late keeps pace with early on a flat approach, and still loses badly on a falling one', () => {
  const p = defaultParams();
  // Grab the second vine `dx` from it, then let go 26 degrees up the forward swing, or at the top of a swing that never gets there.
  const through = (dx, vel) => {
    const s = started();
    flying(s, { x: secondVine(s).x + dx, y: 3 }, vel);
    press(s);
    step(s);
    const grabbed = drain(s).find((e) => e.type === 'catch');
    run(s, (g) => g.theta >= 0.45 || g.omega <= 0);
    const swing = speed(s);
    const along = { x: Math.cos(s.theta), y: -Math.sin(s.theta) };
    lift(s);
    return { s, limb: grabbed.limb, swing, along, out: Math.hypot(s.vel.x, s.vel.y), kick: drain(s).find((e) => e.type === 'kick') };
  };
  // Flying level. Early, the lead hand grabs with the vine ahead; late, a foot grabs with the vine behind.
  const early = through(-1.2, { x: 8, y: 0 });
  const late = through(1.2, { x: 8, y: 0 });
  assert.ok(early.limb < 2 && late.limb >= 2);
  // Only the foot grip kicks. The kick adds speed along the way out and turns nothing.
  assert.equal(early.kick, undefined);
  assert.ok(Math.abs(early.out - early.swing) < 1e-9);
  assert.ok(Math.abs(late.kick.added - p.kickFlat) < 1e-9);
  assert.ok(Math.abs(late.out - (late.swing + p.kickFlat)) < 1e-9);
  assert.ok(Math.abs(late.s.vel.x - late.out * late.along.x) < 1e-9 && Math.abs(late.s.vel.y - late.out * late.along.y) < 1e-9);
  // The long swing gained speed on the way through; the flick had no time to, and the kick makes up for it.
  assert.ok(late.swing < early.swing);
  assert.ok(late.out > early.out * 0.9 && late.out < early.out * 1.15, `flat: early ${early.out.toFixed(1)}, late ${late.out.toFixed(1)}`);
  // Falling onto the vine, the late grab has lost most of its speed, and a kick is a share of little.
  const fall = { x: 6, y: 8 };
  const earlyFall = through(-1.2, fall);
  const lateFall = through(1.2, fall);
  assert.ok(lateFall.out < earlyFall.out * 0.5, `falling: early ${earlyFall.out.toFixed(1)}, late ${lateFall.out.toFixed(1)}`);
  // A monkey hanging still has nothing to kick off with.
  const still = through(1.2, { x: 0.2, y: 0 });
  assert.ok(still.limb >= 2 && still.out < 1);
  // Over whole jungles the late player now keeps pace with the early one.
  const pace = (grab) => {
    const runs = [1, 2, 3, 4].map((seed) => runBot({ grab, vines: 40, seed }));
    const sum = (f) => runs.reduce((n, r) => n + f(r), 0);
    return { speed: sum((r) => r.dist) / sum((r) => r.time), byFoot: sum((r) => r.limbs.filter((l) => l >= 2).length) / sum((r) => r.limbs.length) };
  };
  const go = pace('early');
  const flick = pace('late');
  assert.ok(flick.byFoot > 0.5, 'the late player grabs by foot most of the time');
  assert.ok(flick.speed > go.speed * 0.85 && flick.speed < go.speed * 1.2, `pace: early ${go.speed.toFixed(1)}, late ${flick.speed.toFixed(1)}`);
});

test('the river: feet drag in it, a fast flat fall skips off it, a slow one sinks', () => {
  const p = defaultParams();
  // Skips cost speed, so they run out.
  const fast = flying(started(), { x: 0, y: p.riverY - 0.2 }, { x: p.skipSpeed + 0.5, y: 3 });
  const ev = run(fast, (g) => g.mode === 'dead');
  assert.equal(ev.filter((e) => e.type === 'skip').length, 1);
  assert.equal(ev.filter((e) => e.type === 'splash').length, 1);
  const slow = flying(started(), { x: 0, y: p.riverY - 0.2 }, { x: p.skipSpeed - 1, y: 3 });
  assert.ok(!run(slow, (g) => g.mode === 'dead').some((e) => e.type === 'skip'));
  // A skip is a second chance: holding during it grabs a long vine.
  const saved = flying(started(), { x: 0, y: p.riverY - 0.2 }, { x: 9, y: 3 });
  secondVine(saved, p.lenMax);
  press(saved);
  const got = run(saved, (g) => g.mode !== 'flight');
  assert.ok(got.some((e) => e.type === 'skip') && saved.mode === 'vine');
  // Hanging from the tip of the longest vine, the feet drag and the swing dies down.
  const low = flying(started(3, { ...p, pumpAccel: 0 }), { x: 0, y: p.lenMax + 0.6 }, { x: 7, y: 0 });
  low.pos.x = secondVine(low, p.lenMax).x;
  press(low);
  step(low);
  const v0 = speed(low);
  const dragged = run(low, (g) => g.omega < 0);
  assert.ok(dragged.some((e) => e.type === 'drag'));
  low.theta = 0;
  assert.ok(energy(low) < 0.5 * v0 * v0 * 0.8);
});

test('the river rises under a monkey that dawdles on one vine, and drops back when it moves on', () => {
  const p = defaultParams();
  // Hanging from the tip of the longest vine: the lowest grip there is, a tenth of a body length clear of the river.
  const low = flying(started(), { x: 0, y: p.lenMax + 0.6 }, { x: 5, y: 0 });
  low.pos.x = secondVine(low, p.lenMax).x;
  press(low);
  // On its first swing the river stays where it rests.
  run(low, (g) => g.turns >= 1);
  assert.equal(low.rise, 0);
  // One swing back, and a second: the river only creeps, and never deep enough to take the monkey off.
  const creep = run(low, (g) => g.tops >= 3);
  assert.equal(low.mode, 'vine');
  assert.ok(creep.some((e) => e.type === 'rise' && !e.flood) && !creep.some((e) => e.type === 'rise' && e.flood));
  assert.ok(low.rise > 0.2 && low.rise < 0.1 + p.sweepDepth - 0.2, `crept up ${low.rise.toFixed(2)}`);
  // Its fourth forward swing done and still hanging there, it gets the flood, and the flood takes it.
  const flood = run(low, (g) => g.mode === 'dead');
  assert.ok(low.tops >= p.riseSwings);
  assert.ok(flood.some((e) => e.type === 'rise' && e.flood));
  assert.equal(flood.at(-1).type, 'splash');
  assert.equal(flood.at(-1).cause, 'swept');
  // Endless waiting ends a run from any grip: a player who never lets go of the first vine is swept off within 20 seconds.
  const never = runBot({ leave: false, vines: 3 });
  assert.ok(never.cause === 'swept' && never.time < 20, `never let go: ${never.cause} after ${never.time.toFixed(1)} s`);
  // Patient players, who swing back to build a full swing on every vine, are never swept off: not grabbing late, nor as low as they can.
  for (const grab of ['late', 'low']) for (const seed of [1, 2, 3]) assert.notEqual(runBot({ grab, patient: true, vines: 40, seed }).cause, 'swept', `${grab}, jungle ${seed}`);
  // Moving on stops it: let go once the river has crept up, grab the next vine, and the river drops back to where it rests.
  const on = started();
  run(on, (g) => g.mode === 'vine');
  press(on);
  run(on, (g) => g.rise > 0.25 && g.omega > 0 && g.theta > 0.25 && reachesNext(g));
  const from = on.cur;
  lift(on);
  press(on);
  run(on, (g) => g.mode === 'vine');
  assert.ok(on.cur.x > from.x && !on.dawdling && on.swings === 0);
  assert.ok(on.rise < 0.25);
  run(on, (g) => g.rise === 0, 1);
  // Grabbing the same vine again is not moving on: the swings spent still count.
  const again = started();
  run(again, (g) => g.mode === 'vine');
  press(again);
  run(again, (g) => g.tops >= 2);
  const held = again.cur;
  flying(again, { x: held.x - 0.3, y: 3 }, { x: 0.5, y: 0 });
  step(again);
  assert.ok(again.cur === held && again.dawdling && again.swings === 3);
  // A risen river is still water: a fast flat fall skips off it where it now stands.
  const risen = flying(started(), { x: 0, y: p.riverY - 1.5 }, { x: p.skipSpeed + 2, y: 3 });
  risen.rise = 1.2;
  const skip = run(risen, (g, e) => e.some((x) => x.type === 'skip')).find((e) => e.type === 'skip');
  assert.ok(skip.y < p.riverY - 0.8 && Math.abs(skip.y - riverLevel(risen)) < 0.05);
});

test('grabs in a row multiply the score; swinging back to build speed ends the row', () => {
  const go = runBot({ grab: 'early', vines: 40 });
  const wait = runBot({ grab: 'early', patient: true, vines: 40 });
  assert.equal(go.dead, false);
  assert.equal(wait.dead, false);
  assert.ok(go.cools < wait.cools, `swing-backs: going ${go.cools}, waiting ${wait.cools}`);
  assert.ok(go.score > wait.score * 1.5, `score: going ${go.score}, waiting ${wait.score}`);
  assert.ok(go.time < wait.time * 0.6);
  // The multiplier climbs to x5 and no further.
  assert.deepEqual([0, 1, 2, 5, 8, 30].map((streak) => multiplier({ streak })), [1, 1, 2, 3, 5, 5]);
  // Fireflies lie along a flight that reaches the next vine. Most are on the high line, off a full swing, and a full swing takes many of them.
  const high = { got: wait.flies - wait.fastGot, seen: wait.fliesSeen - wait.fastSeen };
  assert.ok(high.seen > 6 && high.seen > wait.fliesSeen / 2 && high.got > high.seen * 0.4, `fireflies off a full swing: ${high.got} of ${high.seen}`);
  // A player in flow lets go early and flat and flies under those arcs. For that player the jungle lays most
  // fireflies along the flat flight instead, at the speed the monkey is really going, and it takes its share too.
  assert.ok(go.fastSeen > go.fliesSeen / 2, `on the fast line: ${go.fastSeen} of ${go.fliesSeen}`);
  assert.ok(go.flies > go.fliesSeen / 3, `fireflies in flow: ${go.flies} of ${go.fliesSeen}`);
  // A gold one, down by the river, is worth more than three plain ones.
  const s = started();
  s.flies = [{ x: s.pos.x + 0.3, y: s.pos.y, got: false, gold: false }, { x: s.pos.x + 0.4, y: s.pos.y, got: false, gold: true }];
  step(s);
  assert.deepEqual(drain(s).filter((e) => e.type === 'fly').map((e) => e.points), [3, 10]);
});

test('a rotten vine allows one swing back, then snaps and drops the monkey', () => {
  const s = started();
  run(s, (g) => g.mode === 'vine');
  const vine = s.cur;
  vine.kind = 'rotten';
  s.limb = 2; // hanging by a foot
  // Keep holding: forward, back, forward again, and it gives way at the top.
  press(s);
  const ev = run(s, (g, e) => e.some((x) => x.type === 'snap'));
  assert.equal(s.turns, 3);
  assert.equal(ev.filter((e) => e.type === 'release').length, 1);
  assert.ok(!ev.some((e) => e.type === 'kick'), 'a vine that snaps gives nothing to kick off');
  assert.equal(s.mode, 'flight');
  assert.equal(vine.broken, true);
  // The stump cannot be grabbed again, however long the thumb stays down.
  run(s, (g) => g.mode !== 'flight');
  assert.notEqual(s.cur, vine);
  // It always snaps at the top of a forward swing, even when the monkey took hold at the back of one.
  // (At the back it could drop the monkey onto the vine before, with the stump and a gap too wide ahead.)
  const back = started();
  const rotten = Object.assign(secondVine(back), { kind: 'rotten' });
  flying(back, { x: rotten.x - 1.5, y: 3 }, { x: -0.2, y: 0 });
  press(back);
  const snapped = run(back, (g, e) => e.some((x) => x.type === 'snap')).find((e) => e.type === 'snap');
  assert.ok(snapped.theta > 0.3, `snapped at ${snapped.theta.toFixed(2)}`);
  assert.equal(back.tops, 2);
});

test('the jungle varies its vines, heights and gaps, and never asks for a gap a full swing cannot cross', () => {
  for (const tweak of [{}, { pumpMax: 60 }, { gapStart: 1, gapEnd: 1, gapJitter: 0.5 }, { lenMin: 2.4, boughMax: 3 }]) {
    const p = { ...defaultParams(), ...tweak };
    const s = started(11, p);
    s.safe = false; // thumb up and nothing grabbed: the monkey is only carried along
    // As if in full flow at a fast pace, so that fireflies are laid along both lines.
    s.streak = 8;
    s.pace = 12.5;
    const seen = new Map();
    const seenFlies = new Set();
    const gaps = [];
    // Walk the monkey far through the jungle, checking each stretch as it grows.
    for (let x = 100; x <= 700; x += 40) {
      s.pos.x = x;
      step(s);
      for (let i = 1; i < s.vines.length; i++) {
        const a = s.vines[i - 1];
        const b = s.vines[i];
        if (seen.has(b.id) || a.id === 0) continue;
        seen.set(b.id, b);
        const gap = b.x - a.x;
        gaps.push(gap);
        const where = `gap ${gap.toFixed(2)} from a vine y ${a.y.toFixed(1)} len ${a.len.toFixed(1)} to one y ${b.y.toFixed(1)} len ${b.len.toFixed(1)}`;
        // Within what a full swing can cross from the highest, shortest grip there is,
        assert.ok(gap <= fairGap(p, a, b) + 1e-9, where);
        assert.ok(fairGap(p, a, b) < maxReachableGap(p, MIN_RADIUS, b.y + b.len - a.y));
        // and not so close and high that a grip at the tip must fly under it.
        if (a.kind !== 'rotten') assert.ok(canReach(p, a, a.len + HANG, b, gap), `low grip: ${where}`);
        // A monkey hanging by a foot kicks as it goes, so its full swing can carry too far:
        // some swing up to a full one must still get it there, from the highest grip and the lowest.
        const top = a.kind === 'rotten' ? p.pumpMax - 10 : p.pumpMax;
        for (const radius of [MIN_RADIUS, a.len + HANG]) {
          let ok = false;
          for (let amp = top; amp >= 20 && !ok; amp -= 4) ok = canReach(p, a, radius, b, gap, amp, true);
          assert.ok(ok, `by foot from ${radius.toFixed(1)} down the vine: ${where}`);
        }
        // A monkey hanging from the tip keeps its body out of the river.
        assert.ok(b.len >= 2.8 && b.y + b.len + HANG < p.riverY);
        assert.ok(!(a.kind === 'rotten' && b.kind === 'rotten'));
      }
      // Fireflies hang in the air between the canopy and the river.
      assert.ok(s.flies.every((f) => f.y > 0 && f.y < p.riverY));
      for (const f of s.flies) if (!f.gold) seenFlies.add(f.fast);
    }
    const vines = [...seen.values()];
    const spread = (list) => Math.max(...list) - Math.min(...list);
    assert.ok(vines.length > 80);
    assert.ok(spread(vines.map((v) => v.len)) > 2, 'vine lengths barely differ');
    assert.ok(spread(vines.map((v) => v.y)) > 1.5, 'vines all hang from the same height');
    assert.ok(spread(gaps) > 2, 'gaps barely differ');
    // Some wide gaps get an extra vine between, for a choice of route.
    assert.ok(vines.some((v) => v.extra) && vines.some((v) => v.kind === 'rotten'));
    assert.deepEqual([...seenFlies].sort(), [false, true], 'fireflies along the high line and the fast one');
  }
  // A player who simply holds and goes gets through every jungle tried.
  for (const seed of [1, 2, 3, 4, 5]) assert.equal(runBot({ grab: 'early', vines: 60, seed }).dead, false, `jungle ${seed}`);
});

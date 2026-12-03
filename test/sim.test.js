import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, HANG, MIN_RADIUS, STOREY, createGame, defaultParams, press, lift, step, bodyPos, canReach, candidate, fairGap, maxReachableGap, multiplier, pairCandidate, reachesNext, riverLevel, swingG, tipOf, drawReady } from '../src/sim.js';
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
  s.ignoreIds = [];
  s.pos = { ...pos };
  s.vel = { ...vel };
  s.facing = vel.x >= 0 ? 1 : -1;
  return s;
}

/** The second vine of the run, made a plain one of a known shape, hung straight from the canopy. `lean`: tied back that far (rad). */
function secondVine(s, len = 4.5, lean = 0) {
  return Object.assign(s.vines[1], { y: 0, len, lean, kind: 'plain', extra: false });
}

/** Carries the monkey along with the thumb up until the jungle has grown a vine that `want` picks, and returns it. */
function walkTo(s, want) {
  s.safe = false;
  for (let x = 0; x <= 800; x += 20) {
    s.pos.x = x;
    s.pos.y = 3;
    s.vel = { x: 0, y: 0 };
    step(s);
    const found = s.vines.find((v) => v.x > x && want(v));
    if (found) return found;
  }
  assert.fail('the jungle never grew that vine');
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
    Object.assign(s.vines[2], { y: 0, len: 4.5, lean: 0, kind: 'plain' });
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
  // A vine that is tied back is pulled free by the grab with the body far behind where it hangs from. The swing
  // starts high, so a slow monkey gets a far wider first swing from it than from a vine that hangs straight.
  const firstSwing = (lean) => {
    const s = started(3, { ...defaultParams(), pumpAccel: 0 });
    const vine = secondVine(s, 5, lean);
    const end = tipOf(vine);
    flying(s, { x: end.x - 2.2, y: end.y - 1.2 }, { x: 5, y: 0 });
    press(s);
    const caught = run(s, (g) => g.mode === 'vine').find((e) => e.type === 'catch');
    assert.ok(Math.abs(caught.lean - lean) < 1e-9 && vine.lean === 0, 'once grabbed it hangs straight');
    const from = s.theta;
    run(s, (g) => g.omega <= 0);
    return { from, to: s.theta };
  };
  const straight = firstSwing(0);
  const tied = firstSwing(0.6);
  assert.ok(tied.from < straight.from - 0.4, `starts ${tied.from.toFixed(2)} against ${straight.from.toFixed(2)}`);
  assert.ok(tied.to > straight.to + 0.3 && tied.to > 0.8, `swings to ${tied.to.toFixed(2)} against ${straight.to.toFixed(2)}`);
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
    // (With no catapults and nothing upstairs: this is about one vine after another.)
    const runs = [1, 2, 3, 4].map((seed) => runBot({ grab, vines: 40, seed, params: { ...defaultParams(), slingEvery: 0, roadLen: 0 } }));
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
  // On its first swing the river stays where it rests. The end of that swing is the first warning: three to go.
  const firstSwing = run(low, (g) => g.turns >= 1);
  assert.equal(low.rise, 0);
  assert.deepEqual(firstSwing.filter((e) => e.type === 'warn').map((e) => e.left), [3]);
  // One swing back, and a second: the river only creeps, and never deep enough to take the monkey off.
  const creep = run(low, (g) => g.tops >= 3);
  assert.equal(low.mode, 'vine');
  // Each forward swing it finishes is counted out loud, so the flood is no surprise: three to go, two, one.
  assert.deepEqual(creep.filter((e) => e.type === 'warn').map((e) => e.left), [2, 1]);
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
  drain(again);
  flying(again, { x: held.x - 0.3, y: 3 }, { x: 0.5, y: 0 });
  step(again);
  assert.ok(again.cur === held && again.dawdling && again.swings === 3);
  // And a swing spent that way is counted out loud like any other: one to go.
  assert.deepEqual(drain(again).filter((e) => e.type === 'warn').map((e) => e.left), [1]);
  // The river cannot reach a vine of the storey above, and never rises under one. What ends a wait up there is the
  // monkey's grip: after as many forward swings as the river allows below, it slips at the top of a swing and falls.
  const up = started();
  const highVine = { id: 900, x: 30, y: -STOREY, len: 6, lean: 0, kind: 'plain', broken: false, extra: false, up: true };
  up.vines.splice(up.vines.findIndex((v) => v.x > highVine.x), 0, highVine);
  flying(up, { x: 29, y: -STOREY + 4 }, { x: 6, y: 0 });
  press(up);
  const waited = run(up, (g, e) => e.some((x) => x.type === 'slip'), 30);
  assert.ok(waited.find((e) => e.type === 'catch').up && !waited.some((e) => e.type === 'rise'));
  assert.ok(up.mode === 'flight' && up.rise === 0 && up.swings >= p.riseSwings && up.vel.y >= 0);
  // A risen river is still water: a fast flat fall skips off it where it now stands.
  const risen = flying(started(), { x: 0, y: p.riverY - 1.5 }, { x: p.skipSpeed + 2, y: 3 });
  risen.rise = 1.2;
  const skip = run(risen, (g, e) => e.some((x) => x.type === 'skip')).find((e) => e.type === 'skip');
  assert.ok(skip.y < p.riverY - 0.8 && Math.abs(skip.y - riverLevel(risen)) < 0.05);
});

test('the stretch: a catapult holds the monkey and throws it into the storey above, and a springy vine bounces it higher each time', () => {
  // A catapult, as the jungle grows it: two vines drawn back to one knot, and stretched already.
  // Flown into with the thumb down, anywhere near the knot: the lead hand takes the vine further on, the last foot the nearer one.
  // (`seed`: which jungle. `dir`: flown into forwards, or backwards from beyond it.)
  const into = (seed = 5, dir = 1) => {
    const c = started(seed);
    const first = walkTo(c, (v) => v.kind === 'sling');
    const second = c.vines.find((v) => v.id === first.mate);
    const knot = tipOf(first);
    assert.ok(second.x > first.x && second.lean > first.lean && second.mate === first.id);
    assert.ok(Math.hypot(knot.x - tipOf(second).x, knot.y - tipOf(second).y) < 1e-6, 'both vines end at the knot');
    flying(c, { x: knot.x - 2.2 * dir, y: knot.y - 0.9 }, { x: 9 * dir, y: 2.5 });
    press(c);
    const taken = run(c, (g) => g.mode !== 'flight', 1).find((e) => e.type === 'catch');
    assert.ok(c.mode === 'stretch' && c.cocked && taken.stretch && taken.sling);
    assert.deepEqual(c.pair.map((e) => [e.vine.id, e.limb]), [[second.id, 0], [first.id, 3]]);
    // Its vines can be taken this way once: from now on they are two ordinary ones.
    assert.ok(first.spent && second.spent && first.lean === 0 && second.lean === 0);
    return { c, second };
  };
  const { c, second } = into();
  // It holds the monkey. The knot is tied down and takes up the speed the monkey brought; nothing throws it while the thumb is down.
  const held = run(c, (g) => g.stretchT > 0.4, 1);
  assert.ok(c.mode === 'stretch' && Math.hypot(c.vel.x, c.vel.y) < 0.1 && !held.some((e) => e.type === 'fling' || e.type === 'taut'));
  // There the monkey rocks, drawing the vines further and letting them back. The top of the draw is announced, and comes round again.
  run(c, (g, ev) => ev.some((e) => e.type === 'taut'), 1);
  assert.ok(drawReady(c) && c.stretchT > 0.5 && c.stretchT < c.p.slingRock / 2);
  run(c, (g) => !drawReady(g), 1);
  run(c, (g, ev) => ev.some((e) => e.type === 'taut'), 2);
  assert.ok(c.stretchT > c.p.slingRock);
  // (It is let go of here on the ring itself, the earliest and weakest throw the ring allows.)
  // Letting go cuts it loose. The vines throw the monkey forward and up with what they stored, about the speed a
  // monkey at rest is promised, and it flies once they are slack: no second let-go is needed.
  lift(c);
  assert.ok(c.fired && c.mode === 'stretch' && drain(c).some((e) => e.type === 'fire'));
  const thrown = run(c, (g) => g.mode === 'flight', 1).find((e) => e.type === 'fling');
  const out = Math.hypot(c.vel.x, c.vel.y);
  assert.ok(thrown.sling && c.vel.x > 6 && c.vel.y < -14 && out > 0.8 * c.p.slingPower && out < 1.05 * c.p.slingPower, `thrown at ${c.vel.x.toFixed(1)}, ${c.vel.y.toFixed(1)}`);
  // The throw carries it through the canopy into the storey above, where a high road begins.
  run(c, (g) => g.pos.y < -2, 2);
  const road = c.vines.filter((v) => v.up && !v.liana && v.x > second.x && v.x < second.x + 40);
  assert.ok(road.length >= 2 && road.every((v) => v.y <= -STOREY + 5 && v.lean > 0), `${road.length} vines upstairs`);
  press(c);
  const high = run(c, (g) => g.mode !== 'flight', 3).find((e) => e.type === 'catch');
  assert.ok(c.mode === 'vine' && high.up && c.cur === road[0], 'the throw reaches the first vine of its road');
  // A grab up there scores double.
  assert.equal(high.points, Math.round(c.cur.x - second.x) * high.mult * 2);
  // Let go at once, the catapult is barely drawn: the throw is a hop that stays under the canopy.
  const soon = into().c;
  lift(soon);
  run(soon, (g) => g.mode === 'flight', 1);
  run(soon, (g) => g.vel.y >= 0, 2);
  assert.ok(soon.pos.y > 0 && soon.vel.x > 5, `topped out at ${soon.pos.y.toFixed(1)}`);
  // The road suits every let-go the ring allows, in other jungles too, and the throw is the same whichever way
  // the monkey came to the catapult: every monkey is thrown from the same place by the knot.
  const onRing = (seed, dir) => {
    const { c: g, second: far } = into(seed, dir);
    run(g, (x, ev) => ev.some((e) => e.type === 'taut'), 1);
    lift(g);
    run(g, (x) => x.mode === 'flight', 1);
    const vel = { ...g.vel };
    run(g, (x) => x.pos.y < -1.5, 2);
    press(g);
    run(g, (x) => x.mode !== 'flight', 3);
    assert.ok(g.mode === 'vine' && g.cur === g.vines.find((v) => v.up && !v.liana && v.x > far.x), `jungle ${seed}: the ring's throw misses the road`);
    return vel;
  };
  for (const seed of [22, 7]) onRing(seed, 1);
  const fore = onRing(5, 1);
  const aft = onRing(5, -1);
  assert.ok(Math.hypot(fore.x - aft.x, fore.y - aft.y) < 1e-9);
  // Vines too weak to throw the monkey clear (the sliders turned right down while it hangs there) still let it go:
  // the throw has its time, and then the monkey flies with the speed it has.
  const weak = into().c;
  Object.assign(weak.p, { stretchPeriod: 1.2, slingPower: 8, period: 1 });
  lift(weak);
  run(weak, (g) => g.mode === 'flight', 1);
  // The power slider tells on a catapult that already holds the monkey: turned down, the same let-go on the ring is a far weaker throw.
  const tame = into().c;
  tame.p.slingPower = 8;
  run(tame, (g, ev) => ev.some((e) => e.type === 'taut'), 1);
  lift(tame);
  run(tame, (g) => g.mode === 'flight', 1);
  assert.ok(Math.hypot(tame.vel.x, tame.vel.y) < 9, `thrown at ${tame.vel.x.toFixed(1)}, ${tame.vel.y.toFixed(1)}`);
  // Never let go of, it throws nobody: the river is its clock too. It counts its warnings out, three, two, one,
  // and only then floods.
  const stuck = into().c;
  const drowned = run(stuck, (g) => g.mode === 'dead', 20);
  assert.ok(!drowned.some((e) => e.type === 'fling'));
  assert.deepEqual(drowned.filter((e) => e.type === 'warn').map((e) => e.left), [3, 2, 1]);
  assert.ok(drowned.findIndex((e) => e.type === 'rise' && e.flood) > drowned.findLastIndex((e) => e.type === 'warn'));
  assert.equal(drowned.at(-1).cause, 'swept');
  // A springy vine, as the jungle grows it: one coiled vine tied well back, hung as an extra. It can be taken anywhere along it.
  const spring = () => {
    const g = started(12);
    const vine = walkTo(g, (v) => v.kind === 'bungee');
    assert.ok(vine.extra && vine.lean > 0.6 && !vine.spent);
    const mid = { x: vine.x - 2.5 * Math.sin(vine.lean), y: vine.y + 2.5 * Math.cos(vine.lean) };
    flying(g, { x: mid.x - 1.4, y: mid.y - 0.2 }, { x: 4, y: 9 });
    // With the thumb up it is on offer: hands and feet on the one vine, near its end, the feet lower down.
    const offer = pairCandidate(g);
    assert.deepEqual([offer.front.vine.id, offer.front.limb, offer.back.vine.id, offer.back.limb, offer.sling], [vine.id, 0, vine.id, 3, false]);
    assert.ok(offer.back.at.y > offer.front.at.y + 0.5);
    press(g);
    step(g);
    const caught = drain(g).find((e) => e.type === 'catch');
    assert.ok(g.mode === 'stretch' && g.cocked && caught.stretch && !caught.sling && caught.points > 0);
    assert.ok(vine.spent && vine.lean === 0, 'taken that way once: afterwards it hangs straight, an ordinary vine');
    return g;
  };
  // It holds a monkey that fell onto it, and takes up the fall: nothing throws it while the thumb is down.
  const b = spring();
  const hung = run(b, (g) => g.stretchT > 0.25, 1);
  assert.ok(Math.hypot(b.vel.x, b.vel.y) < 0.5 && !hung.some((e) => e.type === 'fling' || e.type === 'taut'));
  // There the monkey bounces, and each bounce draws the vine further than the last: three rings, each for a higher draw.
  const rings = run(b, (g, ev) => ev.filter((e) => e.type === 'taut').length >= 3, 5).filter((e) => e.type === 'taut');
  assert.deepEqual(rings.map((e) => e.bounce), [0, 1, 2]);
  assert.ok(rings[0].draw < rings[1].draw - 0.1 && rings[1].draw < rings[2].draw - 0.1 && !rings[0].sling);
  // Let go at the top of the third bounce, it is thrown forward and up with all the vine stores, and flies by itself.
  const place = b.dist;
  lift(b);
  const fired = drain(b).find((e) => e.type === 'fire');
  assert.ok(!fired.sling && fired.bounce === 2);
  const far = run(b, (g) => g.mode === 'flight', 1).find((e) => e.type === 'fling');
  const reach = (g) => g.vel.x * ((2 * -g.vel.y) / (swingG(g.p) * g.p.flightG));
  assert.ok(!far.sling && b.vel.x > 9 && b.vel.y < -6 && Math.hypot(b.vel.x, b.vel.y) > 0.8 * b.p.bungeePower, `thrown at ${b.vel.x.toFixed(1)}, ${b.vel.y.toFixed(1)}`);
  assert.equal(b.throws, 0, 'only a catapult counts as a catapult');
  const long = reach(b);
  // It reaches over the vines beyond it, so it counts for distance from where its end hung: the vine the throw
  // lands on is further on, scores, and keeps the row of grabs going.
  const row = b.streak;
  press(b);
  const next = run(b, (g) => g.mode !== 'flight', 3).find((e) => e.type === 'catch');
  assert.ok(b.dist > place && next.points > 0 && b.streak === row + 1, `${next.points} points, a row of ${b.streak} after ${row}`);
  // Let go on the first ring, the throw is a short hop: a third as far.
  const hop = spring();
  run(hop, (g, ev) => ev.some((e) => e.type === 'taut'), 1);
  lift(hop);
  run(hop, (g) => g.mode === 'flight', 1);
  assert.ok(hop.vel.x > 5 && reach(hop) < long * 0.5, `a hop of ${reach(hop).toFixed(1)} against ${long.toFixed(1)}`);
  // Never let go of, it throws nobody, and the river ends the wait as it does on a catapult: even on the shortest
  // springy vine there is, which holds the monkey higher than the flood can get deep over, with the sweep slider at its most.
  const sat = spring();
  sat.p.sweepDepth = 1;
  sat.seat.y = 1.5;
  const sunk = run(sat, (g) => g.mode === 'dead', 30);
  assert.ok(!sunk.some((e) => e.type === 'fling') && sunk.some((e) => e.type === 'warn'));
  assert.equal(sunk.at(-1).cause, 'swept');
  // Scripted players that simply hold and go are thrown by every catapult, take the high roads and get through.
  // One that reacts late gets up there too.
  const keen = [1, 2, 3].map((seed) => runBot({ grab: 'early', vines: 60, seed }));
  assert.ok(keen.every((r) => !r.stuck) && keen.filter((r) => !r.dead).length >= 2);
  assert.ok(keen.every((r) => r.roads >= 2 && r.ups >= 4 && r.highTime > r.time * 0.15), keen.map((r) => `${r.roads} roads, ${r.ups} grabs, ${((100 * r.highTime) / r.time).toFixed(0)}% high`).join('; '));
  const sloppy = [1, 2, 3, 4, 5, 6].map((seed) => runBot({ grab: 'sloppy', vines: 60, seed }));
  assert.ok(sloppy.reduce((n, r) => n + r.ups, 0) >= 6);
});

test('grabs in a row multiply the score; swinging back to build speed ends the row', () => {
  // One vine after another, with nothing that holds the monkey or throws it over the fireflies below: no catapults,
  // nothing upstairs, no springy vines.
  const params = { ...defaultParams(), slingEvery: 0, roadLen: 0, bungeeRate: 0 };
  const go = runBot({ grab: 'early', vines: 40, params });
  const wait = runBot({ grab: 'early', patient: true, vines: 40, params });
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
  // A player in flow lets go sooner and flies under those arcs. For that player the jungle lays most fireflies
  // along the flight it has been making: its own grip, let-go and speed. It takes its share too.
  assert.ok(go.fastSeen > go.fliesSeen / 3 && go.fastSeen > wait.fastSeen * 3, `on the fast line: ${go.fastSeen} of ${go.fliesSeen}, against ${wait.fastSeen} for the player who waits`);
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
  let lianaCount = 0;
  let springyCount = 0;
  for (const tweak of [{}, { pumpMax: 60 }, { gapStart: 1, gapEnd: 1, gapJitter: 0.5 }, { lenMin: 2.4, boughMax: 3 }, { riverY: 6, boughMax: 3 }]) {
    const p = { ...defaultParams(), ...tweak };
    const s = started(11, p);
    s.safe = false; // thumb up and nothing grabbed: the monkey is only carried along
    // As if in full flow at a fast pace, so that fireflies are laid along both lines.
    s.streak = 8;
    s.pace = 12.5;
    const seen = new Map();
    const ups = new Map();
    const seenFlies = new Set();
    const gaps = [];
    // Walk the monkey far through the jungle, checking each stretch as it grows.
    for (let x = 100; x <= 700; x += 40) {
      s.pos.x = x;
      step(s);
      // The first storey: every vine but the lianas and the high roads, which promise nothing. A springy vine reaches
      // over the vines beyond it and is left by its throw, so it is not a link in the chain either: it is only
      // promised that the vine before its end can get to it.
      const low = s.vines.filter((v) => !v.up && v.kind !== 'bungee');
      for (const b of s.vines.filter((v) => v.kind === 'bungee' && !seen.has(v.id))) {
        const a = low.findLast((v) => v.x < tipOf(b).x);
        seen.set(b.id, b);
        if (a) assert.ok(canReach(p, a, MIN_RADIUS, b, b.x - a.x) && canReach(p, a, a.len + HANG, b, b.x - a.x), `a springy vine out of reach at ${b.x.toFixed(0)}`);
      }
      for (const v of s.vines) if (v.up) ups.set(v.id, v);
      for (let i = 1; i < low.length; i++) {
        const a = low[i - 1];
        const b = low[i];
        if (seen.has(b.id) || a.id === 0) continue;
        seen.set(b.id, b);
        // A catapult's second vine belongs to its first: it is not the next vine to be reached.
        if (b.mate === a.id) continue;
        const gap = b.x - a.x;
        gaps.push(gap);
        const where = `gap ${gap.toFixed(2)} from a vine y ${a.y.toFixed(1)} len ${a.len.toFixed(1)} to a ${b.kind} one y ${b.y.toFixed(1)} len ${b.len.toFixed(1)} lean ${b.lean.toFixed(2)}`;
        // The gap to its free end is within what a full swing can cross from the highest, shortest grip there is,
        assert.ok(tipOf(b).x - a.x <= fairGap(p, a, b) + 1e-9, where);
        assert.ok(fairGap(p, a, b) < maxReachableGap(p, MIN_RADIUS, tipOf(b).y - a.y));
        // and such a swing does meet it, however it leans; nor is it so close and high that a grip at the tip must fly under it.
        // (After a rotten vine, which allows one swing back, by a swing that much smaller.)
        const swing = a.kind === 'rotten' ? p.pumpMax - 10 : p.pumpMax;
        assert.ok(canReach(p, a, MIN_RADIUS, b, gap, swing) && canReach(p, a, a.len + HANG, b, gap, swing), `high and low grip: ${where}`);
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
      assert.ok(s.flies.every((f) => f.up || (f.y > 0 && f.y < p.riverY)));
      for (const f of s.flies) if (!f.gold && !f.up) seenFlies.add(f.fast);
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
    // Most vines are tied back towards the monkey, some hang straight, and later on a few lean away.
    const tied = vines.filter((v) => v.lean > 0.1).length;
    assert.ok(tied > vines.length * 0.4 && vines.some((v) => v.lean === 0) && vines.some((v) => v.lean < 0), `${tied} of ${vines.length} tied back`);
    // Catapults come every so often, and springy vines only as extras: never on the way a monkey has to go.
    // Every catapult starts a high road: its second vine is followed by vines of the storey above.
    const firsts = vines.filter((v) => v.kind === 'sling' && v.mate > v.id);
    assert.ok(firsts.length >= 4);
    for (const v of firsts) assert.ok([...ups.values()].some((u) => !u.liana && u.x > v.x && u.x < v.x + 25), `no road after the catapult at ${v.x.toFixed(0)}`);
    springyCount += vines.filter((v) => v.kind === 'bungee').length;
    assert.ok(vines.every((v) => v.kind !== 'bungee' || (v.extra && v.lean > 0.6)));
    // The storey above: lianas from the leaf layer over the canopy that reach down into the first storey, and
    // high roads whose vines hang from that layer or from boughs under it. Fireflies lie along the ways up there.
    const high = [...ups.values()];
    const lianas = high.filter((v) => v.liana);
    lianaCount += lianas.length;
    assert.ok(lianas.every((v) => v.y === -STOREY && tipOf(v).y > 2.5 && v.y + v.len + HANG < p.riverY - 1));
    const roads = high.filter((v) => !v.liana);
    assert.ok(roads.length >= 8 && roads.every((v) => v.y >= -STOREY && v.y <= -STOREY + 5 && v.lean > 0), `${roads.length} vines on high roads`);
  }
  assert.ok(lianaCount >= 2 && springyCount >= 2, `${lianaCount} lianas, ${springyCount} springy vines`);
  // With every slider where it starts, springy vines do turn up (they are few: this jungle's first is 143 BL in).
  assert.ok(walkTo(started(12), (v) => v.kind === 'bungee').extra);
  // With the sliders for them at nothing, there are no catapults and nothing hangs upstairs. A catapult too weak
  // to throw a monkey through the canopy starts no road, so it is not hung either.
  // (Roads turned off by themselves take the catapults with them: a catapult always starts a road.)
  for (const off of [{ slingEvery: 0, roadLen: 0 }, { roadLen: 0 }, { slingPower: 8 }]) {
    const plain = started(11, { ...defaultParams(), ...off });
    walkTo(plain, (v) => v.x > 600);
    assert.ok(plain.vines.every((v) => v.kind !== 'sling') && plain.vines.every((v) => !v.up || off.slingPower), JSON.stringify(off));
  }
  // A player who simply holds and goes gets through every jungle tried.
  for (const seed of [1, 2, 3, 4, 5]) assert.equal(runBot({ grab: 'early', vines: 60, seed }).dead, false, `jungle ${seed}`);
});

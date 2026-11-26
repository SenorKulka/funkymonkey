// A scripted player for tuning and for the tests: it lets go as soon as the
// flight would meet the next vine, and holds again early (the lead hand
// grabs) or late (a foot grabs).
//
// `npm run bot` prints one long run of each player, then how each fares over
// 40 jungles. A run must end by finishing or by falling: one that does
// neither is a player stuck on a vine, which the jungle must never allow.
import { DT, createGame, defaultParams, press, lift, step, candidate, pairCandidate, reachesNext, swingG } from '../src/sim.js';

const STUCK_AFTER = 60; // seconds

/** Will a limb still reach a vine a moment from now, if the monkey just flies on? */
function reachSoon(s, ahead = 0.04) {
  const g = swingG(s.p) * s.p.flightG;
  const then = { ...s, pos: { x: s.pos.x + s.vel.x * ahead, y: s.pos.y + s.vel.y * ahead + 0.5 * g * ahead * ahead }, vel: { x: s.vel.x, y: s.vel.y + g * ahead } };
  return candidate(then) !== null;
}

/**
 * @param {object} o
 * @param {'early'|'late'|'low'|'sloppy'|'stretch'|'never'} o.grab  when the bot holds again in flight.
 *   early: the moment a limb can reach. late: once the body has passed the vine, or at the last moment it can.
 *   low: as far down the vine as it can, at the last moment a limb still reaches.
 *   sloppy: up to 0.2 s after a limb can reach, and it also lets go up to 0.2 s later than it could.
 *   stretch: lets a vine go by when another hangs close beyond it, and holds once between the two; otherwise holds early.
 * Stretched between two vines (on purpose or not), every player lets go once the vines have thrown it and the throw would
 * reach a vine ahead. If none would, it holds on until the bounce has died and it is left hanging from the vine further on.
 * @param {boolean} [o.patient]  true: build a full swing before letting go (but never wait on a rotten vine)
 * @param {boolean} [o.leave]    false: never let go of a vine. The river must end that run.
 * @param {number} [o.vines]     stop after this many grabs
 */
export function runBot({ grab = 'early', patient = false, leave = true, vines = 60, seed = 7, params = defaultParams(), maxSeconds = 600 } = {}) {
  const s = createGame(params, seed);
  const log = { limbs: [], kinds: [], extras: 0, kept: [], speeds: [], waits: [], gaps: [], lens: [], carries: [], dead: false, stuck: false, cools: 0, snaps: 0, skips: 0, fastSeen: 0, fastGot: 0, stretches: 0, flings: [], drops: 0 };
  press(s);
  lift(s);
  let peak = 0;
  let caughtAt = 0;
  let lastX = 0;
  const passed = new Set();
  // The sloppy player's dice.
  let dice = seed * 9301 + 49297;
  const roll = () => ((dice = (dice * 9301 + 49297) % 233280) / 233280);
  let lateBy = 0; // how long the sloppy player dithers before letting go
  let readyAt = -1;
  let reactBy = 0; // how long the sloppy player takes to hold once a limb can reach
  let inReachAt = -1;
  let snapped = false; // has a rotten vine dropped the monkey since its last grab?
  let flying = null; // the flight velocity just before a grab
  let visit = null; // the grab in hand: how steeply the monkey came down on it, and how fast
  let stretchIn = 0; // speed brought into the stretch
  let stretchY = 0;
  for (let i = 0; i < maxSeconds / DT; i++) {
    if (s.mode === 'stretch') {
      if (!s.held) press(s);
      // Let go once the vines have thrown the monkey (both are slack again) and the throw would reach a vine ahead.
      // Otherwise hold on: the bounce dies down and the monkey is left hanging from the vine further on.
      const thrown = s.vel.y < -0.5 && s.pair.every((e) => e.ext === 0) && reachesNext(s);
      if (thrown && readyAt < 0) {
        readyAt = s.t;
        lateBy = grab === 'sloppy' ? roll() * 0.2 : 0;
      }
      if (readyAt >= 0 && s.t - readyAt >= lateBy) {
        lift(s);
        readyAt = -1;
        reactBy = grab === 'sloppy' ? roll() * 0.2 : 0;
        inReachAt = -1;
      }
    } else if (s.mode === 'vine') {
      if (!s.held) press(s);
      peak = Math.max(peak, Math.abs(s.theta));
      // The patient player builds a full swing first, except on a rotten vine, which it leaves as soon as it can.
      const full = !patient || s.cur.kind === 'rotten' || peak > ((s.p.pumpMax - 6) * Math.PI) / 180;
      const can = leave && s.theta > 0.25 && full && reachesNext(s);
      if (can && readyAt < 0) {
        readyAt = s.t;
        lateBy = grab === 'sloppy' ? roll() * 0.2 : 0;
      }
      if (!can && s.omega <= 0) readyAt = -1;
      if (readyAt >= 0 && s.t - readyAt >= lateBy && s.omega > 0) {
        log.waits.push(s.t - caughtAt);
        lift(s);
        peak = 0;
        readyAt = -1;
        reactBy = grab === 'sloppy' ? roll() * 0.2 : 0;
        inReachAt = -1;
      }
    } else if (s.mode === 'flight' && grab !== 'never' && !s.held) {
      const c = candidate(s);
      if (c && inReachAt < 0) inReachAt = s.t;
      const gone = c && (s.pos.x - c.vine.x) * s.facing >= 0.3;
      const lastChance = c && s.pos.y + s.vel.y * 0.05 > c.vine.y + c.vine.len + s.p.reach * 0.4;
      // The last moment: one more step and no limb would reach any vine.
      const leaving = c && (grab === 'low' || grab === 'stretch') && !reachSoon(s);
      // The stretching player lets a vine go by when another hangs close enough beyond it to stretch to, and holds once
      // between the two. If the stretch never comes, it grabs at the last moment a limb reaches. Otherwise it holds early.
      const span = 3 * s.p.limbGap + 2 * s.p.stretchReach - 0.3;
      const hope = c && grab === 'stretch' && s.p.stretchOn && c.vine.kind !== 'rotten' && s.vines.some((v) => !v.broken && v.kind !== 'rotten' && (v.x - c.vine.x) * s.facing >= 3 * s.p.limbGap && (v.x - c.vine.x) * s.facing <= span);
      if (grab === 'stretch' ? pairCandidate(s) || (c && !hope) || lastChance || leaving : grab === 'late' ? gone || lastChance : grab === 'low' ? lastChance || leaving : inReachAt >= 0 && s.t - inReachAt >= reactBy) press(s);
    }
    if (s.mode === 'flight') flying = { x: s.vel.x, y: s.vel.y };
    step(s);
    for (const e of s.events) {
      // What a visit to a vine does to the monkey's speed: the speed it leaves with over the speed it came with.
      if (e.type === 'catch') visit = { limb: e.limb, slope: flying.y / Math.max(0.1, Math.abs(flying.x)), speedIn: Math.hypot(flying.x, flying.y) };
      if (e.type === 'release' && visit && s.turns === 0) log.carries.push({ ...visit, carry: Math.hypot(s.vel.x, s.vel.y) / Math.max(0.1, visit.speedIn) });
      if (e.type === 'catch') {
        // A stretch counts as a grab of the vine further on.
        const held = s.cur || s.pair.reduce((a, b) => (b.vine.x > a.vine.x ? b : a)).vine;
        log.limbs.push(e.limb);
        log.kinds.push(e.kind);
        if (e.extra) log.extras++;
        log.kept.push(e.kept);
        log.speeds.push(e.speed);
        log.gaps.push(held.x - lastX);
        log.lens.push(held.len);
        lastX = held.x;
        caughtAt = s.t;
        if (e.stretch) {
          log.stretches++;
          stretchIn = { x: flying.x, y: flying.y };
          stretchY = s.pos.y;
        }
        // Fireflies the monkey has passed (the game forgets them once they are far behind).
        for (const f of s.flies) if (f.x < held.x && !f.gold) passed.add(f);
        log.fastSeen = [...passed].filter((f) => f.fast).length;
        log.fastGot = [...passed].filter((f) => f.fast && f.got).length;
      }
      // What a stretch did: the velocity it was brought in at and thrown out at, and how high the throw went.
      if (e.type === 'fling') log.flings.push({ vin: stretchIn, vout: { x: e.vx, y: e.vy }, y: stretchY, top: e.y, peak: e.y, open: true });
      if (e.type === 'settle') log.drops++; // held on until the bounce died
      if (e.type === 'cool') log.cools++;
      if (e.type === 'snap') log.snaps++;
      if (e.type === 'catch') snapped = false;
      if (e.type === 'snap') snapped = true;
      // Why the run ended: swept off a vine by the risen river, dropped by a rotten vine, or a plain fall.
      if (e.type === 'splash') log.cause = e.cause === 'swept' ? 'swept' : snapped ? 'snap' : 'fell';
      if (e.type === 'skip') log.skips++;
      if (e.type === 'splash') log.dead = true;
    }
    s.events.length = 0;
    const fl = log.flings.at(-1);
    if (fl && fl.open) {
      if (s.mode === 'flight' && s.vel.y < 0) fl.peak = Math.min(fl.peak, s.pos.y);
      else fl.open = false;
    }
    // A minute without a grab or a fall: the player is stuck, which the jungle must never allow.
    if (s.t - caughtAt > STUCK_AFTER) log.stuck = true;
    if (log.dead || log.stuck || log.limbs.length >= vines) break;
  }
  log.dist = s.dist;
  log.score = s.score;
  log.flies = s.flyCount - s.goldCount;
  log.gold = s.goldCount;
  log.fliesSeen = passed.size;
  log.time = s.t;
  return log;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const pad = (v, n) => String(v).padStart(n);
  for (const grab of ['early', 'late', 'sloppy', 'stretch']) {
    for (const patient of [false, true]) {
      const r = runBot({ grab, patient });
      console.log(
        `${grab.padEnd(5)} ${patient ? 'patient' : 'eager  '} grabs=${pad(r.limbs.length, 3)} dead=${String(r.dead).padEnd(5)} ` +
          `dist=${pad(r.dist.toFixed(0), 4)} score=${pad(r.score, 5)} time=${pad(r.time.toFixed(1), 6)}s ` +
          `on vine=${avg(r.waits).toFixed(2)}s speed kept=${(avg(r.kept.slice(1)) * 100).toFixed(0)}% swing speed=${avg(r.speeds.slice(1)).toFixed(1)} ` +
          `swing-backs=${pad(r.cools, 2)} skips=${r.skips} snaps=${r.snaps} flies=${r.flies}/${r.fliesSeen} (on the fast line ${r.fastGot}/${r.fastSeen}) gold=${r.gold} extra vines used=${r.extras} stretches=${r.stretches}`,
      );
    }
  }
  const r = runBot({ grab: 'early', vines: 60 });
  const gaps = r.gaps.slice(1);
  console.log(
    `gaps ${Math.min(...gaps).toFixed(1)} to ${Math.max(...gaps).toFixed(1)} BL, vines ${Math.min(...r.lens).toFixed(1)} to ${Math.max(...r.lens).toFixed(1)} BL, ` +
      `rotten ${r.kinds.filter((x) => x === 'rotten').length} of ${r.kinds.length}`,
  );
  // How does each kind of player fare over many jungles? Nobody may be stuck.
  const runs = 40;
  const carries = {};
  let stuckAll = 0;
  const flings = [];
  for (const grab of ['early', 'late', 'low', 'sloppy', 'stretch']) {
    for (const patient of [false, true]) {
      let finished = 0;
      let stretches = 0;
      let drops = 0;
      let stuck = 0;
      let total = 0;
      let dist = 0;
      let time = 0;
      const causes = {};
      for (let seed = 1; seed <= runs; seed++) {
        const b = runBot({ grab, patient, vines: 120, seed, maxSeconds: 900 });
        if (!b.dead && b.limbs.length >= 120) finished++;
        else if (!b.dead) stuck++;
        if (b.dead) causes[b.cause] = (causes[b.cause] || 0) + 1;
        total += b.limbs.length;
        stretches += b.stretches;
        drops += b.drops;
        if (grab === 'stretch') flings.push(...b.flings);
        dist += b.dist;
        time += b.time;
        if (!patient) (carries[grab] ||= []).push(...b.carries);
      }
      stuckAll += stuck;
      console.log(
        `${grab.padEnd(6)} ${patient ? 'patient' : 'eager  '} over ${runs} jungles of 120 vines: ${pad(finished, 2)} finished, ${pad(runs - finished - stuck, 2)} lost, ${stuck} stuck, ` +
          `${pad((total / runs).toFixed(0), 3)} grabs on average, ${(dist / time).toFixed(1)} BL/s, stretched on ${((100 * stretches) / total).toFixed(1)}% of grabs` +
          (drops ? ` (${drops} came to rest)` : '') +
          (runs - finished - stuck ? ` (${Object.entries(causes).map(([k, n]) => `${k} ${n}`).join(', ')})` : ''),
      );
    }
  }
  // What the stretches did: the speed brought in against the speed thrown out at, and how high the throw went.
  if (flings.length) {
    const sp = (v) => Math.hypot(v.x, v.y);
    const up = flings.filter((f) => f.vin && f.vin.y > 2);
    console.log(
      `throws the stretching player let go on: ${flings.length}; thrown out at ${(avg(flings.map((f) => sp(f.vout) / Math.max(0.1, sp(f.vin)))) * 100).toFixed(0)}% of the speed brought; ` +
        `of those that came in falling (${up.length}), ${up.filter((f) => f.vout.y < 0).length} were thrown upwards, rising ${avg(up.map((f) => f.y - f.peak)).toFixed(1)} BL above where they were caught on average`,
    );
  }
  console.log(stuckAll ? `STUCK: ${stuckAll} runs neither finished nor fell` : 'nobody stuck');
  // The player who never lets go: the river must end that run.
  const never = runBot({ leave: false, vines: 3 });
  console.log(`a player who never lets go: ${never.dead ? `${never.cause} after ${never.time.toFixed(1)} s` : 'STILL HANGING'}`);
  // What one visit to a vine does to the monkey's speed (speed out over speed in), by how it came down on the vine.
  const share = (list) => (list.length ? `${(avg(list.map((c) => c.carry)) * 100).toFixed(0)}%` : 'n/a');
  for (const [label, lo, hi] of [['flat approaches (under 17 deg down)', -0.15, 0.3], ['falling approaches (over 27 deg down)', 0.5, 99]]) {
    const on = (grab, foot) => carries[grab].filter((c) => c.limb >= 2 === foot && c.slope >= lo && c.slope < hi);
    console.log(`speed carried through a vine on ${label}: early by hand ${share(on('early', false))}, late by foot ${share(on('late', true))}`);
  }
}

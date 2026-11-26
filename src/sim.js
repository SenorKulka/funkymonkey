// Funky Monkey: the whole game rule set, with no drawing and no browser APIs,
// so the same code runs in the page and under `node --test`.
//
// Units: lengths in body lengths (BL), time in seconds, y grows downwards.
// The canopy is the line y = 0; a vine hangs from it or from a bough below it
// (vine.y). The river surface is at y = riverY.
//
// One action: hold to hang on, lift to let go. Holding in the air grabs the
// first vine a limb can reach. On a vine the monkey is a pendulum about the
// vine's anchor, at the distance its body was when it grabbed, and it keeps
// the speed it had across the vine. Nothing is reset, so speed carries from
// swing to swing.

export const DT = 1 / 120;

/** Every tunable number. `ui` rows drive the slider panel: [min, max, step, label]. */
export const PARAMS = {
  period: { v: 1.7, ui: [1, 3, 0.05, 'swing period 3 BL below the branch (s)'] },
  lenMin: { v: 3.2, ui: [2.4, 4.5, 0.1, 'shortest vine (BL)'] },
  lenMax: { v: 6.4, ui: [3, 6.4, 0.1, 'longest vine (BL)'] },
  boughRate: { v: 0.45, ui: [0, 1, 0.05, 'vines hung from a low bough (share)'] },
  boughMax: { v: 2.4, ui: [0.6, 3, 0.1, 'lowest bough, below the canopy (BL)'] },
  extraRate: { v: 0.5, ui: [0, 1, 0.05, 'wide gaps with an extra vine between (share)'] },
  flightG: { v: 0.6, ui: [0.3, 1, 0.05, 'flight gravity (x swing)'] },
  pumpAccel: { v: 5, ui: [0, 15, 0.5, 'push while hanging (BL/s2)'] },
  pumpMax: { v: 72, ui: [40, 88, 1, 'push stops at this swing (deg)'] },
  maxAmp: { v: 86, ui: [60, 89, 1, 'hard swing limit (deg)'] },
  limbGap: { v: 0.6, ui: [0.3, 1, 0.05, 'limb spacing (BL)'] },
  reach: { v: 0.75, ui: [0.3, 1.2, 0.05, 'limb reach (BL)'] },
  kickFlat: { v: 1.5, ui: [0, 3, 0.1, 'kick off a foot grip: speed added on letting go (BL/s)'] },
  kickGain: { v: 0, ui: [0, 0.4, 0.01, 'kick off a foot grip: and this share of the speed it has'] },
  regrabMs: { v: 300, ui: [100, 800, 20, 'before the same vine can be grabbed again (ms)'] },
  gapStart: { v: 0.3, ui: [0, 1, 0.05, 'first gaps (0 = closest, 1 = widest a swing can cross)'] },
  gapEnd: { v: 0.7, ui: [0, 1, 0.05, 'late gaps (same scale)'] },
  gapRamp: { v: 40, ui: [5, 80, 1, 'vines until late gaps'] },
  gapJitter: { v: 0.3, ui: [0, 0.5, 0.05, 'gap randomness (same scale)'] },
  skipSpeed: { v: 6.5, ui: [3, 14, 0.5, 'forward speed that skips off the river (BL/s)'] },
  skipKeep: { v: 0.78, ui: [0.4, 1, 0.02, 'forward speed kept by a skip'] },
  skipLift: { v: 10, ui: [3, 14, 0.5, 'upward speed a skip gives (BL/s)'] },
  dragZone: { v: 0.9, ui: [0, 1.5, 0.1, 'feet drag when the body is this close to the river (BL)'] },
  dragLoss: { v: 3, ui: [0, 8, 0.5, 'speed lost while feet drag (per s)'] },
  riseSwings: { v: 4, ui: [2, 10, 1, 'forward swings on one vine before the river floods'] },
  riseCreep: { v: 0.1, ui: [0, 0.3, 0.01, 'until then the river creeps up a little (BL/s)'] },
  riseFlood: { v: 1.5, ui: [0, 4, 0.1, 'and then it floods (BL/s)'] },
  riseFall: { v: 1.5, ui: [0.2, 4, 0.1, 'river drops back once the monkey moves on (BL/s)'] },
  sweepDepth: { v: 0.6, ui: [0.2, 1, 0.05, 'water this deep over the middle of the body sweeps the monkey off its vine (BL)'] },
  rotFrom: { v: 10, ui: [2, 60, 1, 'rotten vines from vine no.'] },
  rotRate: { v: 0.12, ui: [0, 0.5, 0.02, 'rotten vines share'] },
  flyRate: { v: 0.6, ui: [0, 1, 0.05, 'gaps with fireflies (share)'] },
  fastFlyRate: { v: 0.8, ui: [0, 1, 0.05, 'of those, laid along a fast flat flight at 8 grabs in a row (share)'] },
  goldRate: { v: 0.25, ui: [0, 1, 0.05, 'low vines with gold fireflies under them (share)'] },
  riverY: { v: 7.5, ui: [6, 12, 0.5, 'river depth below canopy (BL)'] },
};

export function defaultParams() {
  const p = {};
  for (const k in PARAMS) p[k] = PARAMS[k].v;
  return p;
}

/** Offsets of the four limbs along the body, front to back, in limb spacings. */
const LIMB_OFFSETS = [1.5, 0.5, -0.5, -1.5];
export const LIMB_NAMES = ['lead hand', 'second hand', 'first foot', 'last foot'];

const REF_LEN = 3; // the swing radius the period is quoted for
/** The body's middle hangs this far below the gripping limb. */
export const HANG = 1;
const GRIP_MIN = 1.4; // the highest a vine can be held, measured down from its anchor: above that it is lost in the leaves
const MIN_GAP = 3;
const LEN_FLOOR = 2.8; // no vine is shorter, whatever it hangs from
const EXTRA_GAP = 5; // a gap this wide has room for an extra vine
const EXTRA_CLEAR = 2.2; // an extra vine keeps this far from its neighbours
const GOLD_TIP = 5.6; // a vine whose tip hangs this low or lower can have gold fireflies under it
const GOLD_POINTS = 10;
const FLY_VALUE = 3;
const MAX_GAP = 9.5; // however far a swing could fly, the next vine stays on screen
const GAP_SHARE = 0.85; // the jungle asks for at most this share of what a full swing can cross
const ROT_AMP_LOSS = 10; // a rotten vine allows one swing back: the gap after it suits a swing this much smaller (deg)
const ROT_TOPS = 2; // a rotten vine snaps at the top of the second forward swing
const REGRAB_SPEED = 3; // BL/s
const FLOW_FULL = 8; // grabs in a row for the top multiplier
const FLY_REACH = 0.8;
const FLY_POINTS = 3; // fireflies on one flight, at most
const FLY_SPACING = 0.8; // and at least this far apart (BL)
const FAST_STREAK = 2; // grabs in a row before any fireflies are laid along the fast line
const FAST_PACE = 8; // a monkey leaving vines slower than this is not on the fast line (BL/s)
const FAST_GRIP = 0.6; // the fast line is laid for a grip this far down the vine (share of its length)
const FAST_FROM = 14; // the flattest angle a fast flight is let go at (deg)
const FAST_LATE = 6; // and a line may suit a let-go up to this much later than the flattest that gets there (deg)
const RISE_TICK = 0.6; // seconds between the swells of a rising river, for the sound
const RISE_TOP = 1; // the river never rises closer to the canopy than this (BL)
const CREEP_CLEAR = 0.3; // while it only creeps, the river stops this far short of sweeping a monkey off the lowest grip there is (BL)
const FULL_SWINGS = 2; // forward swings at full stretch the monkey is owed before a flood: one to find it has all the swing there is, one to leave on
const FULL_SHORT = 6; // a swing this close to where the push stops counts as full (deg)
const TIP_CLEAR = 0.1; // a monkey on the tip of the lowest vine hangs this far clear of the resting river (BL)
const PACE_BLEND = 0.4; // how much each new let-go counts towards the pace the jungle plans for
const KICK_SHARE = 0.5; // a slow monkey has little to kick off with: the flat kick is never more than this share of its speed

const rad = (d) => (d * Math.PI) / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Swing gravity. Every vine shares it, so a grip high on a vine swings quicker than a low one. */
export function swingG(p) {
  return REF_LEN * (2 * Math.PI / p.period) ** 2;
}

/** Height at which a flight from (x0,y0) with velocity (vx,vy) crosses x = x1. */
export function crossingY(p, x0, y0, vx, vy, x1) {
  if (vx <= 0.01) return Infinity;
  const t = (x1 - x0) / vx;
  if (t < 0) return Infinity;
  return y0 + vy * t + 0.5 * swingG(p) * p.flightG * t * t;
}

/**
 * The widest gap a swing of `ampDeg` at `radius` from its anchor can cross
 * with the monkey still above the tip of the next vine, which hangs `tip`
 * below that anchor.
 */
export function maxReachableGap(p, radius = REF_LEN, tip = radius, ampDeg = p.pumpMax) {
  const g = swingG(p);
  const gf = g * p.flightG;
  const amp = rad(ampDeg);
  let best = 0;
  for (let deg = 10; deg < ampDeg; deg += 1) {
    const th = rad(deg);
    const v = Math.sqrt(Math.max(0, 2 * g * radius * (Math.cos(th) - Math.cos(amp))));
    const vx = v * Math.cos(th);
    const vy = -v * Math.sin(th);
    const x0 = radius * Math.sin(th);
    const y0 = radius * Math.cos(th);
    // Furthest x where the flight, on its way down, is still above the next vine's tip.
    const disc = vy * vy - 2 * gf * (y0 - tip);
    if (disc < 0) continue;
    const t = (-vy + Math.sqrt(disc)) / gf;
    best = Math.max(best, x0 + vx * t);
  }
  return best;
}

/** The shortest swing a grip can give: as high on the vine as it can be held. It reaches least, so the jungle plans for it. */
export const MIN_RADIUS = GRIP_MIN + HANG;

/**
 * The widest gap the jungle may ask for from vine `from` to vine `to`: a
 * share of what a full swing can cross to meet it, however high on `from`
 * the monkey is holding. Each is { y, len }: where it hangs from and how long.
 */
export function fairGap(p, from, to, ampDeg = p.pumpMax) {
  return Math.min(MAX_GAP, maxReachableGap(p, MIN_RADIUS, to.y + to.len - from.y, ampDeg) * GAP_SHARE);
}

/**
 * True if some full swing at `radius` on vine `from` can be let go so that
 * the flight meets vine `to`, `gap` further on. A long, low swing reaches far
 * but can overshoot a vine that hangs close and high; this is the check for that.
 * `byFoot`: the same question for a monkey hanging by a foot, which kicks as it goes.
 */
export function canReach(p, from, radius, to, gap, ampDeg = p.pumpMax, byFoot = false) {
  const g = swingG(p);
  const amp = rad(ampDeg);
  for (let deg = 10; deg < ampDeg; deg += 2) {
    const th = rad(deg);
    const swing = Math.sqrt(Math.max(0, 2 * g * radius * (Math.cos(th) - Math.cos(amp))));
    // A monkey hanging by a foot leaves with its kick on top.
    const v = swing + (byFoot ? kickFor(p, swing) : 0);
    const at = { x: radius * Math.sin(th), y: from.y + radius * Math.cos(th) };
    if (flightMeets(p, at, { x: v * Math.cos(th), y: -v * Math.sin(th) }, { x: gap, y: to.y, len: to.len })) return true;
  }
  return false;
}

/** May the jungle hang vine `to` a distance `gap` after vine `from`? Yes if the highest grip on `from` and the lowest can both get there. */
function fairPair(p, from, to, gap, ampDeg = p.pumpMax) {
  return gap <= fairGap(p, from, to, ampDeg) && canReach(p, from, from.len + HANG, to, gap, ampDeg);
}

/** Where the river's surface is now. It rests at riverY and rises under a monkey that dawdles. */
export function riverLevel(s) {
  return s.p.riverY - s.rise;
}

/** The score multiplier the current streak earns: x1 to x5. */
export function multiplier(s) {
  return 1 + Math.min(4, Math.floor(s.streak / 2));
}

/** Flow, 0 to 1: how far the streak is towards the top multiplier. */
export function flow(s) {
  return Math.min(1, s.streak / FLOW_FULL);
}

export function createGame(params = defaultParams(), seed = 1) {
  const s = {
    p: params,
    mode: 'title', // 'title' | 'flight' | 'vine' | 'dead'
    t: 0,
    events: [],
    best: 0, // best score
    bestDist: 0,
    seed,
  };
  resetRun(s);
  s.mode = 'title';
  return s;
}

function resetRun(s) {
  const p = s.p;
  s.rand = mulberry32(s.seed);
  s.vines = [{ id: 0, x: 0, y: 0, len: 4, kind: 'plain', broken: false, extra: false }];
  s.flies = [];
  s.nextId = 1;
  s.held = false; // is the thumb down?
  s.cur = null; // the vine being held
  s.R = 0; // distance from the held vine's anchor to the middle of the body
  s.theta = 0;
  s.omega = 0;
  s.limb = 0; // index of the gripping limb
  s.catchT = -1;
  s.turns = 0; // times the swing has turned round on this vine
  s.tops = 0; // of those, the tops of forward swings
  s.dragT = 0;
  s.rise = 0; // how far the river has risen above where it rests (BL)
  s.dawdling = false; // has the monkey swung back on a vine since it last got further on?
  s.swings = 0; // forward swings finished since it last got further on
  s.fullSwings = 0; // of those, the ones at full stretch
  s.riseT = 0;
  s.ignoreId = -1; // the vine just left, for a moment
  s.ignoreT = 0;
  s.safe = true; // the first vine of a run is grabbed by itself
  s.streak = 0;
  s.score = 0;
  s.dist = 0;
  s.catches = 0;
  s.skips = 0;
  s.kicks = 0;
  s.flyCount = 0;
  s.goldCount = 0;
  s.flyRun = 0; // fireflies taken since the last grab, for the rising chime
  s.pace = 0; // the speed the monkey has been leaving vines at, going forward (BL/s)
  s.deadT = 0;
  s.facing = 1;
  // The run opens with a leap in from the left towards the first vine.
  const T = 0.7;
  const gf = swingG(p) * p.flightG;
  const y0 = 2.6;
  const y1 = 2.2;
  s.pos = { x: -6.4, y: y0 };
  s.vel = { x: 5 / T, y: (y1 - y0 - 0.5 * gf * T * T) / T };
  growJungle(s);
}

function growJungle(s) {
  const p = s.p;
  const ahead = Math.max(s.pos.x, s.cur ? s.cur.x : 0) + 40;
  const lowest = p.riverY - HANG - TIP_CLEAR; // a monkey on the tip of any vine keeps its body out of the river
  /** A vine's shape: from the canopy or a bough, and a length that keeps its tip clear of the river. */
  const shape = () => {
    const y = s.rand() < p.boughRate ? 0.6 + Math.max(0, p.boughMax - 0.6) * s.rand() : 0;
    const len = clamp(p.lenMin + (p.lenMax - p.lenMin) * s.rand(), LEN_FLOOR, lowest - y);
    return { y, len };
  };
  let last = s.vines[s.vines.length - 1];
  while (last.x < ahead) {
    const n = s.nextId++;
    const k = clamp((n - 1) / p.gapRamp, 0, 1);
    // Never two rotten vines in a row: each one needs a sound vine to recover on.
    const kind = n >= p.rotFrom && last.kind === 'plain' && s.rand() < p.rotRate ? 'rotten' : 'plain';
    const amp = last.kind === 'rotten' ? p.pumpMax - ROT_AMP_LOSS : p.pumpMax;
    // A tip that hangs high above the vine before is hard to meet: such a vine gets a shorter gap, or is drawn again.
    // Where the gap falls between the closest and the widest it may be.
    const share = clamp(p.gapStart + (p.gapEnd - p.gapStart) * k + (s.rand() * 2 - 1) * p.gapJitter, 0, 1);
    let form = null;
    let gap = 0;
    for (let tries = 0; tries < 8; tries++) {
      // The last resort hangs as low as a vine can, level with the one before: that can always be met.
      form = tries < 7 ? shape() : { y: last.y, len: lowest - last.y };
      const far = fairGap(p, last, form, amp);
      gap = Math.min(far, MIN_GAP + (far - MIN_GAP) * share);
      if (far >= MIN_GAP + 0.5 && canReach(p, last, last.len + HANG, form, gap, amp)) break;
    }
    const vine = { id: n, x: last.x + gap, y: form.y, len: form.len, kind, broken: false, extra: false };
    // A wide gap may get an extra vine between: a choice of route, and something to grab on the way down.
    // It is kept only if it can be reached, and left again, as fairly as any other vine.
    if (n >= 3 && gap >= EXTRA_GAP && kind === 'plain' && last.kind === 'plain' && s.rand() < p.extraRate) {
      const extra = { id: s.nextId++, x: last.x + gap * (0.4 + 0.2 * s.rand()), ...shape(), kind: 'plain', broken: false, extra: true };
      const before = extra.x - last.x;
      const after = vine.x - extra.x;
      if (Math.min(before, after) >= EXTRA_CLEAR && fairPair(p, last, extra, before) && fairPair(p, extra, vine, after)) s.vines.push(extra);
    }
    s.vines.push(vine);
    if (n >= 2 && last.kind !== 'rotten' && s.rand() < p.flyRate) {
      // Both dice are thrown whichever line is laid, so the vines of a jungle never depend on how it is played.
      // The fast line is for a monkey in flow: none until it has a few grabs in a row, the full share at the top multiplier.
      const fast = s.rand() < p.fastFlyRate * clamp((s.streak - FAST_STREAK) / (FLOW_FULL - FAST_STREAK), 0, 1);
      const start = s.rand();
      if (!(fast && addFastFlies(s, last, vine, start))) addFlies(s, last, vine, start);
    }
    if (n >= 4 && kind === 'plain' && vine.y + vine.len >= GOLD_TIP && s.rand() < p.goldRate) addGold(s, vine);
    last = vine;
  }
  const behind = Math.min(s.pos.x, s.cur ? s.cur.x : s.pos.x) - 25;
  while (s.vines.length > 2 && s.vines[0].x < behind) s.vines.shift();
  s.flies = s.flies.filter((f) => f.x >= behind);
}

/** Gold fireflies under a low vine, where only a monkey holding near its tip, feet all but in the river, swings through them. */
function addGold(s, vine) {
  const r = vine.len + 0.5;
  for (const a of [-0.38, 0, 0.38]) s.flies.push({ x: vine.x + r * Math.sin(a), y: vine.y + r * Math.cos(a), got: false, gold: true });
}

/** Fireflies spread over the middle of a flight that starts at (x0, y0) with velocity (vx, vy) and lasts T. Never bunched: a short hop gets fewer. */
function layFlies(s, x0, y0, vx, vy, T, fast) {
  const gf = swingG(s.p) * s.p.flightG;
  const n = clamp(Math.floor((vx * T * 0.6) / FLY_SPACING), 1, FLY_POINTS);
  for (let j = 0; j < n; j++) {
    const t = T * (0.2 + (0.6 * (j + 0.5)) / n);
    s.flies.push({ x: x0 + vx * t, y: y0 + vy * t + 0.5 * gf * t * t, got: false, gold: false, fast });
  }
}

/**
 * Fireflies for a monkey in flow: along the flattest flight that carries it
 * from vine `a` to vine `b` at the speed it has been leaving vines at. That is
 * the line a fast player takes: let go early and low, and fly under the high arcs.
 * Returns false if there is no such flight, or the monkey is not going fast.
 */
function addFastFlies(s, a, b, start) {
  const p = s.p;
  const v = s.pace;
  if (v < FAST_PACE) return false;
  const R = clamp(HANG + FAST_GRIP * a.len, MIN_RADIUS, a.len + HANG);
  const lead = 1.5 * p.limbGap;
  const late = Math.floor(start * FAST_LATE);
  for (let deg = FAST_FROM; deg < p.pumpMax; deg += 1) {
    const th = rad(deg);
    const from = { x: a.x + R * Math.sin(th), y: a.y + R * Math.cos(th) };
    if (!flightMeets(p, from, { x: v * Math.cos(th), y: -v * Math.sin(th) }, b)) continue;
    // The flattest let-go that gets there, or one a little later: that one must get there too.
    for (let more = late; more >= 0; more--) {
      const at = rad(deg + more);
      const x0 = a.x + R * Math.sin(at);
      const y0 = a.y + R * Math.cos(at);
      const vel = { x: v * Math.cos(at), y: -v * Math.sin(at) };
      const T = (b.x - lead - x0) / vel.x;
      if (T < 0.2 || !flightMeets(p, { x: x0, y: y0 }, vel, b)) continue;
      layFlies(s, x0, y0, vel.x, vel.y, T, true);
      return true;
    }
    return false;
  }
  return false;
}

/** Fireflies along one flight that really does carry the monkey from vine `a` to vine `b`, off a full, high swing. */
function addFlies(s, a, b, start01) {
  const p = s.p;
  const g = swingG(p);
  const gf = g * p.flightG;
  const R = Math.min(a.len, MIN_RADIUS + 1);
  const lead = 1.5 * p.limbGap;
  const top = p.pumpMax * 0.92;
  const amp = rad(top);
  const span = Math.max(1, Math.floor(top - 25));
  const start = Math.floor(start01 * span);
  for (let i = 0; i < span; i += 2) {
    const th = rad(25 + ((start + i) % span));
    const v = Math.sqrt(Math.max(0, 2 * g * R * (Math.cos(th) - Math.cos(amp))));
    const vx = v * Math.cos(th);
    const vy = -v * Math.sin(th);
    const x0 = R * Math.sin(th);
    const y0 = R * Math.cos(th);
    if (vx < 1) continue;
    const T = (b.x - a.x - lead - x0) / vx;
    if (T < 0.2) continue;
    // Where the flight meets vine b, measured from the canopy: it must be on the part of b that can be held.
    const y = a.y + y0 + vy * T + 0.5 * gf * T * T;
    if (y < b.y + GRIP_MIN || y > b.y + 0.8 * b.len) continue;
    layFlies(s, a.x + x0, a.y + y0, vx, vy, T, false);
    return;
  }
}

/** World positions of the four limbs in flight: a row along the body. */
export function flightLimbs(s) {
  const tilt = flightTilt(s);
  const c = Math.cos(tilt);
  const sn = Math.sin(tilt);
  return LIMB_OFFSETS.map((o) => {
    const d = o * s.p.limbGap;
    return { x: s.pos.x + s.facing * d * c, y: s.pos.y + d * sn };
  });
}

/** The body follows the flight path, but stays flat enough that the limbs pass a vine one by one. */
export function flightTilt(s) {
  return clamp(Math.atan2(s.vel.y, Math.abs(s.vel.x) + 1e-6), -0.5, 0.5);
}

/**
 * The limb that would grab if the thumb were down now, or null.
 * Returns { vine, limb, d, at }.
 */
export function candidate(s) {
  if (s.mode !== 'flight') return null;
  const limbs = flightLimbs(s);
  let best = null;
  for (const vine of s.vines) {
    if (vine.id === s.ignoreId || vine.broken) continue;
    if (Math.abs(vine.x - s.pos.x) > 3) continue;
    for (let i = 0; i < 4; i++) {
      const l = limbs[i];
      const dy = l.y - clamp(l.y, vine.y + GRIP_MIN, vine.y + vine.len);
      const d = Math.hypot(l.x - vine.x, dy);
      if (d <= s.p.reach && (!best || d < best.d)) best = { vine, limb: i, d, at: l };
    }
  }
  return best;
}

/** Swing energy per unit mass at radius R, measured from hanging still. */
function swingEnergy(p, R, theta, omega) {
  return 0.5 * (R * omega) ** 2 + swingG(p) * R * (1 - Math.cos(theta));
}

function grab(s, c) {
  const p = s.p;
  const vine = c.vine;
  // The monkey becomes a pendulum where it is: about the vine's anchor, at
  // the distance its body is now. An early grab (the vine still ahead) starts
  // behind the vine and swings all the way through; a late grab (the vine
  // already passed) starts ahead of it and only flicks up.
  const dx = s.pos.x - vine.x;
  const dy = Math.max(0.2, s.pos.y - vine.y);
  const R = clamp(Math.hypot(dx, dy), MIN_RADIUS, vine.len + HANG);
  const theta = clamp(Math.atan2(dx, dy), -rad(p.maxAmp), rad(p.maxAmp));
  // It keeps the speed it has across the vine. Speed along the vine is lost in the jolt.
  const across = s.vel.x * Math.cos(theta) - s.vel.y * Math.sin(theta);
  let omega = across / R;
  const cap = swingG(p) * R * (1 - Math.cos(rad(p.maxAmp)));
  const e = swingEnergy(p, R, theta, omega);
  if (e > cap) omega *= Math.sqrt(Math.max(0, cap - swingG(p) * R * (1 - Math.cos(theta))) / Math.max(1e-9, 0.5 * (R * omega) ** 2));
  const speedIn = Math.hypot(s.vel.x, s.vel.y);
  const ahead = vine.x > s.dist + 0.01;
  s.mode = 'vine';
  s.cur = vine;
  s.R = R;
  s.theta = theta;
  s.omega = omega;
  s.limb = c.limb;
  s.catchT = s.t;
  s.turns = 0;
  s.tops = 0;
  s.safe = false;
  s.ignoreId = -1;
  s.catches++;
  s.flyRun = 0;
  // Getting further on is what stops the river rising. Grabbing the same vine again, or an earlier one,
  // does not: it counts as one more swing spent.
  if (ahead || s.catches === 1) {
    s.dawdling = false;
    s.swings = 0;
    s.fullSwings = 0;
  } else {
    s.swings++;
    s.fullSwings++;
  }
  // Flow: a streak of grabs, each on a vine further on. Going back, or grabbing the same vine again, ends it.
  if (ahead || s.catches === 1) s.streak++;
  else endStreak(s);
  const mult = multiplier(s);
  const points = Math.round(Math.max(0, vine.x - s.dist)) * mult;
  s.score += points;
  s.dist = Math.max(s.dist, vine.x);
  s.events.push({
    type: 'catch', limb: c.limb, hang: c.limb < 2 ? 'hand' : 'foot', kind: vine.kind, extra: vine.extra, streak: s.streak, mult, points,
    x: c.at.x, y: c.at.y, speed: Math.abs(R * omega), kept: speedIn > 0.1 ? Math.abs(R * omega) / speedIn : 1,
  });
  growJungle(s);
}

/** Where the gripping limb is while hanging: on the vine, above the body. */
export function gripPos(s) {
  const r = s.R - HANG;
  return { x: s.cur.x + r * Math.sin(s.theta), y: s.cur.y + r * Math.cos(s.theta) };
}

/** The middle of the monkey's body, in flight or hanging. */
export function bodyPos(s) {
  if (s.mode !== 'vine') return s.pos;
  return { x: s.cur.x + s.R * Math.sin(s.theta), y: s.cur.y + s.R * Math.cos(s.theta) };
}

/**
 * The speed a kick adds to a monkey that lets go at `speed`. Only a monkey
 * hanging by a foot kicks: it pushes off the vine with its legs as it goes.
 */
export function kickSpeed(s, speed = Math.abs(s.R * s.omega)) {
  if (s.mode !== 'vine' || s.limb < 2) return 0;
  return kickFor(s.p, speed);
}

function kickFor(p, speed) {
  return Math.min(p.kickFlat, speed * KICK_SHARE) + speed * p.kickGain;
}

/** The velocity the monkey would leave with if the player let go now, kick included. */
export function releaseVel(s, kick = true) {
  const swing = s.R * s.omega;
  const v = swing + (kick ? Math.sign(swing) * kickSpeed(s) : 0);
  return { x: v * Math.cos(s.theta), y: -v * Math.sin(s.theta) };
}

/** Lets go of the vine. A vine that snaps gives the monkey nothing to kick off (`kick` false). */
function release(s, kick = true) {
  const pos = bodyPos(s);
  const added = kick ? kickSpeed(s) : 0;
  s.vel = releaseVel(s, kick);
  s.pos = { x: pos.x, y: pos.y };
  if (Math.abs(s.vel.x) > 0.3) s.facing = s.vel.x > 0 ? 1 : -1;
  // The pace the jungle plans its fast fireflies for: the speed of the last few let-goes forward.
  if (s.vel.x > 0) {
    const speed = Math.hypot(s.vel.x, s.vel.y);
    s.pace = s.pace > 0 ? s.pace + (speed - s.pace) * PACE_BLEND : speed;
  }
  s.ignoreId = s.cur.id;
  s.ignoreT = s.p.regrabMs / 1000;
  s.mode = 'flight';
  s.events.push({ type: 'release', x: s.pos.x, y: s.pos.y, vineId: s.cur.id, theta: s.theta, omega: s.omega });
  // The kick: a burst of speed along the way out. `from` is where the feet pushed off.
  if (added > 0) {
    const from = gripPos(s);
    s.kicks++;
    s.events.push({ type: 'kick', x: from.x, y: from.y, vx: s.vel.x, vy: s.vel.y, added });
  }
  s.cur = null;
}

/** Thumb down. */
export function press(s) {
  if (s.mode === 'title' || (s.mode === 'dead' && s.deadT > 0.25)) {
    s.seed = (s.seed * 1664525 + 1013904223) >>> 0;
    resetRun(s);
    s.mode = 'flight';
    s.held = true;
    s.events.push({ type: 'start' });
    return;
  }
  s.held = true;
}

/** Thumb up. */
export function lift(s) {
  s.held = false;
  if (s.mode === 'vine') release(s);
}

/** The river drops back towards where it rests. */
function ebb(s) {
  if (s.rise > 0) s.rise = Math.max(0, s.rise - s.p.riseFall * DT);
}

/** The run ends in the river. `cause`: 'fell' into it, or 'swept' off a vine by it. */
function drown(s, cause) {
  s.mode = 'dead';
  s.deadT = 0;
  const record = s.score > s.best;
  if (record) s.best = s.score;
  s.bestDist = Math.max(s.bestDist, s.dist);
  s.events.push({ type: 'splash', cause, x: s.pos.x, y: riverLevel(s), score: s.score, dist: s.dist, record });
}

function endStreak(s) {
  if (s.streak === 0) return;
  s.streak = 0;
  s.events.push({ type: 'cool' });
}

function takeFlies(s) {
  const b = bodyPos(s);
  for (const f of s.flies) {
    if (f.got || Math.abs(f.x - b.x) > FLY_REACH || Math.hypot(f.x - b.x, f.y - b.y) > FLY_REACH) continue;
    f.got = true;
    s.flyCount++;
    s.flyRun++;
    if (f.gold) s.goldCount++;
    const points = (f.gold ? GOLD_POINTS : FLY_VALUE) * multiplier(s);
    s.score += points;
    s.events.push({ type: 'fly', x: f.x, y: f.y, n: s.flyRun, points, gold: f.gold });
  }
}

export function step(s) {
  const p = s.p;
  s.t += DT;
  if (s.mode === 'vine') {
    const R = s.R;
    const g = swingG(p);
    let acc = -(g / R) * Math.sin(s.theta);
    // The monkey kicks along the swing, up to a limit. This is what puts back the speed a grab's jolt takes.
    const e = swingEnergy(p, R, s.theta, s.omega);
    if (e < g * R * (1 - Math.cos(rad(p.pumpMax)))) acc += ((s.omega >= 0 ? 1 : -1) * p.pumpAccel) / R;
    const before = s.omega;
    s.omega += acc * DT;
    s.theta += s.omega * DT;
    // The river is the clock. Past its first swing on a vine the monkey is dawdling, and the river
    // rises under it. First it creeps up a little: a warning, never deep enough to take a monkey off
    // even the lowest grip. A monkey that has had its forward swings and still hangs there gets the flood.
    // The flood waits for a monkey still working its swing up: it is owed a full swing to leave on.
    if (s.turns >= 1 && !s.dawdling) {
      s.dawdling = true;
      s.riseT = 0;
    }
    if (s.dawdling) {
      const flood = s.swings >= p.riseSwings && s.fullSwings >= FULL_SWINGS;
      const creepTop = Math.max(0, TIP_CLEAR + p.sweepDepth - CREEP_CLEAR);
      if (flood) s.rise = Math.min(p.riverY - RISE_TOP, s.rise + p.riseFlood * DT);
      else if (s.rise < creepTop) s.rise = Math.min(creepTop, s.rise + p.riseCreep * DT);
      if ((s.riseT -= DT) <= 0) {
        s.riseT = flood ? RISE_TICK / 2 : RISE_TICK;
        s.events.push({ type: 'rise', rise: s.rise, swings: s.swings, flood });
      }
    } else ebb(s);
    const level = riverLevel(s);
    const depth = s.cur.y + R * Math.cos(s.theta) - level; // how far the middle of the body is under water
    // Grabbing low, the feet drag through the river and the swing loses speed. After that first
    // swing the monkey tucks them up, so it can always work its way out again.
    if (s.turns === 0 && depth > -p.dragZone && Math.abs(R * s.omega) > 0.5) {
      s.omega *= 1 - p.dragLoss * DT;
      s.dragT -= DT;
      if (s.dragT <= 0) {
        s.dragT = 0.07;
        s.events.push({ type: 'drag', x: s.cur.x + (R + 0.8) * Math.sin(s.theta), y: level, dir: s.omega >= 0 ? 1 : -1 });
      }
    }
    // Chest-deep, the river takes the monkey off its vine.
    if (depth > p.sweepDepth) {
      const at = bodyPos(s);
      s.pos = { x: at.x, y: at.y };
      s.vel = { x: 0, y: 0 };
      s.cur = null;
      drown(s, 'swept');
      return;
    }
    takeFlies(s);
    if (before * s.omega < 0) {
      s.turns++;
      // The streak lasts only while the monkey goes on the first swing.
      // Swinging back and forward again (two turns) to build speed ends it.
      if (s.turns === 2) endStreak(s);
      if (before > 0) {
        s.tops++;
        s.swings++;
        if (s.theta >= rad(p.pumpMax - FULL_SHORT)) s.fullSwings++;
      }
      // A rotten vine allows that one swing back, then gives way at the top of the next forward swing.
      // Always a forward one, however the monkey came to the vine: a vine that snapped at the back of
      // its swing could drop the monkey onto the vine before, with a stump and a gap too wide in front of it.
      if (s.cur.kind === 'rotten' && before > 0 && s.tops >= ROT_TOPS) {
        s.cur.broken = true;
        s.events.push({ type: 'snap', vineId: s.cur.id, x: s.cur.x, y: s.cur.y, len: s.cur.len, theta: s.theta });
        endStreak(s);
        release(s, false);
      }
    }
  } else if (s.mode === 'flight') {
    ebb(s);
    s.vel.y += swingG(p) * p.flightG * DT;
    s.pos.x += s.vel.x * DT;
    s.pos.y += s.vel.y * DT;
    // The vine just left can be grabbed again only after a moment, and only by a monkey that is dropping beside it, not flying on.
    if (s.ignoreId >= 0 && (s.ignoreT -= DT) <= 0 && Math.abs(s.vel.x) < REGRAB_SPEED) s.ignoreId = -1;
    takeFlies(s);
    const c = s.held || s.safe ? candidate(s) : null;
    if (c) {
      grab(s, c);
      return;
    }
    // The river's surface is wherever it is now: a risen river is skipped off, and fallen into, just the same.
    const level = riverLevel(s);
    if (s.pos.y > level) {
      if (s.vel.y > 0 && Math.abs(s.vel.x) >= p.skipSpeed) {
        // Fast and flat, the monkey skips off the water like a stone. Each skip costs speed, so they run out.
        s.pos.y = level;
        s.vel.x *= p.skipKeep;
        s.vel.y = -p.skipLift;
        s.skips++;
        endStreak(s);
        s.events.push({ type: 'skip', x: s.pos.x, y: level, speed: Math.abs(s.vel.x) });
      } else drown(s, 'fell');
    }
    growJungle(s);
  } else if (s.mode === 'dead') {
    s.deadT += DT;
    ebb(s); // the river goes down again once it has taken the monkey
  }
}

/**
 * The flight path the monkey would take if it let go now, as points up to the
 * river. Used by the optional aim arc.
 */
export function previewRelease(s, stepT = 1 / 30, maxT = 1.6) {
  if (s.mode !== 'vine') return [];
  const g = swingG(s.p) * s.p.flightG;
  const p0 = bodyPos(s);
  const v0 = releaseVel(s);
  const pts = [];
  for (let t = 0; t <= maxT; t += stepT) {
    const y = p0.y + v0.y * t + 0.5 * g * t * t;
    pts.push({ x: p0.x + v0.x * t, y });
    if (y > riverLevel(s)) break;
  }
  return pts;
}

/** The next few vines ahead of the monkey that can still be grabbed. */
export function vinesAhead(s, count = 3) {
  const x = s.mode === 'vine' ? s.cur.x : s.pos.x;
  const out = [];
  for (const v of s.vines) {
    if (v.x > x + 0.1 && !v.broken && v.id !== s.ignoreId) out.push(v);
    if (out.length >= count) break;
  }
  return out;
}

/** The next vine ahead of the monkey that can still be grabbed. */
export function nextVine(s) {
  return vinesAhead(s, 1)[0] || null;
}

/** True if a flight from `from` with velocity `v` brings a limb within reach of `vine`. */
export function flightMeets(p, from, v, vine) {
  const lead = 1.5 * p.limbGap;
  // The lead hand reaches the vine first; the last foot leaves it last.
  for (const x of [vine.x - lead, vine.x, vine.x + lead]) {
    const y = crossingY(p, from.x, from.y, v.x, v.y, x);
    if (y > vine.y + GRIP_MIN && y < vine.y + vine.len + p.reach * 0.5) return true;
  }
  return false;
}

/** True while letting go now would carry the monkey to a vine ahead: the next one, or one of the two after it. */
export function reachesNext(s) {
  if (s.mode !== 'vine' || s.omega <= 0) return false;
  const from = bodyPos(s);
  const v = releaseVel(s);
  return vinesAhead(s).some((vine) => flightMeets(s.p, from, v, vine));
}

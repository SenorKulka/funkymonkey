// Funky Monkey: the whole game rule set, with no drawing and no browser APIs,
// so the same code runs in the page and under `node --test`.
//
// Units: lengths in body lengths (BL), time in seconds, y grows downwards.
// The canopy is the line y = 0; a vine hangs from it or from a bough below it
// (vine.y). The river surface is at y = riverY. The jungle goes on upwards:
// more leaf layers hang every STOREY above the canopy (negative y), and
// nothing up there is solid. Every leaf layer can be flown through.
//
// One action: hold to hang on, lift to let go. Holding in the air grabs the
// first vine a limb can reach. On a vine the monkey is a pendulum about the
// vine's anchor, at the distance its body was when it grabbed, and it keeps
// the speed it had across the vine. Nothing is reset, so speed carries from
// swing to swing.
//
// Most vines are tied back towards the monkey (`lean`): a grab pulls the vine
// free with the body far behind its anchor, so the swing starts high and
// gravity gives it speed. Once grabbed a vine hangs straight.
//
// Two kinds of vine take the hands and the feet at once, and are springs while
// held (the stretch). A catapult is two vines drawn back to one knot and
// already stretched: it throws the monkey forward and up, into the storey
// above. A springy vine stretches under a fall and throws it back. Letting go
// keeps whatever velocity the monkey has at that moment.

export const DT = 1 / 120;

/** Every tunable number. `ui` rows drive the slider panel: [min, max, step, label]. */
export const PARAMS = {
  period: { v: 1.7, ui: [1, 3, 0.05, 'swing period 3 BL below the branch (s)'] },
  lenMin: { v: 3.2, ui: [2.4, 4.5, 0.1, 'shortest vine (BL)'] },
  lenMax: { v: 6.4, ui: [3, 6.4, 0.1, 'longest vine (BL)'] },
  boughRate: { v: 0.45, ui: [0, 1, 0.05, 'vines hung from a low bough (share)'] },
  boughMax: { v: 2.4, ui: [0.6, 3, 0.1, 'lowest bough, below the canopy (BL)'] },
  extraRate: { v: 0.75, ui: [0, 1, 0.05, 'wide gaps with an extra vine between (share)'] },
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
  leanRate: { v: 0.7, ui: [0, 1, 0.05, 'vines tied back towards the monkey (share)'] },
  leanMax: { v: 38, ui: [12, 50, 1, 'furthest a vine is tied back (deg)'] },
  awayRate: { v: 0.08, ui: [0, 0.4, 0.02, 'vines that lean away, the hard ones (share)'] },
  bungeeRate: { v: 0.3, ui: [0, 1, 0.05, 'extra vines that are springy (share)'] },
  slingEvery: { v: 14, ui: [0, 40, 1, 'a catapult about every so many vines (0 = none)'] },
  slingPower: { v: 23, ui: [8, 30, 0.5, 'catapult: the speed it would give a monkey at rest (BL/s)'] },
  slingRock: { v: 1.6, ui: [0.8, 3, 0.1, 'catapult: one rock back and forth while it holds the monkey (s)'] },
  slingHold: { v: 2.2, ui: [0.8, 3.5, 0.1, 'catapult: it can be taken this close to its knot (BL)'] },
  lianaRate: { v: 0.5, ui: [0, 1, 0.05, 'extra vines that are long lianas from the storey above (share)'] },
  roadLen: { v: 5, ui: [0, 9, 1, 'vines on a high road, at most (0 = nothing upstairs)'] },
  stretchPeriod: { v: 0.4, ui: [0.25, 1.2, 0.05, 'stretch: how springy a vine is, as the time of one bounce on it (s)'] },
  stretchDrag: { v: 2, ui: [0, 5, 0.1, 'stretch: speed soaked up by a monkey that holds on after the vines have thrown it (share per s)'] },
  flingPush: { v: 1.5, ui: [0, 3, 0.1, 'stretch: push off the vines on letting go (BL/s)'] },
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
const EXTRA_GAP = 4; // a gap this wide has room for an extra vine
const EXTRA_CLEAR = 2; // an extra vine keeps this far from its neighbours
const LIANA_CLEAR = 1.6; // a liana's end hangs this far from its neighbours: the rest of it is high above them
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
const FAST_GRIP = 0.6; // until the monkey has shown how it plays, the fast line is laid for a grip this far down the vine (share of its length),
const FAST_LET_GO = 32; // and a let-go this far round the swing (deg)
const FAST_FROM = 14; // the flattest angle a fast flight is let go at (deg)
const FAST_SPREAD = 4; // a fast line is laid for a let-go up to half this either side of the monkey's habit (deg),
const FAST_SEARCH = 12; // or, if that flight misses the next vine, the nearest one within this that gets there (deg)
const RISE_TICK = 0.6; // seconds between the swells of a rising river, for the sound
const RISE_TOP = 1; // the river never rises closer to the canopy than this (BL)
const CREEP_CLEAR = 0.3; // while it only creeps, the river stops this far short of sweeping a monkey off the lowest grip there is (BL)
const FULL_SWINGS = 2; // forward swings at full stretch the monkey is owed before a flood: one to find it has all the swing there is, one to leave on
const FULL_SHORT = 6; // a swing this close to where the push stops counts as full (deg)
const TIP_CLEAR = 0.1; // a monkey on the tip of the lowest vine hangs this far clear of the resting river (BL)
const PACE_BLEND = 0.4; // how much each new let-go counts towards the pace the jungle plans for
const KICK_SHARE = 0.5; // a slow monkey has little to kick off with: the flat kick is never more than this share of its speed
/** Leaf layers hang this far apart: the canopy at y = 0, then -STOREY, -2 STOREY above it (BL). */
export const STOREY = 9;
export const LEAF_LAYERS = 3;
const LEAN_MIN = 12; // a vine that is tied back leans at least this much (deg)
const AWAY_FROM = 14; // vines that lean away come from this vine on
const AWAY_MIN = 10; // and lean this much, at least and at most (deg)
const AWAY_MAX = 22;
const BUNGEE_FROM = 8; // springy vines come from this vine on
const BUNGEE_SPAN = 0.8; // on a springy vine the feet hold this far below the hands (BL)
const SLING_FROM = 6; // the first catapult comes no sooner than this vine
const SLING_APART = 2; // a catapult's two vines hang this far apart (BL),
const SLING_BACK = 1.6; // are drawn back this far behind the nearer one,
const SLING_DEPTH = 4.4; // to a knot this far below where they hang from
const SLING_LOW = 0.7; // a monkey rocking on a catapult draws it between this share of its full stretch and all of it
const SLING_READY = 0.94; // drawn this far or further, the catapult is at the top of its draw: the throw it is planned for
const THROW_MAX = 0.6; // a catapult's throw lasts no longer than this: vines too weak to go slack by then let the monkey go as it is (s)
const SLING_GRIP = 18; // the knot is tied down: it takes up the speed a monkey brings at this rate (per s)
const UP_IDS = 1e6; // the vines of the storey above are numbered from here, so the first storey's are numbered as if they were not there
const ROAD_ROOM = 1; // a high road's vine hangs with its tip at least this far below the flight planned to meet it (BL)
const ROAD_CLEAR = 2.5; // and its tip this far beyond where the vine before hangs from
const UP_SCORE = 2; // a grab in the storey above scores this many times the distance
const MAX_STRETCH = 2.5; // a vine stretches no further than this past the length it was grabbed at (BL)
const STILL_SPEED = 0.8; // a stretched monkey moving slower than this is all but at rest (BL/s)
const STILL_TIME = 0.3; // and after this long at rest its feet let go (s)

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

/** Where a vine is `r` along it from where it hangs, as it hangs now: straight down, or tied back at its lean. */
export function vineAt(v, r) {
  const a = v.lean || 0;
  return { x: v.x - r * Math.sin(a), y: v.y + r * Math.cos(a) };
}

/** The free end of a vine. */
export const tipOf = (v) => vineAt(v, v.len);

/** How far down a vine the part that can be held begins. A catapult still drawn back can be taken only near its knot. */
function holdFrom(p, v) {
  return v.kind === 'sling' && !v.spent ? Math.max(GRIP_MIN, v.len - p.slingHold) : GRIP_MIN;
}

/** The point on the part of a vine that can be held nearest to `l`. */
function gripOn(p, v, l) {
  const a = v.lean || 0;
  const r = clamp(-(l.x - v.x) * Math.sin(a) + (l.y - v.y) * Math.cos(a), holdFrom(p, v), v.len);
  return vineAt(v, r);
}

/** Where a vine counts from for distance and score: where it hangs from, or for a liana where its end hangs. */
const placeOf = (v) => (v.px === undefined ? v.x : v.px);

/** Swing gravity. Every vine shares it, so a grip high on a vine swings quicker than a low one. */
export function swingG(p) {
  return REF_LEN * (2 * Math.PI / p.period) ** 2;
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
 * The widest gap the jungle may ask for from vine `from` to the free end of
 * vine `to`: a share of what a full swing can cross to meet it, however high on
 * `from` the monkey is holding. A flight that passes over the end of a vine
 * meets the vine, whichever way it leans. Each is { y, len, lean }: where it
 * hangs from, how long, and how far it is tied back.
 */
export function fairGap(p, from, to, ampDeg = p.pumpMax) {
  return Math.min(MAX_GAP, maxReachableGap(p, MIN_RADIUS, to.y + to.len * Math.cos(to.lean || 0) - from.y, ampDeg) * GAP_SHARE);
}

/**
 * True if some full swing at `radius` on vine `from` can be let go so that
 * the flight meets vine `to`, which hangs from a point `gap` further on. A long, low swing reaches far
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
    if (flightMeets(p, at, { x: v * Math.cos(th), y: -v * Math.sin(th) }, { ...to, x: gap })) return true;
  }
  return false;
}

/** May the jungle hang vine `to` from a point `gap` after vine `from`? Yes if the highest grip on `from` and the lowest can both get there. */
function fairPair(p, from, to, gap, ampDeg = p.pumpMax) {
  const toEnd = gap - to.len * Math.sin(to.lean || 0);
  return toEnd <= fairGap(p, from, to, ampDeg) + 1e-9 && canReach(p, from, from.len + HANG, to, gap, ampDeg) && canReach(p, from, MIN_RADIUS, to, gap, ampDeg);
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
    mode: 'title', // 'title' | 'flight' | 'vine' | 'stretch' | 'dead'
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
  s.randUp = mulberry32(s.seed ^ 0x9e3779b9); // the storey above has dice of its own, so the first storey never depends on it
  s.vines = [{ id: 0, x: 0, y: 0, len: 4, lean: 0, kind: 'plain', broken: false, extra: false }];
  s.lastLow = s.vines[0]; // the furthest vine of the first storey: the jungle grows on from it
  s.upCount = 0; // vines hung in the storey above so far
  s.slingNext = SLING_FROM + Math.floor(s.rand() * 5); // the number of the vine the next catapult is due at
  s.ups = 0; // grabs in the storey above
  s.throws = 0; // times a catapult has thrown the monkey
  s.flies = [];
  s.nextId = 1;
  s.held = false; // is the thumb down?
  s.cur = null; // the vine being held
  // While stretched: [front, back], each { vine, limb, ox, oy, L, k, ext }: the vine, the limb on it, where that limb
  // holds it (measured from the middle of the body), the length the vine pulls from, how springy it is, and how far it is stretched now.
  s.pair = null;
  s.stretchT = 0; // seconds stretched
  s.thrown = false; // have the vines thrown the monkey back yet? After that, holding on soaks the bounce up.
  s.seat = null; // where a catapult holds the monkey
  s.cocked = false; // is the monkey held in a catapult that has not been let go of?
  s.fired = false; // has it let go of one, and is riding the throw?
  s.firedT = 0; // for how long
  s.ready = false; // is the held catapult at the top of its draw?
  s.stillT = 0; // seconds all but at rest
  s.peakExt = 0; // the furthest either vine has been stretched in this stretch (BL)
  s.stretches = 0;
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
  s.ignoreIds = []; // the vine or vines just left, for a moment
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
  s.grip = FAST_GRIP; // how far down a vine it has been taking hold (share of the vine's length)
  s.letGo = rad(FAST_LET_GO); // and how far round the forward swing it has been letting go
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

/** Puts a vine into the jungle, which is kept in order of x. More than one vine can share an x. */
function hang(s, vine) {
  let i = s.vines.length;
  while (i > 0 && s.vines[i - 1].x > vine.x) i--;
  s.vines.splice(i, 0, vine);
}

/** The shape of a catapult that fits above the river: its two vines, each { y, len, lean }, or null if the river is too close. */
function slingForm(lowest) {
  const reachBack = SLING_BACK + SLING_APART;
  // The longer vine hangs straight once the catapult is sprung, and a monkey on its tip must still keep out of the river.
  const depth = Math.min(SLING_DEPTH, Math.sqrt(Math.max(0, lowest * lowest - reachBack * reachBack)));
  if (depth < 3) return null;
  const strand = (back) => ({ y: 0, len: Math.hypot(back, depth), lean: Math.atan2(back, depth) });
  return { near: strand(SLING_BACK), far: strand(reachBack) };
}

/**
 * The shape of a liana: a very long vine from the leaf layer above, tied back so that its end hangs in the
 * first storey. `die` is 0 to 1. A monkey on its end at the bottom of the swing is well clear of the river.
 */
function lianaForm(p, die) {
  const len = STOREY + p.riverY - HANG - 1.5 - 0.3 * die;
  return { y: -STOREY, len, lean: Math.acos(clamp((STOREY + 3 + 0.5 * die) / len, 0, 1)), kind: 'plain', liana: true };
}

function growJungle(s) {
  const p = s.p;
  const ahead = Math.max(s.pos.x, s.cur ? s.cur.x : 0) + 40;
  const lowest = p.riverY - HANG - TIP_CLEAR; // a monkey on the tip of any vine keeps its body out of the river
  /**
   * A vine's shape: from the canopy or a bough, a length that keeps its tip clear of the river when it hangs straight,
   * and a lean. Most are tied back towards the monkey; later on a few lean away. A springy vine hangs straight.
   */
  const shape = (n, kind = 'plain') => {
    // A bough never droops so low that the shortest vine there is would reach the river from it.
    const y = clamp(s.rand() < p.boughRate ? 0.6 + Math.max(0, p.boughMax - 0.6) * s.rand() : 0, 0, Math.max(0, lowest - LEN_FLOOR));
    const len = clamp(p.lenMin + (p.lenMax - p.lenMin) * s.rand(), LEN_FLOOR, lowest - y);
    const die = s.rand();
    const much = s.rand();
    let lean = 0;
    if (kind === 'bungee') lean = 0;
    else if (die < p.leanRate) lean = rad(LEAN_MIN + Math.max(0, p.leanMax - LEAN_MIN) * much);
    else if (n >= AWAY_FROM && die > 1 - p.awayRate) lean = -rad(AWAY_MIN + (AWAY_MAX - AWAY_MIN) * much);
    return { y, len, lean, kind };
  };
  let last = s.lastLow;
  while (last.x < ahead) {
    const n = s.nextId++;
    const k = clamp((n - 1) / p.gapRamp, 0, 1);
    // What kind of vine. Never two special ones in a row: a rotten vine needs a sound one to recover on.
    const die = s.rand();
    let kind = 'plain';
    let sling = null;
    if (last.kind === 'plain') {
      if (n >= p.rotFrom && die < p.rotRate) kind = 'rotten';
      else if (p.slingEvery > 0 && n >= s.slingNext && (sling = slingForm(lowest))) kind = 'sling';
    }
    const amp = last.kind === 'rotten' ? p.pumpMax - ROT_AMP_LOSS : p.pumpMax;
    // Where the gap falls between the closest and the widest it may be.
    const share = clamp(p.gapStart + (p.gapEnd - p.gapStart) * k + (s.rand() * 2 - 1) * p.gapJitter, 0, 1);
    // A gap is measured to the free end of the vine, which is what a flight has to get over. An end that hangs
    // high above the vine before is hard to meet: such a vine gets a shorter gap, or is drawn again.
    let form = null;
    let gap = 0; // from where the vine before hangs to where this one hangs
    let room = 0; // and to the nearest part of this one
    for (let tries = 0; tries < 8; tries++) {
      // A catapult that cannot be met fairly here is left out. The last resort hangs straight and as low as a vine can,
      // level with the one before: that can always be met.
      if (kind === 'sling' && tries > 0) kind = 'plain';
      form = kind === 'sling' ? { ...sling.near, kind } : tries < 7 ? shape(n, kind) : { y: last.y, len: lowest - last.y, lean: 0, kind };
      const back = form.len * Math.sin(form.lean); // how far its end hangs before the point it hangs from
      const least = MIN_GAP + Math.max(0, -back);
      const far = fairGap(p, last, form, amp);
      const fits = (toEnd) => canReach(p, last, last.len + HANG, form, toEnd + back, amp) && canReach(p, last, MIN_RADIUS, form, toEnd + back, amp);
      let toEnd = Math.min(far, least + (far - least) * share);
      // The last resort takes whatever gap both grips can cross, the nearest to the one wanted. (With the sliders at
      // their far ends there may be none: then the gap wanted stands.)
      if (tries === 7 && !fits(toEnd)) {
        const span = Math.max(far, least + 3) - least;
        const ok = Array.from({ length: 13 }, (_, i) => least + (span * i) / 12).filter(fits);
        if (ok.length) toEnd = ok.reduce((a, b) => (Math.abs(b - toEnd) < Math.abs(a - toEnd) ? b : a));
      }
      gap = toEnd + back;
      room = Math.min(toEnd, gap);
      if (tries === 7 || (far >= least + 0.5 && fits(toEnd))) break;
    }
    const vine = { id: n, x: last.x + gap, y: form.y, len: form.len, lean: form.lean, kind, broken: false, extra: false };
    // A wide gap may get an extra vine between: a choice of route, and something to grab on the way down.
    // It is kept only if it can be reached, and left again, as fairly as any other vine. Some extras are lianas:
    // very long vines from the storey above, which carry the monkey a long way and can start a high road.
    // Some are springy: a monkey that falls onto one is thrown back up. They are never on the way a monkey has to go.
    if (n >= 3 && room >= 2 * LIANA_CLEAR && kind === 'plain' && last.kind === 'plain' && s.rand() < p.extraRate) {
      const end = last.x + room * (0.4 + 0.2 * s.rand());
      const lianaDie = s.rand();
      const springDie = s.rand();
      const f = p.roadLen > 0 && n >= SLING_FROM && lianaDie < p.lianaRate ? lianaForm(p, s.rand()) : shape(n, n >= BUNGEE_FROM && springDie < p.bungeeRate ? 'bungee' : 'plain');
      if (f.lean < 0) f.lean = 0;
      const extra = { id: s.nextId++, x: end + f.len * Math.sin(f.lean), y: f.y, len: f.len, lean: f.lean, kind: f.kind, broken: false, extra: true };
      const before = end - last.x;
      const after = last.x + room - (f.liana ? end : extra.x);
      const fits = f.liana ? Math.min(before, after) >= LIANA_CLEAR : room >= EXTRA_GAP && Math.min(before, after) >= EXTRA_CLEAR;
      if (fits && fairPair(p, last, extra, extra.x - last.x) && (f.liana || fairPair(p, extra, vine, vine.x - extra.x))) {
        hang(s, extra);
        if (f.liana) {
          Object.assign(extra, { up: true, liana: true, px: end });
          // The road is planned for a monkey that takes the liana by its end at a middling pace.
          const tip = tipOf(extra);
          const sw = firstSwing(p, extra, { x: tip.x - 0.9, y: tip.y - 0.4 }, { x: 8, y: 1.5 });
          if (sw) planRoad(s, [sw], extra);
        }
      }
    }
    hang(s, vine);
    s.lastLow = vine;
    let tail = vine;
    if (kind === 'sling') {
      // The catapult's second vine, further on. The jungle goes on from it: a monkey that holds on is left hanging there.
      const mate = { id: s.nextId, x: vine.x + SLING_APART, y: sling.far.y, len: sling.far.len, lean: sling.far.lean, kind, mate: vine.id, broken: false, extra: false };
      // A catapult is hung only where its throw starts a high road. Where it cannot (the throw too weak to clear the
      // canopy, or no vine up there to suit it), the vine stays an ordinary one and the next vine gets the try.
      if (planRoad(s, slingFlights(p, vine, mate), null) > 0) {
        s.nextId++;
        vine.mate = mate.id;
        hang(s, mate);
        s.lastLow = tail = mate;
        s.slingNext = mate.id + Math.max(2, Math.round(p.slingEvery * (0.6 + 0.8 * s.rand())));
      } else vine.kind = kind = 'plain';
    }
    if (n >= 2 && last.kind !== 'rotten' && s.rand() < p.flyRate) {
      // Both dice are thrown whichever line is laid, so the vines of a jungle never depend on how it is played.
      // The fast line is for a monkey in flow: none until it has a few grabs in a row, the full share at the top multiplier.
      const fast = s.rand() < p.fastFlyRate * clamp((s.streak - FAST_STREAK) / (FLOW_FULL - FAST_STREAK), 0, 1);
      const start = s.rand();
      if (!(fast && addFastFlies(s, last, vine, start))) addFlies(s, last, vine, start);
    }
    if (n >= 4 && kind === 'plain' && vine.y + vine.len >= GOLD_TIP && s.rand() < p.goldRate) addGold(s, vine);
    last = tail;
  }
  const behind = Math.min(s.pos.x, s.cur ? s.cur.x : s.pos.x) - 25;
  const keep = (v) => v.x >= behind || v === s.cur || v === s.lastLow || (s.pair && s.pair.some((e) => e.vine === v));
  if (s.vines.length > 2 && s.vines[0].x < behind) s.vines = s.vines.filter(keep);
  s.flies = s.flies.filter((f) => f.x >= behind);
}

/**
 * Where a catapult throws a monkey that lets go at the top of the draw, at the edge of it, and between the two.
 * The first is the likeliest. A road is planned for these.
 */
function slingFlights(p, near, far) {
  return [1, SLING_READY, (1 + SLING_READY) / 2].map((draw) => slingThrow(p, near, far, slingSeat(near), draw));
}

/** Where a monkey held in a catapult hangs: by its knot, the end of the nearer vine. Wherever it took hold, it gathers itself there. */
function slingSeat(near) {
  const knot = tipOf(near);
  return { x: knot.x - 0.3, y: knot.y - 0.4 };
}

/** How far a catapult is drawn `t` seconds after a monkey took it, as a share of its full stretch: the monkey rocks on it. */
export function slingDraw(p, t) {
  return SLING_LOW + ((1 - SLING_LOW) * (1 - Math.cos((2 * Math.PI * t) / p.slingRock))) / 2;
}

/** Runs a body slung between stretched vines until they have thrown it and gone slack. `st` needs { p, pos, vel, pair }. Returns the flight it leaves on. */
function thrownBy(st) {
  for (let t = 0; t < THROW_MAX; t += DT) {
    bounce(st);
    if (st.pair.every((e) => e.ext === 0)) break;
  }
  const v = Math.hypot(st.vel.x, st.vel.y);
  const k = v > 1e-6 ? (v + flingFor(st.p, v)) / v : 1;
  return { x: st.pos.x, y: st.pos.y, vx: st.vel.x * k, vy: st.vel.y * k };
}

/** Sets how far the vines of a held catapult are stretched: `draw` of their full stretch, from where the limbs hold them now. */
function drawTo(p, pos, pair, draw) {
  for (const end of pair) {
    end.ext = slingPull(p) * draw;
    end.L = Math.hypot(pos.x + end.ox - end.vine.x, pos.y + end.oy - end.vine.y) - end.ext;
  }
}

/** The flight a catapult gives a monkey that hangs in it at `pos` and lets go with it drawn `draw` of the way: { x, y, vx, vy } as the vines go slack. */
export function slingThrow(p, near, far, pos, draw = 1) {
  const st = { p, pos: { ...pos }, vel: { x: 0, y: 0 }, pair: null };
  st.pair = endsFor(st.pos, slingTwo(p, near, far, limbsAt(p, pos, st.vel, 1)));
  drawTo(p, st.pos, st.pair, draw);
  return thrownBy(st);
}

/**
 * What one forward swing does: a monkey takes hold of `vine` at `pos` with velocity `vel`, swings through, and lets go
 * a little before the top. Returns the flight it leaves on, { x, y, vx, vy }, or null if the swing comes to nothing.
 */
function firstSwing(p, vine, pos, vel) {
  const { R, theta, omega } = hangFrom(p, vine, pos, vel);
  if (omega <= 0) return null;
  const g = swingG(p);
  const full = g * R * (1 - Math.cos(rad(p.pumpMax)));
  const h = DT * 2;
  const swing = (until) => {
    let th = theta;
    let om = omega;
    for (let i = 0; i < 20 / h && om > 0 && th < until; i++) {
      let acc = -(g / R) * Math.sin(th);
      if (swingEnergy(p, R, th, om) < full) acc += p.pumpAccel / R;
      om += acc * h;
      th += om * h;
    }
    return { th, om };
  };
  const top = swing(Infinity).th;
  if (top < rad(18)) return null;
  const at = swing(clamp(top - rad(10), rad(15), rad(48)));
  const v = R * Math.max(0, at.om);
  return { x: vine.x + R * Math.sin(at.th), y: vine.y + R * Math.cos(at.th), vx: v * Math.cos(at.th), vy: -v * Math.sin(at.th) };
}

/**
 * A high road: a run of vines in the storey above, each hung where the flight off the one before comes down.
 * Returns how many vines it hung.
 * `flights` are the flights it is planned for, the likeliest first; `prev` is the vine they leave, if any.
 * Nothing up there is promised: a road is short, its gaps suit one swing and not every swing, and it ends in the air.
 * So a monkey up there comes down again sooner or later, into the first storey, whose promises are untouched.
 */
function planRoad(s, flights, prev) {
  const p = s.p;
  if (p.roadLen <= 0 || flights.some((f) => !f)) return 0;
  const r = s.randUp;
  const gf = swingG(p) * p.flightG;
  const count = Math.min(p.roadLen, 2 + Math.floor(r() * (p.roadLen - 1)));
  let from = prev;
  let hung = 0; // vines hung on this road
  for (let i = 0; i < count && flights.length; i++) {
    const f = flights[0];
    const meets = (x, v) => flightMeets(p, x, { x: x.vx, y: x.vy }, v);
    let vine = null;
    for (let tries = 0; tries < 10 && !vine; tries++) {
      // From the leaf layer above, or from a bough drooping out of it. The later tries hang lower and longer, for a flight
      // that does not get high. So does the last vine of a road: it lets the monkey down towards the first storey,
      // and the fall from the end of the road is a short one.
      const high = tries < 5 && i < count - 1;
      const droop = high ? (r() < 0.35 ? 0 : 0.8 + 3 * r()) : 3.5 + r();
      const len = high ? 4 + 2.5 * r() : 6 + 0.5 * r();
      const lean = rad(high ? 22 + 18 * r() : 20 + 6 * r());
      const v = { x: 0, y: -STOREY + droop, len, lean, kind: 'plain' };
      // The planned flight comes down over the vine's end with room to spare, and so meets the vine a little way up from it.
      const depth = v.y + len * Math.cos(lean) - ROAD_ROOM * (high ? 1 + 0.8 * r() : 0.6);
      const disc = f.vy * f.vy - 2 * gf * (f.y - depth);
      if (disc < 0) continue; // the flight never gets that high
      const t = (-f.vy + Math.sqrt(disc)) / gf;
      const end = f.x + f.vx * t;
      v.x = end + len * Math.sin(lean);
      if (t < 0.25 || (from && end - from.x < ROAD_CLEAR)) continue;
      // It must suit the likeliest flight; the first tries ask for every flight. The first vine after a catapult
      // must suit them all: they are the throws its ring allows.
      if (!meets(f, v) || ((tries < 7 || (!prev && i === 0)) && !flights.every((x) => meets(x, v)))) continue;
      vine = v;
    }
    if (!vine) break;
    Object.assign(vine, { id: UP_IDS + s.upCount++, broken: false, extra: false, up: true });
    hang(s, vine);
    hung++;
    // Fireflies all along the way there: the storey above is the rich one.
    const T = meetTime(p, f, { x: f.vx, y: f.vy }, vine);
    layFlies(s, f.x, f.y, f.vx, f.vy, T, false, 5, true);
    from = vine;
    const sw = firstSwing(p, vine, { x: f.x + f.vx * T, y: f.y + f.vy * T + 0.5 * gf * T * T }, { x: f.vx, y: f.vy + gf * T });
    flights = sw ? [sw] : [];
  }
  // The way down from the end of the road: a few fireflies along the flight off its last vine.
  if (from !== prev && flights.length) layFlies(s, flights[0].x, flights[0].y, flights[0].vx, flights[0].vy, 1.1, false, 3, true);
  return hung;
}

/** Gold fireflies under a low vine, where only a monkey holding near its tip, feet all but in the river, swings through them. */
function addGold(s, vine) {
  const r = vine.len + 0.5;
  for (const a of [-0.38, 0, 0.38]) s.flies.push({ x: vine.x + r * Math.sin(a), y: vine.y + r * Math.cos(a), got: false, gold: true });
}

/**
 * Fireflies spread over the middle of a flight that starts at (x0, y0) with velocity (vx, vy) and lasts T.
 * Never bunched: a short hop gets fewer. `most`: how many at most. `up`: laid for the storey above.
 */
function layFlies(s, x0, y0, vx, vy, T, fast, most = FLY_POINTS, up = false) {
  const gf = swingG(s.p) * s.p.flightG;
  const n = clamp(Math.floor(((up ? Math.hypot(vx, vy) : vx) * T * 0.6) / FLY_SPACING), 1, most);
  for (let j = 0; j < n; j++) {
    const t = T * (0.2 + (0.6 * (j + 0.5)) / n);
    s.flies.push({ x: x0 + vx * t, y: y0 + vy * t + 0.5 * gf * t * t, got: false, gold: false, fast, up });
  }
}

/**
 * Fireflies for a monkey in flow: along the flight that carries it from vine `a` to vine `b` the way it has been
 * flying. That is: from as far down the vine as it has been taking hold, let go as far round the swing as it has
 * been letting go, at the speed it has been leaving at. If that flight misses `b`, the nearest let-go that gets there.
 * Returns false if there is no such flight, or the monkey is not going fast.
 */
function addFastFlies(s, a, b, start) {
  const p = s.p;
  const v = s.pace;
  if (v < FAST_PACE) return false;
  const R = clamp(HANG + s.grip * a.len, MIN_RADIUS, a.len + HANG);
  // A little either side of its habit, so the sets are not all on one line.
  const habit = clamp((s.letGo * 180) / Math.PI + (start - 0.5) * FAST_SPREAD, FAST_FROM, p.pumpMax - 4);
  for (let off = 0; off <= FAST_SEARCH; off = off > 0 ? -off : -off + 2) {
    const at = rad(habit + off);
    if (habit + off < FAST_FROM || habit + off > p.pumpMax) continue;
    const x0 = a.x + R * Math.sin(at);
    const y0 = a.y + R * Math.cos(at);
    const vel = { x: v * Math.cos(at), y: -v * Math.sin(at) };
    const T = meetTime(p, { x: x0, y: y0 }, vel, b);
    if (T < 0.2) continue;
    layFlies(s, x0, y0, vel.x, vel.y, T, true);
    return true;
  }
  return false;
}

/** Fireflies along one flight that really does carry the monkey from vine `a` to vine `b`, off a full, high swing. */
function addFlies(s, a, b, start01) {
  const p = s.p;
  const g = swingG(p);
  const R = Math.min(a.len, MIN_RADIUS + 1);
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
    // Where the flight meets vine b: on the part of b that can be held, and not at its very end.
    const T = meetTime(p, { x: a.x + x0, y: a.y + y0 }, { x: vx, y: vy }, b, 0.8 * b.len);
    if (T < 0.2) continue;
    layFlies(s, a.x + x0, a.y + y0, vx, vy, T, false);
    return;
  }
}

/** World positions of the four limbs in flight: a row along the body. */
export function flightLimbs(s) {
  return limbsAt(s.p, s.pos, s.vel, s.facing);
}

/** The four limbs of a monkey flying at `pos` with velocity `vel`, facing `facing` (1 or -1). */
function limbsAt(p, pos, vel, facing) {
  const tilt = clamp(Math.atan2(vel.y, Math.abs(vel.x) + 1e-6), -0.5, 0.5);
  const c = Math.cos(tilt);
  const sn = Math.sin(tilt);
  return LIMB_OFFSETS.map((o) => {
    const d = o * p.limbGap;
    return { x: pos.x + facing * d * c, y: pos.y + d * sn };
  });
}

/** The body follows the flight path, but stays flat enough that the limbs pass a vine one by one. */
export function flightTilt(s) {
  return clamp(Math.atan2(s.vel.y, Math.abs(s.vel.x) + 1e-6), -0.5, 0.5);
}

/**
 * The limb that would grab if the thumb were down now, or null.
 * Returns { vine, limb, d, at, on }: the vine, the limb, how far apart they are, where the limb is, and where on the vine it would take hold.
 */
export function candidate(s) {
  if (s.mode !== 'flight') return null;
  return nearestGrip(s, flightLimbs(s), [0, 1, 2, 3]);
}

/** The closest vine one of `limbs` (indices into `at`) can reach, or null. */
function nearestGrip(s, at, limbs) {
  let best = null;
  for (const vine of s.vines) {
    if (s.ignoreIds.includes(vine.id) || vine.broken) continue;
    const end = vine.x - vine.len * Math.sin(vine.lean || 0);
    if (s.pos.x < Math.min(vine.x, end) - 3 || s.pos.x > Math.max(vine.x, end) + 3) continue;
    for (const i of limbs) {
      const l = at[i];
      const on = gripOn(s.p, vine, l);
      const d = Math.hypot(l.x - on.x, l.y - on.y);
      if (d <= s.p.reach && (!best || d < best.d)) best = { vine, limb: i, d, at: l, on };
    }
  }
  return best;
}

/** How far a catapult's vines are stretched while it is drawn back: enough to give a monkey at rest `slingPower` (BL). */
function slingPull(p) {
  return p.slingPower / Math.sqrt(2 * stretchK(p));
}

/**
 * A catapult taken by a monkey whose limbs are at `limbs`: the lead hand takes the vine further on and the last foot
 * the nearer one, each where it is nearest. Both vines are already stretched.
 */
function slingTwo(p, near, far, limbs) {
  return { front: { vine: far, limb: 0, at: gripOn(p, far, limbs[0]) }, back: { vine: near, limb: 3, at: gripOn(p, near, limbs[3]) }, pre: slingPull(p), k: stretchK(p), sling: true };
}

/**
 * The two-limbed hold a grab of vine `c.vine` turns into, or null for an ordinary grab.
 * A catapult still drawn back: both its vines. A springy vine: hands where the limb reached it, feet a little below.
 * Returns { front, back, pre, k }: each end { vine, limb, at }, how far the vines are stretched already, and how springy they are.
 */
function twoFor(s, c) {
  const v = c.vine;
  if (v.kind === 'bungee') {
    const r = Math.hypot(c.on.x - v.x, c.on.y - v.y);
    // One vine held twice pulls as one vine: each hold has half its spring.
    return { front: { vine: v, limb: 0, at: c.on }, back: { vine: v, limb: 3, at: vineAt(v, Math.min(v.len, r + BUNGEE_SPAN)) }, pre: 0, k: stretchK(s.p) / 2, sling: false };
  }
  if (v.kind !== 'sling' || v.spent) return null;
  const mate = s.vines.find((m) => m.id === v.mate);
  if (!mate || mate.spent) return null;
  const [near, far] = (mate.x - v.x) * s.facing > 0 ? [v, mate] : [mate, v];
  return slingTwo(s.p, near, far, flightLimbs(s));
}

/**
 * The two-limbed hold the monkey would take if the thumb came down now, or null: a catapult or a springy vine within reach.
 * The first grab of a run never is one.
 */
export function pairCandidate(s) {
  const c = s.safe ? null : candidate(s);
  return c ? twoFor(s, c) : null;
}

/** Swing energy per unit mass at radius R, measured from hanging still. */
function swingEnergy(p, R, theta, omega) {
  return 0.5 * (R * omega) ** 2 + swingG(p) * R * (1 - Math.cos(theta));
}

/**
 * The pendulum a monkey at `pos` with velocity `vel` becomes on taking hold of `vine`: about the point the vine
 * hangs from, at the distance its body is now. It keeps the speed it has across the vine; speed along the vine
 * is lost in the jolt. Returns { R, theta, omega }.
 */
function hangFrom(p, vine, pos, vel) {
  const dx = pos.x - vine.x;
  const dy = Math.max(0.2, pos.y - vine.y);
  const R = clamp(Math.hypot(dx, dy), MIN_RADIUS, vine.len + HANG);
  const theta = clamp(Math.atan2(dx, dy), -rad(p.maxAmp), rad(p.maxAmp));
  let omega = (vel.x * Math.cos(theta) - vel.y * Math.sin(theta)) / R;
  const cap = swingG(p) * R * (1 - Math.cos(rad(p.maxAmp)));
  const e = swingEnergy(p, R, theta, omega);
  if (e > cap) omega *= Math.sqrt(Math.max(0, cap - swingG(p) * R * (1 - Math.cos(theta))) / Math.max(1e-9, 0.5 * (R * omega) ** 2));
  return { R, theta, omega };
}

function grab(s, c) {
  const vine = c.vine;
  // The monkey becomes a pendulum where it is. An early grab (the vine still ahead) starts behind the vine and
  // swings all the way through; a late grab (the vine already passed) starts ahead of it and only flicks up.
  // A vine that was tied back is pulled free with the body far behind it: the swing starts high.
  const { R, theta, omega } = hangFrom(s.p, vine, s.pos, s.vel);
  const speedIn = Math.hypot(s.vel.x, s.vel.y);
  const lean = vine.lean || 0;
  vine.lean = 0; // from now on it hangs straight
  if (vine.kind === 'sling') vine.spent = true; // one vine of a catapult taken by itself (its other vine is gone): it is an ordinary vine now
  // Where on a vine it takes hold is part of how this monkey flies: the fast fireflies are laid for it.
  if (!vine.up) s.grip += (clamp((R - HANG) / vine.len, 0, 1) - s.grip) * PACE_BLEND;
  s.mode = 'vine';
  s.cur = vine;
  s.R = R;
  s.theta = theta;
  s.omega = omega;
  s.limb = c.limb;
  arrive(s, vine, { limb: c.limb, hang: c.limb < 2 ? 'hand' : 'foot', x: c.at.x, y: c.at.y, lean, speed: Math.abs(R * omega), kept: speedIn > 0.1 ? Math.abs(R * omega) / speedIn : 1 });
}

/** The ends of a two-limbed hold, for a body at `pos`: see `s.pair`. */
function endsFor(pos, two) {
  return [two.front, two.back].map((c) => ({
    vine: c.vine,
    limb: c.limb,
    ox: c.at.x - pos.x,
    oy: c.at.y - pos.y,
    L: Math.hypot(c.at.x - c.vine.x, c.at.y - c.vine.y) - two.pre,
    k: two.k,
    ext: two.pre,
  }));
}

/**
 * The stretch: a hold with the lead hand and the last foot at once, on the two vines of a catapult or both on
 * one springy vine. Each limb takes hold where the vine is, and from then on the monkey is slung between the
 * two grips like the seat of a swing on two ropes. Each vine is a spring from where it hangs to its grip.
 * A springy vine is unstretched at the length it has now: the monkey's speed stretches it, and it gives that
 * back. A catapult's vines are stretched already and its knot is tied down, so it holds the monkey where it is
 * until the monkey lets go; then they throw it towards where they hang from: forward and up.
 */
function stretchGrab(s, two) {
  // A catapult is held from one place, by its knot, wherever the monkey took it: the vines are fitted to that place,
  // and the monkey is drawn to it (see stepStretch). So what it throws depends only on how far it is drawn.
  const seat = two.sling ? slingSeat(two.back.vine.x <= two.front.vine.x ? two.back.vine : two.front.vine) : null;
  if (seat) {
    const [near, far] = two.back.vine.x <= two.front.vine.x ? [two.back.vine, two.front.vine] : [two.front.vine, two.back.vine];
    two = slingTwo(s.p, near, far, limbsAt(s.p, seat, { x: 0, y: 0 }, 1));
    s.facing = 1;
  }
  const ends = endsFor(seat || s.pos, two);
  if (seat) drawTo(s.p, seat, ends, slingDraw(s.p, 0));
  s.seat = seat;
  s.mode = 'stretch';
  s.pair = ends;
  s.cur = null;
  s.limb = two.front.limb;
  s.stretchT = 0;
  s.thrown = false;
  s.stillT = 0;
  s.peakExt = 0;
  s.stretches++;
  // A catapult holds the monkey until it lets go: see stepStretch. Its vines can be taken this way only once.
  s.cocked = two.sling;
  s.fired = false;
  s.ready = false;
  for (const e of ends) if (e.vine.kind === 'sling') Object.assign(e.vine, { lean: 0, spent: true });
  // It scores, and counts against the river, as a grab of the further vine.
  const far = two.front.vine.x > two.back.vine.x ? two.front : two.back;
  const speed = Math.hypot(s.vel.x, s.vel.y);
  arrive(s, far.vine, { limb: two.front.limb, limb2: two.back.limb, hang: 'stretch', stretch: true, sling: two.sling, x: two.front.at.x, y: two.front.at.y, x2: two.back.at.x, y2: two.back.at.y, speed, kept: 1 });
}

/** What every grab does to the run: the score, the streak, the river's clock, the event. `vine` is the vine that counts. */
function arrive(s, vine, ev) {
  const ahead = placeOf(vine) > s.dist + 0.01;
  s.catchT = s.t;
  s.turns = 0;
  s.tops = 0;
  s.safe = false;
  s.ignoreIds = [];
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
    if (!vine.up) warn(s);
  }
  // Flow: a streak of grabs, each on a vine further on. Going back, or grabbing the same vine again, ends it.
  if (ahead || s.catches === 1) s.streak++;
  else endStreak(s);
  const mult = multiplier(s);
  // The storey above is the rich one: a grab there scores double.
  const points = Math.round(Math.max(0, placeOf(vine) - s.dist)) * mult * (vine.up ? UP_SCORE : 1);
  s.score += points;
  s.dist = Math.max(s.dist, placeOf(vine));
  if (vine.up) s.ups++;
  s.events.push({ type: 'catch', kind: vine.kind, extra: vine.extra, up: !!vine.up, streak: s.streak, mult, points, ...ev });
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
  if (s.mode === 'stretch' && s.cocked) {
    const f = launchOf(s);
    return { x: f.vx, y: f.vy };
  }
  if (s.mode === 'stretch') {
    const v = Math.hypot(s.vel.x, s.vel.y);
    const k = v > 1e-6 && kick ? (v + flingFor(s.p, v)) / v : 1;
    return { x: s.vel.x * k, y: s.vel.y * k };
  }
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
    if (!s.cur.up && s.theta > 0) s.letGo += (s.theta - s.letGo) * PACE_BLEND;
  }
  s.ignoreIds = [s.cur.id];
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

/** The push a monkey gives as it lets go of a stretch: a flat amount, never more than a share of the speed it has, like the kick. */
function flingFor(p, speed) {
  return Math.min(p.flingPush, speed * KICK_SHARE);
}

/** Where a limb of a stretch holds its vine now: the grip rides with the body. */
export function stretchGrip(s, end) {
  return { x: s.pos.x + end.ox, y: s.pos.y + end.oy };
}

/** How far a vine of a stretch is stretched now, past the length it was grabbed at (BL). */
export function stretchOf(s, end) {
  return Math.max(0, Math.hypot(s.pos.x + end.ox - end.vine.x, s.pos.y + end.oy - end.vine.y) - end.L);
}

/** The springiness of a stretched vine: its pull per BL of stretch, per unit mass. */
export function stretchK(p) {
  return (2 * Math.PI / p.stretchPeriod) ** 2;
}

/**
 * The speed the stretch could give back: what the monkey has now, plus what is
 * stored in the stretched vines, as one speed. Drawn as how hard it will throw.
 */
export function stretchPower(s) {
  if (s.mode !== 'stretch') return 0;
  let e = 0.5 * (s.vel.x ** 2 + s.vel.y ** 2);
  for (const end of s.pair) e += 0.5 * end.k * stretchOf(s, end) ** 2;
  return Math.sqrt(2 * e);
}

/** The flight a held catapult would give the monkey if it let go now: { x, y, vx, vy } as the vines go slack. */
function launchOf(s) {
  const st = { p: s.p, pos: { ...s.seat }, vel: { x: 0, y: 0 }, pair: s.pair.map((e) => ({ ...e })) };
  drawTo(s.p, st.pos, st.pair, slingDraw(s.p, s.stretchT));
  return thrownBy(st);
}

/** True while a held catapult is at the top of its draw: the throw its road is planned for. */
export function slingReady(s) {
  return s.mode === 'stretch' && s.cocked && slingDraw(s.p, s.stretchT) >= SLING_READY;
}

/** Lets go of both vines of a stretch. The monkey flies on with the velocity it has, and a push. */
function releaseStretch(s) {
  const v = Math.hypot(s.vel.x, s.vel.y);
  s.vel = releaseVel(s);
  const out = Math.hypot(s.vel.x, s.vel.y);
  if (Math.abs(s.vel.x) > 0.3) s.facing = s.vel.x > 0 ? 1 : -1;
  if (s.vel.x > 0) s.pace = s.pace > 0 ? s.pace + (out - s.pace) * PACE_BLEND : out;
  const [front, back] = s.pair;
  // Each vine springs back to hang straight, and swings on from there.
  const slant = (e) => Math.atan2(s.pos.x + e.ox - e.vine.x, s.pos.y + e.oy - e.vine.y);
  s.ignoreIds = [front.vine.id, back.vine.id];
  s.ignoreT = s.p.regrabMs / 1000;
  s.events.push({ type: 'release', stretch: true, x: s.pos.x, y: s.pos.y, vineId: front.vine.id, theta: slant(front), omega: 0 });
  s.events.push({ type: 'fling', x: s.pos.x, y: s.pos.y, vx: s.vel.x, vy: s.vel.y, speed: out, added: out - v, sling: front.vine.kind === 'sling', backId: back.vine.id, backTheta: slant(back), stretch: Math.max(front.ext, back.ext) });
  s.mode = 'flight';
  s.pair = null;
}

/** The pull of the two vines of a stretch on the monkey, with gravity, at `pos`. Sets each vine's `ext`. */
function stretchAccel(s, pos) {
  const a = { x: 0, y: swingG(s.p) };
  for (const end of s.pair) {
    const dx = pos.x + end.ox - end.vine.x;
    const dy = pos.y + end.oy - end.vine.y;
    const d = Math.hypot(dx, dy);
    end.ext = Math.max(0, d - end.L);
    if (end.ext > 0) {
      a.x -= (end.k * end.ext * dx) / d;
      a.y -= (end.k * end.ext * dy) / d;
    }
  }
  return a;
}

/**
 * A stretched monkey that has come to rest lets go with the limb on the vine
 * behind, and is left hanging from the vine further on like after any grab:
 * a pendulum where it is. So a stretch can always be left the way a vine can.
 * No new grab is scored, and the swings already spent still count against the river.
 */
function settle(s) {
  const p = s.p;
  const [a, b] = s.pair;
  const far = a.vine.x >= b.vine.x ? a : b;
  const near = far === a ? b : a;
  const vine = far.vine;
  Object.assign(s, hangFrom(p, vine, s.pos, s.vel));
  s.events.push({ type: 'settle', x: s.pos.x + near.ox, y: s.pos.y + near.oy, vineId: near.vine.id, theta: Math.atan2(s.pos.x + near.ox - near.vine.x, s.pos.y + near.oy - near.vine.y) });
  s.mode = 'vine';
  s.cur = vine;
  s.limb = far.limb;
  s.pair = null;
  s.catchT = s.t;
  s.turns = 0;
  // It starts this swing from rest, so it is owed its full swings to leave on, like any monkey still working its swing up.
  s.fullSwings = 0;
}

/**
 * One step held between two vines. Each vine is a spring from its anchor to
 * where the limb holds it, and pulls only when stretched past the length it
 * was grabbed at; slack, it does nothing. Gravity is the swing's. While the
 * vines throw the monkey back the first time nothing is lost. A monkey that
 * holds on past the top of that throw soaks the bounce up with its legs
 * (stretchDrag), so one that never lets go comes to rest.
 */
function stepStretch(s) {
  const p = s.p;
  if (s.cocked) {
    // A catapult holds the monkey: its knot is tied down, and takes up the speed the monkey brought as it draws
    // the monkey in to hang by the knot. There the monkey rocks, drawing the vines further and letting them back, slowly: a moment to gather itself,
    // and then a time to pick. The vines do nothing to it until it lets go.
    const pull = Math.min(1, SLING_GRIP * DT);
    s.vel = { x: ((s.seat.x - s.pos.x) * pull) / DT, y: ((s.seat.y - s.pos.y) * pull) / DT };
    s.pos.x += s.vel.x * DT;
    s.pos.y += s.vel.y * DT;
    drawTo(p, s.seat, s.pair, slingDraw(p, s.stretchT));
    // The top of the draw is heard: that is when to let go.
    const ready = slingDraw(p, s.stretchT) >= SLING_READY;
    if (ready && !s.ready) s.events.push({ type: 'taut', x: s.pos.x, y: s.pos.y });
    s.ready = ready;
  } else {
    const rising = s.vel.y < 0;
    bounce(s);
    for (const end of s.pair) s.peakExt = Math.max(s.peakExt, end.ext);
    // A catapult let go of: the monkey rides the throw until the vines are slack, and flies.
    // (Or until the throw has had its time: vines too weak to throw it clear let it go with the speed it has.)
    if (s.fired) {
      s.firedT += DT;
      if (s.pair.every((e) => e.ext === 0) || s.firedT >= THROW_MAX - DT / 2) releaseStretch(s);
      return;
    }
    // The top of the first throw: from here on, holding on costs speed.
    if (!s.thrown && s.peakExt > 0 && rising && s.vel.y >= 0) s.thrown = true;
    if (s.thrown) {
      const keep = Math.max(0, 1 - p.stretchDrag * DT);
      s.vel.x *= keep;
      s.vel.y *= keep;
    }
  }
  // The river's clock: a stretch counts one swing for every swing period it lasts. After the first it is dawdling.
  s.stretchT += DT;
  while (s.stretchT >= (s.tops + 1) * p.period) {
    s.tops++;
    s.swings++;
    s.fullSwings++;
    if (!s.dawdling) {
      s.dawdling = true;
      s.riseT = 0;
    }
    warn(s);
  }
  riseOrEbb(s);
  if (s.pos.y - riverLevel(s) > p.sweepDepth) {
    s.vel = { x: 0, y: 0 };
    s.pair = null;
    drown(s, 'swept');
    return;
  }
  takeFlies(s);
  // At rest, the feet let go and the monkey hangs from the vine further on.
  s.stillT = s.thrown && Math.hypot(s.vel.x, s.vel.y) < STILL_SPEED ? s.stillT + DT : 0;
  if (s.stillT >= STILL_TIME) settle(s);
}

/** One step of a body slung between two stretched vines: `s` needs { p, pos, vel, pair }. Sets each vine's `ext`. */
function bounce(s) {
  // Half a step of speed, a step of travel, the other half: the bounce neither gains nor loses by the arithmetic.
  const a0 = stretchAccel(s, s.pos);
  s.vel.x += 0.5 * a0.x * DT;
  s.vel.y += 0.5 * a0.y * DT;
  s.pos.x += s.vel.x * DT;
  s.pos.y += s.vel.y * DT;
  const a1 = stretchAccel(s, s.pos);
  s.vel.x += 0.5 * a1.x * DT;
  s.vel.y += 0.5 * a1.y * DT;
  // A vine stretches only so far: past that it holds like a rope, and the speed into it is lost.
  for (const end of s.pair) {
    const dx = s.pos.x + end.ox - end.vine.x;
    const dy = s.pos.y + end.oy - end.vine.y;
    const d = Math.hypot(dx, dy);
    const most = end.L + MAX_STRETCH;
    if (d > most) {
      const ux = dx / d;
      const uy = dy / d;
      s.pos.x -= ux * (d - most);
      s.pos.y -= uy * (d - most);
      end.ext = MAX_STRETCH;
      const out = s.vel.x * ux + s.vel.y * uy;
      if (out > 0) {
        s.vel.x -= out * ux;
        s.vel.y -= out * uy;
      }
    }
  }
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
  else if (s.mode === 'stretch' && s.cocked) {
    // Letting go of a catapult cuts it loose: from here its vines throw the monkey, and it flies when they are slack.
    s.cocked = false;
    s.fired = true;
    s.firedT = 0;
    s.throws++;
    // It is thrown from where it hangs by the knot (a monkey that lets go before it has got there is put there),
    // with the vines drawn as far as they are at this moment: the draw that was shown and rung.
    s.pos = { ...s.seat };
    s.vel = { x: 0, y: 0 };
    drawTo(s.p, s.seat, s.pair, slingDraw(s.p, s.stretchT));
    s.events.push({ type: 'fire', x: s.pos.x, y: s.pos.y, draw: slingDraw(s.p, s.stretchT) });
  } else if (s.mode === 'stretch' && !s.fired) releaseStretch(s);
}

/**
 * The river gives warning. Each forward swing a dawdling monkey finishes, short of the one that floods, is counted
 * out loud: `left` swings to go.
 */
function warn(s) {
  if (s.swings < s.p.riseSwings) s.events.push({ type: 'warn', left: s.p.riseSwings - s.swings, swings: s.swings });
}

/** The river drops back towards where it rests. */
function ebb(s) {
  if (s.rise > 0) s.rise = Math.max(0, s.rise - s.p.riseFall * DT);
}

/** Under a dawdling monkey the river creeps, then floods once its swings are spent; otherwise it drops back. */
function riseOrEbb(s) {
  const p = s.p;
  if (!s.dawdling) {
    ebb(s);
    return;
  }
  const flood = s.swings >= p.riseSwings && s.fullSwings >= FULL_SWINGS;
  const creepTop = Math.max(0, TIP_CLEAR + p.sweepDepth - CREEP_CLEAR);
  if (flood) s.rise = Math.min(p.riverY - RISE_TOP, s.rise + p.riseFlood * DT);
  else if (s.rise < creepTop) s.rise = Math.min(creepTop, s.rise + p.riseCreep * DT);
  if ((s.riseT -= DT) <= 0) {
    s.riseT = flood ? RISE_TICK / 2 : RISE_TICK;
    s.events.push({ type: 'rise', rise: s.rise, swings: s.swings, flood });
  }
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
    s.events.push({ type: 'fly', x: f.x, y: f.y, n: s.flyRun, points, gold: f.gold, up: !!f.up });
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
    // The river cannot reach a vine of the storey above. What ends a wait up there is the monkey's grip (see below).
    if (s.cur.up) ebb(s);
    else {
      if (s.turns >= 1 && !s.dawdling) {
        s.dawdling = true;
        s.riseT = 0;
      }
      riseOrEbb(s);
    }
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
        if (!s.cur.up) warn(s);
      }
      // A rotten vine allows that one swing back, then gives way at the top of the next forward swing.
      // Always a forward one, however the monkey came to the vine: a vine that snapped at the back of
      // its swing could drop the monkey onto the vine before, with a stump and a gap too wide in front of it.
      if (s.cur.kind === 'rotten' && before > 0 && s.tops >= ROT_TOPS) {
        s.cur.broken = true;
        s.events.push({ type: 'snap', vineId: s.cur.id, x: s.cur.x, y: s.cur.y, len: s.cur.len, theta: s.theta });
        endStreak(s);
        release(s, false);
      } else if (s.cur.up && before > 0 && s.swings >= p.riseSwings && s.fullSwings >= FULL_SWINGS) {
        // A vine of the storey above cannot be sat on either: after as many forward swings as the river allows
        // below, and a full one to leave on, the monkey's grip slips at the top of the swing.
        const at = gripPos(s);
        s.events.push({ type: 'slip', x: at.x, y: at.y });
        endStreak(s);
        release(s, false);
      }
    }
  } else if (s.mode === 'stretch') {
    stepStretch(s);
  } else if (s.mode === 'flight') {
    ebb(s);
    s.vel.y += swingG(p) * p.flightG * DT;
    s.pos.x += s.vel.x * DT;
    s.pos.y += s.vel.y * DT;
    // The vine just left can be grabbed again only after a moment, and only by a monkey that is dropping beside it, not flying on.
    if (s.ignoreIds.length && (s.ignoreT -= DT) <= 0 && Math.abs(s.vel.x) < REGRAB_SPEED) s.ignoreIds = [];
    takeFlies(s);
    // A catapult or a springy vine is taken with hands and feet at once: the stretch. The first grab of a run never is one.
    const c = s.held || s.safe ? candidate(s) : null;
    if (c) {
      const two = s.safe ? null : twoFor(s, c);
      if (two) stretchGrab(s, two);
      else grab(s, c);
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

/** Where the monkey would start to fly from, and how fast, if it let go now. A held catapult throws it first. */
function leaving(s) {
  if (s.mode === 'stretch' && s.cocked) {
    const f = launchOf(s);
    return { pos: { x: f.x, y: f.y }, vel: { x: f.vx, y: f.vy } };
  }
  return { pos: bodyPos(s), vel: releaseVel(s) };
}

/**
 * The flight path the monkey would take if it let go now, as points up to the
 * river. Used by the optional aim arc.
 */
export function previewRelease(s, stepT = 1 / 30, maxT = 1.6) {
  if (s.mode !== 'vine' && s.mode !== 'stretch') return [];
  const g = swingG(s.p) * s.p.flightG;
  const { pos: p0, vel: v0 } = leaving(s);
  const pts = [];
  for (let t = 0; t <= maxT; t += stepT) {
    const y = p0.y + v0.y * t + 0.5 * g * t * t;
    pts.push({ x: p0.x + v0.x * t, y });
    if (y > riverLevel(s)) break;
  }
  return pts;
}

/** Where the monkey is in x for "what is ahead": the vine it holds, the further vine of a stretch, or itself in the air. */
function hereX(s) {
  if (s.mode === 'vine') return s.cur.x;
  if (s.mode === 'stretch') return Math.max(s.pair[0].vine.x, s.pair[1].vine.x);
  return s.pos.x;
}

/**
 * The next few vines of the first storey ahead of the monkey that can still be grabbed.
 * (The vines of the storey above are left out: nothing promises that they can be reached.)
 */
export function vinesAhead(s, count = 3) {
  const x = hereX(s);
  const out = [];
  for (const v of s.vines) {
    if (v.x > x + 0.1 && !v.broken && !v.up && !s.ignoreIds.includes(v.id)) out.push(v);
    if (out.length >= count) break;
  }
  return out;
}

/** The next vine ahead of the monkey that can still be grabbed. */
export function nextVine(s) {
  return vinesAhead(s, 1)[0] || null;
}

/**
 * The vines a let-go could be aimed at: the next few of the first storey, more of them for a monkey that is high
 * or being thrown, and with `high` the vines of the storey above that hang ahead as well.
 */
function targets(s, high) {
  const far = s.mode === 'stretch' || (s.cur && s.cur.up);
  const out = vinesAhead(s, far ? 8 : 3);
  if (!high) return out;
  const x = hereX(s);
  for (const v of s.vines) if (v.up && !v.broken && v.x > x + 0.1 && v.x < x + 30 && !s.ignoreIds.includes(v.id)) out.push(v);
  return out;
}

/**
 * When a flight from `from` with velocity `v` first brings a limb across the part of `vine` that can be held
 * (as far down it as `low`), in seconds, or -1 if it never does. The vine is a line from where it hangs,
 * straight down or leaning; the flight is a parabola.
 */
export function meetTime(p, from, v, vine, low = vine.len + p.reach * 0.5) {
  const lead = 1.5 * p.limbGap;
  const a = vine.lean || 0;
  const sn = Math.sin(a);
  const cs = Math.cos(a);
  const g = swingG(p) * p.flightG;
  const high = holdFrom(p, vine);
  let best = -1;
  // The lead hand reaches the vine first; the last foot leaves it last.
  for (const off of [lead, 0, -lead]) {
    const qa = 0.5 * g * sn;
    const qb = v.x * cs + v.y * sn;
    const qc = (from.x + off - vine.x) * cs + (from.y - vine.y) * sn;
    const ts = [];
    if (Math.abs(qa) < 1e-9) {
      if (Math.abs(qb) > 0.01) ts.push(-qc / qb);
    } else {
      const d = qb * qb - 4 * qa * qc;
      if (d >= 0) ts.push((-qb - Math.sqrt(d)) / (2 * qa), (-qb + Math.sqrt(d)) / (2 * qa));
    }
    for (const t of ts) {
      if (!(t >= 0) || (best >= 0 && t >= best)) continue;
      const r = -(from.x + off + v.x * t - vine.x) * sn + (from.y + v.y * t + 0.5 * g * t * t - vine.y) * cs;
      if (r > high && r < low) best = t;
    }
  }
  return best;
}

/** True if a flight from `from` with velocity `v` brings a limb within reach of `vine`. */
export function flightMeets(p, from, v, vine) {
  return meetTime(p, from, v, vine) >= 0;
}

/**
 * True while letting go now would carry the monkey to a vine ahead: one of the next few of the first storey or,
 * unless `high` is false, a vine of the storey above. `spare`: ask for a flight that meets the vine with this
 * share of its length to spare above its end, not one that only just catches the end.
 */
export function reachesNext(s, high = true, spare = 0) {
  const meets = (from, v) => targets(s, high).some((vine) => meetTime(s.p, from, v, vine, spare ? vine.len * (1 - spare) : undefined) >= 0);
  if (s.mode === 'stretch') {
    const { pos, vel } = leaving(s);
    return vel.x * s.facing > 0 && meets(pos, vel);
  }
  if (s.mode !== 'vine' || s.omega <= 0) return false;
  return meets(bodyPos(s), releaseVel(s));
}

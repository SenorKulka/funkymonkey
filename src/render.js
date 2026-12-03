// Drawing only. Reads the game state from sim.js and never changes it.
import { drawMonkey as paintMonkey, hangPose } from './monkey.js';
import { HANG, LEAF_LAYERS, STOREY, bodyPos, candidate, flightLimbs, flightTilt, flow, gripPos, multiplier, pairCandidate, drawReady, heldDraw, previewRelease, riverLevel, stretchGrip, tipOf } from './sim.js';

const COL = {
  // A Japanese macaque: grey-tan fur, a cream chest, a bare rosy face.
  fur: '#bfa98c',
  furFar: '#8f7b63',
  belly: '#eadcc6',
  face: '#ea5a70',
  muzzle: '#f58f9b',
  hand: '#ffd23f',
  foot: '#3fe0ff',
  toe: '#ff7a59',
  vine: '#b6f23a',
  vineEdge: '#3f6a12',
  ink: '#06181a',
  text: '#f4fff2',
  fly: '#fff7a8',
  gold: '#ffb21c',
  bough: '#2e2414',
  boughLit: '#57452a',
};
const VINE = {
  plain: { core: COL.vine, edge: COL.vineEdge, leaf: '#6cc437', leafLit: '#9be552' },
  rotten: { core: '#b08a52', edge: '#3a2912', leaf: '#8a7a3c', leafLit: '#a08c44' },
  // A catapult's two vines are golden, a springy vine pale and blue-green: each is told apart at a glance.
  sling: { core: '#ffd166', edge: '#6a4a12', leaf: '#c9a13a', leafLit: '#f0c860' },
  bungee: { core: '#a8f5e0', edge: '#1d6457', leaf: '#5fc9a8', leafLit: '#a5f0d6' },
};
const TIE = 'rgba(226, 240, 190, 0.5)'; // the thread that ties a vine back
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", sans-serif';
const CAM_LEAD = 0.24; // the held vine sits this share of the screen from the left edge
const FLIP_TIME = 0.42; // seconds a somersault takes
const MIN_VIEW_W = 14; // body lengths that must fit across, however narrow the window
// The camera follows the monkey up once it is above the canopy line (y = 0). Below that it never moves, so the first storey looks as it always did.
const CAM_RAMP = 3; // BL above the canopy line over which the camera goes from still to following fully
const CAM_RIDE = 0.42; // high up, the monkey rides this share of the screen down from the top
const CAM_LOOK = 0.2; // the camera looks ahead by this many seconds of the monkey's vertical speed:
const CAM_LOOK_UP = 3; // up when it rises (BL at most),
const CAM_LOOK_DOWN = 2.5; // and down when it falls, so the river comes back into view early
const CAM_FALL_AHEAD = 0.3; // falling, the camera heads back to the first storey this many seconds before the monkey gets there
const CAM_BAND = 1; // high up, the monkey can move this far before the camera stirs (BL)
const CAM_RATE = 6; // how quickly the camera closes on where it wants to be (per s)
const CAM_SPEED_RATE = 8; // the monkey's vertical speed is smoothed before the camera uses it, so a grab does not jerk the view (per s)
const CAM_EDGE_TOP = 1; // the monkey is kept at least this far below the top of the screen (BL),
const CAM_EDGE_RISING = 0.12; // and this many seconds of its rise further, up to 2.5 BL: room to see what it is rising into
const CAM_EDGE_RATE = 15; // how firmly the camera is pushed up to keep that room (per s)
const CAM_EDGE_HARD = 0.5; // whatever else, the monkey is never nearer an edge of the screen than this (BL)
const CAM_EDGE_BOTTOM = 1.5; // while the camera is up, the monkey is kept this far above the bottom of the screen (BL)
const CAM_EDGE_SIDE = 1.5; // and it is never nearer the left or right edge than this (BL)
const CAM_SWING = 7.5; // a swing wider than any first-storey vine gives carries the camera along with it (BL to either side of the vine)
const CAM_AIM = 3.5; // held in a catapult, the camera rises this far to show where the throw goes (BL)
const CAM_TOP = (LEAF_LAYERS - 1) * STOREY + 8; // the camera's highest rise: there the backdrop shows its very top (BL)
const BG_TALL = 2.25; // the tall backdrop is drawn this many screens high
const BG_HOME = 0.85; // in the first storey the screen's bottom edge is this far down the backdrop
const BG_SIDE = 0.06; // how fast the backdrop slides sideways, against the vines
const LEAF_H = 3.2; // a leaf layer's picture is this tall (BL): the leaves fill the middle three quarters of it
const LEAF_UP = 2.25; // and its top edge sits this far above the layer's line, so the lowest leaves hang half a body length below

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const limbColor = (i) => (i < 2 ? COL.hand : COL.foot);
const FLIGHT_LIFT = 0.3; // in flight the body rides this far above the row of hands and feet (BL)
/** A fixed pseudo-random number in 0..1 for a whole number: the scenery never flickers. */
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Pale yellow with no flow, hot orange at full flow. */
const flowColor = (f) => `hsl(${58 - 38 * f}, 100%, ${72 - 14 * f}%)`;

export function createRenderer(canvas, assets) {
  const ctx = canvas.getContext('2d');
  let W = 1;
  let H = 1;
  let S = 1; // pixels per body length, as drawn now
  let anchorPx = 0; // screen y of the canopy line, y = 0
  let baseS = 1; // pixels per body length with the camera all the way in
  let riverPx = 0; // screen y of the resting river surface: it stays put while the camera pulls back
  let lastRise = 0; // how far the river had risen at the last frame
  let surge = 0; // 0 to 1: how hard the river is rising right now, eased. It roughens and whitens the water.
  let zoom = 1; // 1 = all the way in; above 1 the camera has pulled back
  let flip = 0; // seconds left of a somersault
  let flipDir = 1;
  let toast = null; // a finished mission, announced for a moment
  let time = 0;
  let viewH = 9.5; // body lengths from the top of the screen to the bottom
  let camX = -4;
  let camY = 0; // how far the camera has risen: 0 in the first storey, negative above it (BL)
  let camVy = 0; // the monkey's vertical speed as the camera sees it: smoothed (BL/s)
  let camV = 0; // camera speed in BL/s, smoothed: drives the speed streaks
  let shake = 0;
  let safe = { l: 0, r: 0, t: 0, b: 0 }; // screen edges to keep words clear of (notch, home bar)
  const vineSwing = new Map(); // vine id -> { a, w }: the swing left in a vine after the monkey goes
  let parts = [];
  let labels = [];
  let rings = [];
  let trail = [];
  let shownScore = 0;
  let scorePop = 0;
  // The drawn monkey is the pose the rules give plus an offset that fades, so
  // a change of pose (catch, flip, let go) eases in without the drawn limbs
  // lagging behind the real ones.
  const vis = { key: '', c: { x: 0, y: 0 }, ang: 0, head: 0, bend: 0, lift: 0, limbs: [0, 1, 2, 3].map(() => ({ x: 0, y: 0 })), off: null };

  /** A pointed leaf at a screen point: `l` long from tip to tip, `w` across, lying along `a`. Fills with the colour already set. */
  function leaf(x, y, l, w, a) {
    const cx = Math.cos(a) * l * 0.5;
    const cy = Math.sin(a) * l * 0.5;
    const nx = -Math.sin(a) * w;
    const ny = Math.cos(a) * w;
    ctx.beginPath();
    ctx.moveTo(x - cx, y - cy);
    ctx.quadraticCurveTo(x + nx, y + ny, x + cx, y + cy);
    ctx.quadraticCurveTo(x - nx, y - ny, x - cx, y - cy);
    ctx.fill();
  }

  // Soft round lights, each painted once and then stamped: a firefly's glow costs one picture, not a gradient a frame.
  const glows = new Map();
  function glow(color) {
    let g = glows.get(color);
    if (!g) {
      g = document.createElement('canvas');
      g.width = g.height = 64;
      const c = g.getContext('2d');
      const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, color);
      grad.addColorStop(0.25, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.9;
      c.fillStyle = grad;
      c.fillRect(0, 0, 64, 64);
      glows.set(color, g);
    }
    return g;
  }

  function layout(riverY = 7.5) {
    baseS = Math.min(H / viewH, W / MIN_VIEW_W);
    const spare = H - viewH * baseS;
    riverPx = 1.05 * baseS + spare * 0.4 + riverY * baseS;
    S = baseS / zoom;
    anchorPx = riverPx - riverY * S;
  }

  /** Sets the colours of the monkey's hands and feet. */
  function setPalette(pal) {
    COL.hand = pal.hand;
    COL.foot = pal.foot;
  }

  function resize(insets) {
    if (insets) safe = insets;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layout();
  }

  const sx = (x) => (x - camX) * S;
  const sy = (y) => anchorPx + (y - camY) * S;
  /** How far down the screen (px) a row of scenery has slid because the camera has risen: `depth` 1 moves with the vines, less is further off. */
  const sunk = (depth) => -camY * S * depth;

  function onEvent(e, s) {
    if (e.type === 'start') {
      camX = s.pos.x + 1 - CAM_LEAD * (W / S);
      camY = 0;
      camVy = 0;
      camV = 0;
      parts = [];
      labels = [];
      rings = [];
      trail = [];
      shownScore = 0;
      surge = 0;
      zoom = 1;
      flip = 0;
      vineSwing.clear();
    } else if (e.type === 'catch') {
      const color = e.limb < 2 ? COL.hand : COL.foot;
      if (e.points > 0 && e.mult > 1) labels.push({ x: e.x, y: e.y - 0.5, text: `+${e.points}`, color: flowColor(flow(s)), t: 0, life: 0.8, size: 0.42 });
      rings.push({ x: e.x, y: e.y, t: 0, life: 0.3, color });
      // The faster the grab, the more leaves it shakes loose.
      burst(e.x, e.y, Math.round(clamp(e.speed, 3, 14)), ['#8fe04a', '#b6f23a', '#4fae5a'], 2 + e.speed * 0.35, 'leaf');
      // A stretch takes hold of two vines: the feet's one shakes too.
      if (e.stretch) {
        rings.push({ x: e.x2, y: e.y2, t: 0, life: 0.3, color: COL.foot });
        burst(e.x2, e.y2, Math.round(clamp(e.speed, 3, 14)), ['#8fe04a', '#b6f23a', '#4fae5a'], 2 + e.speed * 0.35, 'leaf');
      }
      // A grab that fought the vine and lost its speed jolts.
      if (e.kept < 0.75) shake = Math.max(shake, (1 - e.kept) * 0.3);
      // A vine that was tied back comes free: its thread snaps.
      if (Math.abs(e.lean || 0) > 0.05) burst(e.x, e.y, 5, ['#eef7cf', '#ffffff'], 3.5, 'dot');

      // The first grab above the canopy says what it is worth.
      if (e.up && e.points > 0 && e.mult <= 1) labels.push({ x: e.x, y: e.y - 0.5, text: `+${e.points}`, color: COL.fly, t: 0, life: 0.8, size: 0.42 });
    } else if (e.type === 'release') {
      vineSwing.set(e.vineId, { a: e.theta, w: e.omega });
      // Let go from a foot grip, the monkey turns a somersault on its way out.
      if (!e.stretch && s.limb >= 2 && Math.abs(s.vel.x) > 2) {
        flip = FLIP_TIME;
        flipDir = s.vel.x > 0 ? 1 : -1;
      }
    } else if (e.type === 'kick') {
      // A puff where the feet pushed off, thrown back along the way out.
      const v = Math.hypot(e.vx, e.vy) || 1;
      for (let i = 0; i < 8; i++) {
        const back = 1.5 + Math.random() * 3.5;
        parts.push({
          x: e.x, y: e.y, vx: (-e.vx / v) * back + (Math.random() - 0.5) * 2.4, vy: (-e.vy / v) * back + (Math.random() - 0.5) * 2.4,
          t: 0, life: 0.28 + Math.random() * 0.22, color: i % 3 ? '#f4fff2' : COL.foot, kind: 'puff', rot: 0, spin: 0,
        });
      }
      rings.push({ x: e.x, y: e.y, t: 0, life: 0.28, color: COL.foot });
    } else if (e.type === 'fling') {
      // Thrown by the two vines of a stretch: both whip back, and a puff is left where the monkey was.
      vineSwing.set(e.backId, { a: e.backTheta, w: 0 });
      const v = e.speed || 1;
      const n = Math.round(clamp(e.speed, 4, 14));
      for (let i = 0; i < n; i++) {
        const back = 1 + Math.random() * 0.35 * e.speed;
        parts.push({
          x: e.x, y: e.y, vx: (-e.vx / v) * back + (Math.random() - 0.5) * 3, vy: (-e.vy / v) * back + (Math.random() - 0.5) * 3,
          t: 0, life: 0.3 + Math.random() * 0.25, color: i % 3 ? '#f4fff2' : i % 2 ? COL.hand : COL.foot, kind: 'puff', rot: 0, spin: 0,
        });
      }
      rings.push({ x: e.x, y: e.y, t: 0, life: 0.35, color: '#f4fff2' });
    } else if (e.type === 'taut') {
      // A held catapult or springy vine reaches the top of its draw: a bright ring where the monkey holds it says now.
      rings.push({ x: e.x + 0.3, y: e.y + 0.4, t: 0, life: 0.45, color: e.sling ? VINE.sling.core : VINE.bungee.core });
    } else if (e.type === 'fire') {
      // A catapult goes off: its thread snaps. A springy vine lets fly more gently.
      const c = e.sling ? VINE.sling.core : VINE.bungee.core;
      shake = Math.max(shake, e.sling ? 0.14 : 0.05);
      burst(e.x + 0.3, e.y + 0.4, 8, ['#eef7cf', '#ffffff', c], 4.5, 'dot');
      labels.push({ x: e.x, y: e.y - 0.9, text: e.sling ? 'CATAPULT!' : 'boing!', color: c, t: 0, life: 0.9, size: e.sling ? 0.5 : 0.42 });
    } else if (e.type === 'slip') {
      labels.push({ x: e.x, y: e.y - 0.6, text: 'slipped!', color: COL.toe, t: 0, life: 0.9, size: 0.5 });
    } else if (e.type === 'mission') {
      toast = { text: e.text, reward: e.reward, t: 0 };
    } else if (e.type === 'fly') {
      const color = e.gold ? COL.gold : COL.fly;
      burst(e.x, e.y, e.gold ? 12 : 6, [color, '#ffffff'], e.gold ? 4.5 : 3, 'dot');
      rings.push({ x: e.x, y: e.y, t: 0, life: e.gold ? 0.45 : 0.3, color });
      if (e.gold) labels.push({ x: e.x, y: e.y - 0.4, text: `+${e.points}`, color, t: 0, life: 0.7, size: 0.4 });
    } else if (e.type === 'snap') {
      const x = e.x + e.len * 0.4 * Math.sin(e.theta);
      const y = e.y + e.len * 0.4 * Math.cos(e.theta);
      burst(x, y, 12, ['#b08a52', '#6b5230', '#d9c08a'], 4, 'leaf');
      labels.push({ x, y: y - 0.5, text: 'SNAP!', color: COL.toe, t: 0, life: 0.9, size: 0.6 });
      shake = 0.18;
    } else if (e.type === 'skip') {
      burst(e.x, e.y, 12, ['#d9fbff', '#7fd8e6', '#ffffff'], 5, 'drop');
      rings.push({ x: e.x, y: e.y, t: 0, life: 0.5, color: '#d9fbff', flat: true });
      labels.push({ x: e.x, y: e.y - 0.9, text: 'skip!', color: '#d9fbff', t: 0, life: 0.7, size: 0.5 });
      shake = Math.max(shake, 0.1);
    } else if (e.type === 'drag') {
      // Spray thrown back from the dragging feet.
      for (let i = 0; i < 2; i++) {
        parts.push({ x: e.x, y: e.y, vx: -e.dir * (1 + Math.random() * 2.5), vy: -(2 + Math.random() * 3), t: 0, life: 0.35 + Math.random() * 0.2, color: '#d9fbff', kind: 'drop', rot: 0, spin: 0 });
      }
    } else if (e.type === 'splash') {
      if (e.cause === 'swept') labels.push({ x: e.x, y: e.y - 1, text: 'swept away!', color: '#d9fbff', t: 0, life: 1.1, size: 0.55 });
      burst(e.x, e.y, 26, ['#d9fbff', '#7fd8e6', '#ffffff'], 7, 'drop');
      rings.push({ x: e.x, y: e.y, t: 0, life: 0.8, color: '#d9fbff', flat: true });
      shake = 0.25;
    }
  }

  function burst(x, y, n, colors, speed, kind) {
    for (let i = 0; i < n; i++) {
      const a = kind === 'drop' ? -Math.PI * (0.15 + 0.7 * Math.random()) : Math.random() * Math.PI * 2;
      const v = speed * (0.4 + 0.6 * Math.random());
      parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'leaf' ? 1.5 : 0),
        t: 0, life: 0.5 + Math.random() * 0.5, color: colors[i % colors.length], kind, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 12,
      });
    }
  }

  /** The pose the rules give right now: body centre, body angle (feet to head), head turn, four limb points. */
  function targetPose(s) {
    if (s.mode === 'vine') {
      // Held by a hand the monkey hangs head up; by a foot, head down. Either way it works the swing with its body.
      return { key: `v${s.cur.id}:${s.catchT}`, ...hangPose(gripPos(s), s.theta, s.omega, s.R, s.limb, HANG) };
    }
    if (s.mode === 'stretch') {
      // Spread between two vines: the hands on the one ahead, the feet on the one behind, the body slung between them.
      const [front, back] = s.pair;
      const gf = stretchGrip(s, front);
      const gb = stretchGrip(s, back);
      const limbs = [];
      limbs[0] = gf;
      limbs[1] = { x: gf.x, y: gf.y + 0.34 };
      limbs[3] = gb;
      limbs[2] = { x: gb.x, y: gb.y + 0.34 };
      return {
        key: `s${front.vine.id}:${s.catchT}`,
        c: { x: s.pos.x, y: s.pos.y + 0.25 },
        ang: Math.atan2(gf.y - gb.y, gf.x - gb.x),
        head: s.facing * 0.4,
        limbs,
        bend: -0.08,
        lift: 0,
      };
    }
    const tilt = flightTilt(s);
    return {
      key: 'f',
      c: { x: s.pos.x, y: s.pos.y },
      ang: Math.atan2(Math.sin(tilt), s.facing * Math.cos(tilt)),
      head: s.facing * (0.35 + tilt * 0.6),
      limbs: flightLimbs(s),
      bend: 0.05,
      lift: FLIGHT_LIFT,
    };
  }

  function updateVis(s, dt) {
    const tp = targetPose(s);
    if (tp.key !== vis.key) {
      vis.off = vis.key === '' || s.t < 0.05
        ? null
        : {
            c: { x: vis.c.x - tp.c.x, y: vis.c.y - tp.c.y },
            ang: wrapAngle(vis.ang - tp.ang),
            head: wrapAngle(vis.head - tp.head),
            bend: vis.bend - tp.bend,
            lift: vis.lift - tp.lift,
            limbs: vis.limbs.map((l, i) => ({ x: l.x - tp.limbs[i].x, y: l.y - tp.limbs[i].y })),
          };
      vis.key = tp.key;
    }
    const o = vis.off;
    const k = o ? Math.exp(-dt * (s.mode === 'flight' ? 22 : 13)) : 0;
    if (o) {
      o.c.x *= k; o.c.y *= k; o.ang *= k; o.head *= k; o.bend *= k; o.lift *= k;
      for (const l of o.limbs) { l.x *= k; l.y *= k; }
    }
    vis.c = { x: tp.c.x + (o ? o.c.x : 0), y: tp.c.y + (o ? o.c.y : 0) };
    vis.ang = tp.ang + (o ? o.ang : 0);
    vis.head = tp.head + (o ? o.head : 0);
    vis.bend = tp.bend + (o ? o.bend : 0);
    vis.lift = tp.lift + (o ? o.lift : 0);
    vis.limbs = tp.limbs.map((l, i) => ({ x: l.x + (o ? o.limbs[i].x : 0), y: l.y + (o ? o.limbs[i].y : 0) }));
    if (flip > 0 && s.mode === 'flight') {
      // One full turn about the middle of the body, eased in and out. Drawn only: the rules never see it.
      flip = Math.max(0, flip - dt);
      const k = 1 - flip / FLIP_TIME;
      const a = flipDir * 2 * Math.PI * (k * k * (3 - 2 * k));
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      vis.limbs = vis.limbs.map((l) => ({ x: vis.c.x + (l.x - vis.c.x) * ca - (l.y - vis.c.y) * sa, y: vis.c.y + (l.x - vis.c.x) * sa + (l.y - vis.c.y) * ca }));
      vis.ang += a;
      vis.head += a;
    } else flip = 0;
  }

  /** Tiles an image sideways for ever, every other tile mirrored so the joins never show. `mirror` false: a picture made to repeat, laid side by side. */
  function tile(img, shift, w, y, h, sy0 = 0, sh = img.height, mirror = true) {
    const first = Math.floor(shift / w);
    for (let i = first; i * w - shift < W; i++) {
      const x = Math.round(i * w - shift);
      if (!mirror || i % 2 === 0) ctx.drawImage(img, 0, sy0, img.width, sh, x, y, w + 1, h);
      else {
        ctx.save();
        ctx.translate(x + w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, sy0, img.width, sh, 0, y, w + 1, h);
        ctx.restore();
      }
    }
  }

  function drawBackdrop() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b2b2e');
    g.addColorStop(0.45, '#1c6a5c');
    g.addColorStop(1, '#082023');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const img = assets.bg;
    if (img) {
      // One tall picture, from the undergrowth up through the trunks and the leaves to the sky. The first storey
      // shows its trunks; as the camera rises the picture slides down, slower than the vines do, until its top is in view.
      const h = Math.ceil(H * BG_TALL);
      const rise = clamp(-camY / CAM_TOP, 0, 1);
      tile(img, camX * S * BG_SIDE, Math.ceil((h * img.width) / img.height), Math.round((H - h * BG_HOME) * (1 - rise)), h);
    }
  }

  /** A row of tree trunks that slides by slower than the vines: the nearer the row, the faster. As the camera rises, a row drops away at its own pace too. */
  function drawTrunks(depth, spacing, width, color) {
    const shift = camX * S * depth;
    const step = spacing * S;
    const foot = H + sunk(depth); // where the row stands: the bottom edge of the screen, in the first storey
    ctx.fillStyle = color;
    for (let i = Math.floor(shift / step) - 1; i * step - shift < W + step; i++) {
      const r = hash(i * 7 + depth * 100);
      const x = i * step - shift + r * step * 0.6;
      const w = width * S * (0.7 + 0.6 * hash(i * 13 + 1));
      const lean = (hash(i * 3 + 2) - 0.5) * w * 1.2;
      // The lowest screen-height of the trunk flares to its foot; above that it runs straight up out of sight.
      const neck = foot - H;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5 + lean, Math.min(0, neck));
      ctx.lineTo(x + w * 0.5 + lean, Math.min(0, neck));
      ctx.lineTo(x + w * 0.5 + lean, neck);
      ctx.quadraticCurveTo(x + w * 0.4, neck + H * 0.5, x + w * 0.75, foot);
      ctx.lineTo(x - w * 0.75, foot);
      ctx.quadraticCurveTo(x - w * 0.4, neck + H * 0.5, x - w * 0.5 + lean, neck);
      ctx.fill();
      // A clump of undergrowth at its foot.
      const by = foot - 0.6 * S;
      if (by - 3 * w > H) continue;
      for (let j = 0; j < 3; j++) {
        ctx.beginPath();
        ctx.arc(x + (j - 1) * w * 1.1, by + hash(i + j * 5) * 0.4 * S, w * (0.9 + hash(i * 5 + j) * 0.6), 0, 7);
        ctx.fill();
      }
    }
  }

  /** Shafts of light slanting down through the leaves, far behind the vines. They drift by slowly and breathe a little. */
  function drawLight() {
    const depth = 0.3;
    const step = 6.5 * S;
    const shift = camX * S * depth;
    const reach = H * 0.86;
    const slant = 2.6 * S;
    for (let i = Math.floor(shift / step) - 1; i * step - shift < W + step; i++) {
      const x = i * step - shift + hash(i * 19 + 4) * step * 0.6;
      const w = (0.7 + hash(i * 23 + 2) * 1.1) * S;
      const a = 0.1 + 0.07 * hash(i * 29 + 6) + 0.035 * Math.sin(time * 0.5 + i * 2.4);
      const g = ctx.createLinearGradient(0, 0, 0, reach);
      g.addColorStop(0, `rgba(214, 255, 196, ${a})`);
      g.addColorStop(0.55, `rgba(190, 255, 214, ${a * 0.55})`);
      g.addColorStop(1, 'rgba(190, 255, 214, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w, 0);
      ctx.lineTo(x + w * 1.7 + slant, reach);
      ctx.lineTo(x + slant - w * 0.2, reach);
      ctx.fill();
    }
  }

  /** Big dark leaves along the bottom edge, nearer than the monkey: they rush past and sell the speed. */
  function drawForeground() {
    const depth = 1.6;
    const shift = camX * S * depth;
    const step = 7.5 * S;
    const base = H + sunk(depth); // nearer than anything else, they drop out of sight first as the camera rises
    if (base - 2 * S > H) return;
    ctx.fillStyle = 'rgba(2, 16, 18, 0.92)';
    for (let i = Math.floor(shift / step) - 1; i * step - shift < W + step; i++) {
      const x = i * step - shift + hash(i * 11) * step * 0.5;
      const h = (0.9 + hash(i * 17 + 3) * 0.7) * S;
      for (let j = -2; j <= 2; j++) {
        const a = j * 0.42 + (hash(i + j * 9) - 0.5) * 0.2;
        ctx.save();
        ctx.translate(x, base + 0.15 * S);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(0.28 * S, -h * 0.55, 0, -h);
        ctx.quadraticCurveTo(-0.28 * S, -h * 0.55, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  /** The leaf layers: the canopy at y = 0 and one a storey above another. Each is a band of leaves the monkey can fly through. */
  function drawLeafLayers() {
    const img = assets.leaves;
    const h = LEAF_H * S;
    const w = img ? Math.ceil((h * img.width) / img.height) : 1;
    for (let i = 0; i < LEAF_LAYERS; i++) {
      const top = sy(-i * STOREY - LEAF_UP);
      if (top > H || top + h < 0) continue;
      if (img) tile(img, camX * S + i * 0.37 * w, w, Math.round(top), h, 0, img.height, false);
      else {
        ctx.fillStyle = '#062a22';
        ctx.fillRect(0, top + 0.15 * h, W, 0.65 * h);
      }
    }
  }

  /**
   * `hold`: null for a free vine, or { grip, slack, lean, ext } for one the monkey has hold of: where the limb is,
   * the angle the loose end hangs at, the vine's lean for its leaves, and how far it is stretched (BL).
   */
  function drawVine(vine, ang, hold, s) {
    const c = VINE[vine.kind] || VINE.plain;
    const held = !!hold;
    // A snapped vine keeps only a frayed stump.
    const len = vine.broken ? vine.len * 0.38 : vine.len;
    // A free vine hangs straight. A held one runs taut to the gripping limb, and the rest hangs slack below it.
    let knee = null;
    let tip;
    if (held) {
      const g = hold.grip;
      // A stretched vine is longer than it was: the part above the grip takes the stretch.
      const r = Math.min(len + hold.ext, Math.hypot(g.x - vine.x, g.y - vine.y));
      const rest = Math.max(0, len - (r - hold.ext));
      knee = { x: g.x, y: g.y, r, rest };
      tip = { x: g.x + rest * Math.sin(hold.slack), y: g.y + rest * Math.cos(hold.slack) };
    } else tip = { x: vine.x + len * Math.sin(ang), y: vine.y + len * Math.cos(ang) };
    // Leaves and marks are laid along the vine as it is now, stretch and all.
    const run = knee ? knee.r + knee.rest : len;
    // A vine hangs from the leaf layer above it, or from a bough drooping out of that layer.
    const droop = vine.y - Math.floor(vine.y / STOREY + 1e-9) * STOREY;
    /** A screen point `d` along the vine from its anchor, `off` to one side. */
    const at = (d, off = 0) => {
      const below = knee && d > knee.r;
      const a = below ? knee : { x: vine.x, y: vine.y };
      const b = below || !knee ? tip : knee;
      const span = below ? knee.rest : knee ? knee.r : len;
      const t = (below ? d - knee.r : d) / Math.max(1e-6, span);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const L = Math.hypot(dx, dy) || 1;
      return { x: sx(a.x + dx * t + (dy / L) * off), y: sy(a.y + dy * t - (dx / L) * off) };
    };
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(sx(vine.x), sy(vine.y) - (droop > 0.01 ? 0.08 : 0.6) * S);
      if (knee) ctx.lineTo(sx(knee.x), sy(knee.y));
      ctx.lineTo(sx(tip.x), sy(tip.y));
      ctx.stroke();
    };
    // A held rotten vine warns before it goes: it flashes once the one swing back is spent.
    const failing = held && vine.kind === 'rotten' && s.tops >= 1 && s.omega >= 0 && Math.sin(time * 26) > 0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = c.edge;
    ctx.lineWidth = 0.17 * S;
    trace();
    // How hard a stretched vine is pulling shows in its colour: from the green of a held vine through yellow to hot orange.
    const pull = held ? clamp(hold.ext / 0.7, 0, 1) : 0;
    ctx.strokeStyle = failing ? COL.toe : pull > 0.02 ? `hsl(${75 - 58 * pull}, 100%, ${70 - 8 * pull}%)` : held && vine.kind === 'plain' ? '#d6ff6e' : c.core;
    ctx.lineWidth = (0.09 - 0.025 * pull) * S;
    if (vine.kind === 'rotten') ctx.setLineDash([0.32 * S, 0.2 * S]);
    if (vine.kind === 'bungee' && !vine.broken) {
      // A springy vine is a coil: its bright line winds from side to side, tighter where it is stretched.
      ctx.beginPath();
      for (let d = 0; d <= run + 1e-6; d += 0.06) {
        const q = at(d, 0.075 * Math.sin((d / run) * len * 13));
        if (d === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
    } else trace();
    ctx.setLineDash([]);
    // Leaves, so a vine never reads as a bare line. A rotten vine has only a few, drooping.
    const marks = Math.max(2, Math.round(len / 0.72));
    const n = vine.kind === 'rotten' ? Math.ceil(marks / 2) : marks;
    const lean = held ? hold.lean : ang;
    // Each leaf grows out of the vine and points down it; the ones on a held vine shiver with the swing.
    const spread = vine.kind === 'rotten' ? 0.35 : 0.9;
    for (let i = 1; i <= n; i++) {
      const f = i / (n + 0.6) + (vine.id % 3) * 0.02;
      const sd = (i + vine.id) % 2 ? 1 : -1;
      const big = 0.85 + 0.4 * hash(vine.id * 7 + i);
      const p = at(f * run, sd * 0.15 * big);
      ctx.fillStyle = i % 3 ? c.leaf : c.leafLit;
      leaf(p.x, p.y, 0.3 * big * S, 0.085 * big * S, Math.PI / 2 - lean - sd * spread);
    }
    const x1 = sx(tip.x);
    const y1 = sy(tip.y);
    // A vine that is tied back is held by a thin thread from its end up into the leaves; a grab snaps it.
    // A catapult's two vines are stretched down to one knot, which a thread holds to a root in the river.
    const tied = !held && Math.abs(vine.lean || 0) > 0.05 && !vineSwing.has(vine.id);
    if (tied) {
      ctx.strokeStyle = TIE;
      ctx.lineWidth = 0.035 * S;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      if (vine.kind === 'sling') ctx.lineTo(x1 - 0.15 * S, sy(riverLevel(s)));
      else {
        const top = Math.floor(tip.y / STOREY - 1e-9) * STOREY - 0.2;
        ctx.quadraticCurveTo(x1 - Math.sign(vine.lean) * 0.1 * S, (y1 + sy(top)) / 2, x1 - Math.sign(vine.lean) * 0.28 * (tip.y - top) * S, sy(top));
      }
      ctx.stroke();
      if (vine.kind === 'sling') {
        // The knot, quivering with the pull on it.
        const q = 0.02 * Math.sin(time * 40 + vine.id) * S;
        ctx.fillStyle = c.edge;
        ctx.beginPath(); ctx.arc(x1 + q, y1, 0.2 * S, 0, 7); ctx.fill();
        ctx.fillStyle = c.core;
        ctx.beginPath(); ctx.arc(x1 + q, y1, 0.12 * S, 0, 7); ctx.fill();
        return;
      }
    }
    if (vine.broken) {
      ctx.strokeStyle = c.core;
      ctx.lineWidth = 0.04 * S;
      for (const k of [-0.5, 0, 0.5]) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + k * 0.3 * S, y1 + 0.22 * S); ctx.stroke();
      }
      return;
    }
    // The tip ends in a pair of leaves.
    const hang = held ? hold.slack : ang;
    for (const sd of [-1, 1]) {
      ctx.fillStyle = sd < 0 ? c.leaf : c.leafLit;
      const a = Math.PI / 2 - hang + sd * 0.5;
      leaf(x1 + Math.cos(a) * 0.13 * S, y1 + Math.sin(a) * 0.13 * S, 0.3 * S, 0.09 * S, a);
    }
    ctx.fillStyle = c.edge;
    ctx.beginPath(); ctx.arc(x1, y1, 0.07 * S, 0, Math.PI * 2); ctx.fill();
  }

  /** A bough drooping out of a leaf layer, for a vine that hangs from lower down than the layer itself. `layer`: that layer's y. */
  function drawBough(vine, layer) {
    const half = (1.3 + (vine.y - layer) * 0.55) * S;
    const x = sx(vine.x);
    const top = sy(layer - 0.5);
    const low = sy(vine.y);
    const lean = (hash(vine.id * 3 + 1) - 0.5) * 0.6 * S;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(x - half + lean, top);
      // The curve is pulled below the anchor so that its lowest point sits on it.
      ctx.quadraticCurveTo(x, low * 2 - top, x + half + lean, top);
      ctx.stroke();
    };
    ctx.lineCap = 'round';
    ctx.strokeStyle = COL.bough;
    ctx.lineWidth = 0.34 * S;
    trace();
    ctx.strokeStyle = COL.boughLit;
    ctx.lineWidth = 0.14 * S;
    trace();
    // Leaves along it.
    for (let i = 0; i < 6; i++) {
      const t = 0.12 + 0.76 * (i / 5);
      const bx = (1 - t) * (1 - t) * (x - half + lean) + 2 * t * (1 - t) * x + t * t * (x + half + lean);
      const by = (1 - t) * (1 - t) * top + 2 * t * (1 - t) * (low * 2 - top) + t * t * top;
      const up = i % 2 ? -1 : 1;
      ctx.fillStyle = i % 3 ? '#1f6a44' : '#2c8a4e';
      leaf(bx, by - up * 0.18 * S, 0.7 * S, 0.2 * S, up * 0.5 + (t - 0.5));
    }
  }

  function drawFlies(s) {
    for (const f of s.flies) {
      if (f.got || f.x - camX < -1 || f.x - camX > W / S + 1) continue;
      const x = sx(f.x + Math.sin(time * 2.1 + f.x * 3) * 0.05);
      const y = sy(f.y + Math.sin(time * 3.3 + f.x * 5) * 0.07);
      const pulse = 0.5 + 0.5 * Math.sin(time * 5 + f.x * 2);
      // A soft light that breathes, with a bright spark at its heart. A gold one is bigger and warmer, and twinkles.
      const big = f.gold ? 1.45 : 1;
      const r = (0.42 + 0.1 * pulse) * big * S;
      ctx.globalAlpha = 0.5 + 0.3 * pulse;
      ctx.drawImage(glow(f.gold ? '#ffb21c' : '#fff7a8'), x - r, y - r, 2 * r, 2 * r);
      ctx.globalAlpha = 1;
      ctx.fillStyle = f.gold ? COL.gold : COL.fly;
      ctx.beginPath(); ctx.arc(x, y, 0.1 * big * S, 0, 7); ctx.fill();
      ctx.fillStyle = f.gold ? '#fff3c4' : '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 0.05 * big * S, 0, 7); ctx.fill();
      if (f.gold) {
        const k = (0.2 + 0.1 * pulse) * S;
        ctx.strokeStyle = 'rgba(255, 243, 196, 0.85)';
        ctx.lineWidth = 0.03 * S;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - k, y); ctx.lineTo(x + k, y); ctx.moveTo(x, y - k); ctx.lineTo(x, y + k); ctx.stroke();
      }
    }
  }

  /** A ribbon behind the monkey that grows with its speed and warms with flow. */
  function drawTrail(s, dt) {
    const speed = s.mode === 'vine' ? Math.abs(s.R * s.omega) : Math.hypot(s.vel.x, s.vel.y);
    const f = flow(s);
    const strength = clamp(f * 0.5 + (speed - 6) / 9, 0, 1);
    trail.push({ x: vis.c.x, y: vis.c.y, t: 0 });
    trail = trail.filter((p) => (p.t += dt) < 0.28);
    if (strength <= 0.02 || trail.length < 3) return;
    ctx.strokeStyle = flowColor(f);
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const k = 1 - trail[i].t / 0.28;
      ctx.globalAlpha = k * k * 0.45 * strength;
      ctx.lineWidth = (0.08 + 0.3 * k) * S;
      ctx.beginPath();
      ctx.moveTo(sx(trail[i - 1].x), sy(trail[i - 1].y));
      ctx.lineTo(sx(trail[i].x), sy(trail[i].y));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawMonkey(s) {
    // With the thumb up, show what would grab if it came down now: both ends of a stretch, if one is on offer, or else one limb.
    const two = s.mode === 'flight' && !s.held && !s.safe ? pairCandidate(s) : null;
    const cand = !two && s.mode === 'flight' && !s.held ? candidate(s) : null;
    const hold = s.mode === 'vine' ? s.limb : -1;
    const spread = s.mode === 'stretch' || !!two;
    const scared = s.mode === 'flight' && s.vel.y > 9; // falling fast
    ctx.save();
    ctx.translate(sx(0), sy(0));
    ctx.scale(S, S);
    paintMonkey(ctx, {
      pose: vis,
      face: s.mode === 'vine' ? 1 : s.facing,
      col: COL,
      hot: [0, 1, 2, 3].map((i) => (cand && cand.limb === i) || hold === i || (spread && (i === 0 || i === 3))),
      grip: [0, 1, 2, 3].map((i) => hold === i || s.mode === 'stretch'),
      mood: scared ? 'scared' : s.mode === 'flight' || s.mode === 'stretch' ? 'glad' : 'calm',
      blink: (time + 0.7) % 3.1 < 0.11,
      wag: Math.sin(time * 6) * 0.3,
    });
    ctx.restore();
    const ring = (l, i) => {
      ctx.strokeStyle = limbColor(i);
      ctx.lineWidth = 0.05 * S;
      ctx.beginPath(); ctx.arc(sx(l.x), sy(l.y), (0.36 + Math.sin(time * 30) * 0.03) * S, 0, 7); ctx.stroke();
    };
    if (cand) ring(vis.limbs[cand.limb], cand.limb);
    if (two) {
      // A stretch is on offer: the lead hand and the last foot are ringed, and each reaches for its vine.
      for (const end of [two.front, two.back]) {
        const l = vis.limbs[end.limb];
        ring(l, end.limb);
        ctx.setLineDash([0.1 * S, 0.12 * S]);
        ctx.beginPath(); ctx.moveTo(sx(l.x), sy(l.y)); ctx.lineTo(sx(end.at.x), sy(end.at.y)); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(sx(end.at.x), sy(end.at.y), 0.16 * S, 0, 7); ctx.stroke();
      }
    }
  }

  /**
   * How hard a stretch will throw, shown as the flight the monkey would take if it let go now: that flight keeps
   * the velocity it has at this moment. Dim while the vines are still taking its speed up, bright once they throw it back.
   */
  function drawThrow(s) {
    // A held catapult or springy vine shows the throw it would give now: bright at the top of its draw.
    const pts = previewRelease(s, 1 / 30, s.cocked ? 1.5 : 1.1);
    const up = s.cocked ? drawReady(s) : s.vel.y < 0;
    const speed = Math.hypot(s.vel.x, s.vel.y);
    const a = s.cocked ? (up ? 0.95 : 0.4) : up ? clamp(speed / 8, 0.35, 0.95) : 0.22;
    ctx.fillStyle = up ? COL.hand : '#ffffff';
    for (let i = 2; i < pts.length; i += 2) {
      ctx.globalAlpha = a * (1 - i / pts.length);
      ctx.beginPath(); ctx.arc(sx(pts[i].x), sy(pts[i].y), (up ? 0.085 : 0.05) * S, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRiver(s) {
    // The surface is wherever the rules say it is: it rises under a monkey that dawdles.
    // Rising water is rougher and its edge is white, so the player sees it coming before it arrives.
    const top = sy(riverLevel(s));
    if (top - 0.5 * S > H) return; // the camera is up, and the river is out of sight below
    const rough = 1 + 2.2 * surge;
    const quick = 1 + 1.5 * surge;
    const edge = (x) => top + (Math.sin((x + camX * S) / (0.9 * S) + time * 1.6 * quick) * 0.07 + Math.sin((x + camX * S) / (0.37 * S) - time * 2.3 * quick) * 0.03) * rough * S;
    const g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, surge > 0.02 ? `hsl(186, 62%, ${44 + 16 * surge}%)` : '#2aa7b5');
    g.addColorStop(0.4, '#136c80');
    g.addColorStop(1, '#062a3a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, edge(x));
    ctx.lineTo(W, H);
    ctx.fill();
    // The monkey's shadow on the water: darker and tighter the nearer it is, so its height can be read at a glance.
    if (s.mode === 'vine' || s.mode === 'flight' || s.mode === 'stretch') {
      const high = riverLevel(s) - vis.c.y;
      const near = clamp(1 - high / 5.5, 0, 1);
      if (near > 0.02) {
        const x = sx(vis.c.x);
        ctx.fillStyle = `rgba(3, 30, 44, ${0.34 * near})`;
        ctx.beginPath();
        ctx.ellipse(x, edge(x) + 0.16 * S, (1.05 - 0.45 * near) * S, (0.13 - 0.03 * near) * S, 0, 0, 7);
        ctx.fill();
      }
    }
    // A line of light along the water's edge: thin while the river rests, thick and white while it rises.
    ctx.strokeStyle = `rgba(226, 255, 255, ${0.3 + 0.6 * surge})`;
    ctx.lineWidth = (0.03 + 0.1 * surge) * S;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, edge(x));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(217,251,255,0.35)';
    ctx.lineWidth = 0.04 * S;
    for (let row = 1; row <= 3; row++) {
      const y = top + row * row * 0.14 * S + 0.1 * S;
      const off = ((camX * S * (1 + row * 0.15) + time * 14 * row) % (3 * S) + 3 * S) % (3 * S);
      for (let x = -off; x < W; x += 3 * S) {
        ctx.beginPath(); ctx.moveTo(x + row * 0.4 * S, y); ctx.lineTo(x + (row * 0.4 + 0.7) * S, y); ctx.stroke();
      }
    }
  }

  /** Streaks of air across the screen once the jungle is going by fast. */
  function drawSpeedLines() {
    const a = clamp((Math.abs(camV) - 7) / 9, 0, 1);
    if (a <= 0.01) return;
    const len = clamp(Math.abs(camV) * 0.09, 0.6, 2.4) * S;
    const span = W + len;
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const y = anchorPx + (0.4 + hash(i * 5 + 1) * 7.2) * S;
      const x = W - ((((camX * S * (1.8 + hash(i) * 1.2) + hash(i * 9) * span) % span) + span) % span);
      ctx.globalAlpha = a * (0.1 + 0.16 * hash(i * 3));
      ctx.lineWidth = (0.025 + 0.03 * hash(i * 7)) * S;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function text(str, x, y, px, color, align = 'center', weight = 800) {
    ctx.font = `${weight} ${px}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(4,20,22,0.85)';
    ctx.lineWidth = Math.max(3, px * 0.16);
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function drawTitle(ui) {
    ctx.fillStyle = 'rgba(4,22,24,0.78)';
    ctx.fillRect(0, 0, W, H);
    const left = safe.l;
    const wide = W - safe.l - safe.r;
    const u = Math.min(H, wide * 0.6); // the unit every size on this screen hangs from
    const k = u * 0.46;
    const ix = left + wide * 0.22;
    const iy = H * 0.45;
    if (assets.icon) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(ix - k / 2, iy - k / 2, k, k, k * 0.22);
      ctx.clip();
      ctx.drawImage(assets.icon, ix - k / 2, iy - k / 2, k, k);
      ctx.restore();
    }
    const tx = left + wide * 0.42;
    text('FUNKY MONKEY', tx, H * 0.2, u * 0.125, COL.text, 'left');
    const rows = [
      ['HOLD', 'to grab a vine and swing', COL.vine],
      ['LET GO', 'on the way up, to fly', COL.text],
      ['grab early', 'for a long swing that builds speed', COL.hand],
      ['grab late', 'for a quick flick and a kick of speed', COL.foot],
      ['a golden pair or a pale coil', 'holds you: let go when it rings', VINE.sling.core],
      ['fast and flat', 'skips off the river', '#d9fbff'],
    ];
    const gapY = u * 0.08;
    rows.forEach((r, i) => {
      const y = H * 0.34 + i * gapY + (i >= 2 ? gapY * 0.35 : 0);
      const px = u * (i >= 2 ? 0.046 : 0.056);
      text(r[0], tx, y, px, r[2], 'left');
      ctx.font = `800 ${px}px ${FONT}`;
      text(r[1], tx + ctx.measureText(r[0]).width + px * 0.45, y, u * 0.044, COL.text, 'left', 600);
    });
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 4);
    text('touch to start', tx, H * 0.88, u * 0.07, COL.text, 'left');
    ctx.globalAlpha = 1;
    if (ui.mission) {
      text('next mission', ix, iy + k / 2 + u * 0.075, u * 0.036, 'rgba(244,255,242,0.6)', 'center', 600);
      text(ui.mission.text, ix, iy + k / 2 + u * 0.13, u * 0.042, COL.fly, 'center', 700);
    }
  }

  /** The mission in hand, with how far this run has got: "Grab 5 vines in one run  3/5". */
  function missionLine(m, x, y, px, align) {
    text(`${m.text}   ${m.have}/${m.target}   ✦${m.reward}`, x, y, px, 'rgba(244,255,242,0.78)', align, 600);
  }

  function drawToast(u, y) {
    if (!toast) return;
    const k = toast.t / 2.6;
    ctx.globalAlpha = k < 0.8 ? 1 : (1 - k) / 0.2;
    const pop = 1 + Math.max(0, 0.15 - toast.t) * 2.5;
    text(`✓ ${toast.text}   +${toast.reward} ✦`, W / 2, y, u * 0.38 * pop, COL.fly);
    ctx.globalAlpha = 1;
  }

  function drawHud(s, ui, dt) {
    if (s.mode === 'title') {
      drawTitle(ui);
      return;
    }
    const u = clamp(H * 0.11, 30, 68);
    const top = safe.t + u * 0.62;
    if (s.score !== shownScore) {
      scorePop = s.score > shownScore ? 1 : 0;
      shownScore = s.score;
    }
    scorePop = Math.max(0, scorePop - dt * 5);
    const f = flow(s);
    const m = multiplier(s);
    if (s.mode === 'dead') {
      const cy = H * 0.4;
      text(`${s.score}`, W / 2, cy - u * 0.95, u * 1.25, COL.text);
      if (s.score > 0 && s.score >= s.best) text('new best!', W / 2, cy, u * 0.5, COL.hand);
      else text(`best ${s.best}`, W / 2, cy, u * 0.42, COL.text, 'center', 600);
      ctx.globalAlpha = s.deadT > 0.25 ? 0.6 + 0.4 * Math.sin(time * 5) : 0.3;
      text('touch to go again', W / 2, cy + u * 0.85, u * 0.55, COL.text);
      ctx.globalAlpha = 1;
      if (ui.mission) missionLine(ui.mission, W / 2, cy + u * 1.7, u * 0.34, 'center');
      drawToast(u, cy + u * 2.3);
      return;
    }
    text(`${s.score}`, W / 2, top, u * (1 + scorePop * 0.22), COL.text);
    // Flow: the bar fills with each catch in a row, and the multiplier climbs with it.
    const bw = u * 2.3;
    const bh = Math.max(5, u * 0.13);
    const bx = W / 2 - bw / 2;
    const by = top + u * 0.62;
    ctx.fillStyle = 'rgba(4,20,22,0.6)';
    ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, bw + 4, bh + 4, bh); ctx.fill();
    if (f > 0) {
      ctx.fillStyle = flowColor(f);
      ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bh, bw * f), bh, bh / 2); ctx.fill();
    }
    if (m > 1) text(`×${m}`, bx + bw + u * 0.2, by + bh / 2, u * 0.44, flowColor(f), 'left');
    // Top left: the jar and the best score, then the mission in hand.
    const lx = safe.l + u * 0.3;
    text(`✦ ${ui.jar || 0}${s.best > 0 ? `   best ${s.best}` : ''}`, lx, top - u * 0.22, u * 0.3, 'rgba(244,255,242,0.8)', 'left', 600);
    if (ui.mission) missionLine(ui.mission, lx, top + u * 0.2, u * 0.26, 'left');
    drawToast(u, by + bh + u * 0.55);
    if (ui.hint && (s.mode === 'vine' || s.mode === 'flight' || s.mode === 'stretch')) {
      // Prompts ride above the monkey, where the player is already looking;
      // a prompt about a vine hangs under that vine instead.
      const px = u * (ui.hintAt ? 0.4 : 0.5);
      const at = ui.hintAt || { x: vis.c.x, y: vis.c.y - 1.9 };
      // Kept whole on the screen, however long the words are.
      ctx.font = `800 ${px}px ${FONT}`;
      const half = ctx.measureText(ui.hint).width / 2 + px * 0.4;
      const x = clamp(sx(at.x), Math.min(half, W / 2), Math.max(W - half, W / 2));
      const y = Math.max(by + bh + px, sy(at.y));
      text(ui.hint, x, y, px, ui.hintColor || COL.text);
    }
  }

  /**
   * The camera's rise. In the first storey it stays where it always was. Once the monkey is above the canopy line
   * the camera follows it up, looking a little ahead of its vertical speed, and comes back down with it. High up,
   * a small movement (a swing on a short grip) leaves the camera still. The monkey is never let off the screen.
   */
  function followUp(s, dt) {
    if (s.mode === 'title') {
      camY = 0;
      return;
    }
    const b = s.mode === 'vine' ? bodyPos(s) : s.pos;
    const vy = s.mode === 'vine' ? -s.R * Math.sin(s.theta) * s.omega : s.mode === 'dead' ? 0 : s.vel.y;
    camVy += (vy - camVy) * (1 - Math.exp(-dt * CAM_SPEED_RATE));
    const tall = H / S; // the screen's height in BL
    const above = anchorPx / S; // how far the top of the screen is above the camera's own line
    // A falling monkey is treated as already where it will be in a moment, so the camera starts for home early.
    const w = clamp(-(b.y + Math.max(0, camVy) * CAM_FALL_AHEAD) / CAM_RAMP, 0, 1);
    const look = clamp(camVy * CAM_LOOK, -CAM_LOOK_UP, CAM_LOOK_DOWN);
    // Held in a catapult, the camera looks up through the canopy, to where the throw will go.
    const aim = s.mode === 'stretch' && s.cocked && s.sling ? -CAM_AIM : 0;
    const want = Math.min(aim, w * Math.min(0, b.y - (CAM_RIDE * tall - above) + look));
    const off = want - camY;
    const band = aim ? 0 : CAM_BAND * w;
    if (Math.abs(off) > band) camY += (off - Math.sign(off) * band) * (1 - Math.exp(-dt * CAM_RATE));
    if (w === 0 && !aim && Math.abs(camY) < 0.002) camY = 0;
    // A monkey rising fast is given room above it; and whatever the easing is doing, it stays on the screen.
    const room = b.y + above - CAM_EDGE_TOP - clamp(-camVy * CAM_EDGE_RISING, 0, 2.5);
    if (camY > room) camY += (room - camY) * (1 - Math.exp(-dt * CAM_EDGE_RATE));
    camY = Math.min(camY, b.y + above - CAM_EDGE_HARD);
    camY = Math.max(camY, b.y - (tall - above - CAM_EDGE_BOTTOM));
    camY = clamp(camY, -CAM_TOP, 0);
  }

  function draw(s, dt, ui) {
    time += dt;
    if (ui.view) viewH = ui.view;
    // The camera pulls back as the jungle goes by faster, and eases in again when it slows.
    const pull = 1 + (ui.pull || 0) * clamp((Math.abs(camV) - 6) / 7, 0, 1);
    zoom += (pull - zoom) * (1 - Math.exp(-dt * 1.4));
    if (s.mode === 'title') zoom = 1;
    layout(s.p.riverY);
    if (toast && (toast.t += dt) > 2.6) toast = null;
    followUp(s, dt);
    // Camera: the held vine (or the flying monkey) sits a fixed distance from the left edge.
    const viewW = W / S;
    let focus = s.mode === 'vine' ? s.cur.x : s.mode === 'stretch' ? (s.pair[0].vine.x + s.pair[1].vine.x) / 2 : s.mode === 'title' ? 0 : s.pos.x;
    const body = s.mode === 'vine' ? bodyPos(s) : s.pos;
    // On a very long vine the swing is wider than the screen: past a first-storey swing's width, the camera goes with the monkey.
    if (s.mode === 'vine' && Math.abs(body.x - focus) > CAM_SWING) focus = body.x - Math.sign(body.x - focus) * CAM_SWING;
    const want = focus - CAM_LEAD * viewW;
    const camBefore = camX;
    if (s.mode !== 'dead') camX += (want - camX) * (1 - Math.exp(-dt * 5));
    // The monkey never leaves the screen sideways.
    if (s.mode === 'vine' || s.mode === 'flight' || s.mode === 'stretch') camX = clamp(camX, body.x - (viewW - CAM_EDGE_SIDE), body.x - CAM_EDGE_SIDE);
    if (dt > 0) camV += ((camX - camBefore) / dt - camV) * (1 - Math.exp(-dt * 6));
    for (const [id, v] of vineSwing) {
      v.w += (-22 * Math.sin(v.a) - 2.2 * v.w) * dt;
      v.a += v.w * dt;
      if (Math.abs(v.a) < 0.004 && Math.abs(v.w) < 0.02) vineSwing.delete(id);
    }
    shake = Math.max(0, shake - dt);
    // How hard the river is rising: a little while it creeps or holds under a dawdling monkey, all the way in a flood.
    const climbing = dt > 0 ? (s.rise - lastRise) / dt : 0;
    lastRise = s.rise;
    const wantSurge = (s.mode === 'vine' || s.mode === 'stretch') && s.dawdling ? clamp(0.3 + climbing / 1.2, 0.3, 1) : 0;
    surge += (wantSurge - surge) * (1 - Math.exp(-dt * 5));
    // A flood throws up spray all along its edge.
    if (surge > 0.55) {
      for (let i = 0; i < 2; i++) {
        parts.push({ x: camX + Math.random() * viewW, y: riverLevel(s), vx: (Math.random() - 0.5) * 2, vy: -(1.5 + Math.random() * 3), t: 0, life: 0.3 + Math.random() * 0.25, color: '#e8feff', kind: 'drop', rot: 0, spin: 0 });
      }
    }

    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 40, (Math.random() - 0.5) * shake * 40);
    drawBackdrop();
    drawTrunks(0.22, 5.5, 0.55, 'rgba(8, 44, 44, 0.5)');
    drawLight();
    drawTrunks(0.5, 8.5, 0.95, 'rgba(4, 28, 30, 0.62)');
    if (s.bestDist > 0 && s.bestDist - camX > -1 && s.bestDist - camX < viewW + 1) {
      ctx.strokeStyle = 'rgba(255,210,63,0.55)';
      ctx.setLineDash([0.12 * S, 0.2 * S]);
      ctx.lineWidth = 0.05 * S;
      ctx.beginPath(); ctx.moveTo(sx(s.bestDist), 0); ctx.lineTo(sx(s.bestDist), Math.min(H, sy(s.p.riverY))); ctx.stroke();
      ctx.setLineDash([]);
      text('furthest', sx(s.bestDist), sy(s.p.riverY) - 0.35 * S, 0.3 * S, COL.hand);
    }
    const alive = s.mode === 'vine' || s.mode === 'flight' || s.mode === 'stretch';
    // The pose comes first: a held vine is drawn to where the gripping limb is drawn.
    if (alive) updateVis(s, dt);
    // A vine that is tied back reaches a long way behind where it hangs from, so vines are drawn from well off the right edge.
    for (const vine of s.vines) {
      if (vine.x - camX < -5 || vine.x - camX > viewW + 12) continue;
      const layer = Math.floor(vine.y / STOREY + 1e-9) * STOREY;
      if (vine.y - layer > 0.01) drawBough(vine, layer);
    }
    for (const vine of s.vines) {
      if (vine.x - camX < -5 || vine.x - camX > viewW + 12) continue;
      let hold = null;
      if (s.mode === 'vine' && s.cur === vine) hold = { grip: vis.limbs[s.limb], slack: clamp(s.theta * 0.35 - s.omega * 0.1, -1, 1), lean: s.theta, ext: 0 };
      const end = s.mode === 'stretch' ? s.pair.find((e) => e.vine === vine) : null;
      if (end) {
        const g = vis.limbs[end.limb];
        // The vines that hold the monkey warm from green to hot orange as it draws them, and cool as it lets them back.
        hold = { grip: g, slack: 0, lean: Math.atan2(g.x - vine.x, g.y - vine.y), ext: s.cocked ? 0.7 * clamp((heldDraw(s) - (s.sling ? 0.7 : 0.3)) / (s.sling ? 0.3 : 0.7), 0, 1) : end.ext };
      }
      drawVine(vine, hold ? 0 : vineSwing.get(vine.id)?.a ?? -(vine.lean || 0), hold, s);
    }
    drawLeafLayers();
    drawFlies(s);
    if (ui.aim && s.mode === 'vine') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (const p of previewRelease(s)) {
        ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), 0.05 * S, 0, 7); ctx.fill();
      }
    }
    if (s.mode === 'stretch' && s.cocked && s.sling) {
      // The thread that still ties the catapult's knot down to the river.
      ctx.strokeStyle = TIE;
      ctx.lineWidth = 0.035 * S;
      ctx.beginPath(); ctx.moveTo(sx(vis.c.x + 0.3), sy(vis.c.y + 0.4)); ctx.lineTo(sx(s.seat.x + 0.15), sy(riverLevel(s))); ctx.stroke();
    }
    if (s.mode === 'stretch') drawThrow(s);
    if (alive) {
      drawTrail(s, dt);
      drawMonkey(s);
    } else {
      vis.key = '';
      trail = [];
    }
    drawRiver(s);
    drawForeground();

    parts = parts.filter((p) => (p.t += dt) < p.life);
    for (const p of parts) {
      // A puff hangs in the air and spreads; everything else falls.
      if (p.kind === 'puff') { p.vx *= 1 - 5 * dt; p.vy *= 1 - 5 * dt; }
      else p.vy += (p.kind === 'leaf' ? 6 : 18) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
      ctx.globalAlpha = (1 - p.t / p.life) * (p.kind === 'puff' ? 0.7 : 1);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(sx(p.x), sy(p.y));
      ctx.rotate(p.rot);
      ctx.beginPath();
      if (p.kind === 'leaf') { leaf(0, 0, 0.36 * S, 0.1 * S, 0); ctx.restore(); continue; }
      else if (p.kind === 'puff') ctx.arc(0, 0, (0.08 + 0.2 * (p.t / p.life)) * S, 0, 7);
      else ctx.arc(0, 0, 0.07 * S, 0, 7);
      ctx.fill();
      ctx.restore();
    }
    rings = rings.filter((r) => (r.t += dt) < r.life);
    for (const r of rings) {
      const k = r.t / r.life;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 0.07 * S;
      ctx.beginPath();
      if (r.flat) ctx.ellipse(sx(r.x), sy(r.y), (0.3 + k * 1.6) * S, (0.08 + k * 0.3) * S, 0, 0, 7);
      else ctx.arc(sx(r.x), sy(r.y), (0.25 + k * 0.7) * S, 0, 7);
      ctx.stroke();
    }
    labels = labels.filter((l) => (l.t += dt) < l.life);
    for (const l of labels) {
      const k = l.t / l.life;
      ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
      const pop = 1 + Math.max(0, 0.12 - l.t) * 4;
      text(l.text, clamp(sx(l.x), 0.9 * S, W - 0.9 * S), sy(l.y - k * 0.6), l.size * S * pop, l.color);
    }
    ctx.globalAlpha = 1;
    drawSpeedLines();
    ctx.restore();
    drawHud(s, ui, dt);
  }

  /** Where the camera is, for scripted checks: world to screen is x: (x - camX) * S, y: anchorPx + (y - camY) * S. */
  const view = () => ({ W, H, S, camX, camY, anchorPx });

  return { resize, onEvent, draw, setPalette, view };
}

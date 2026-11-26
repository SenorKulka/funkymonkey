// The monkey: how it holds itself on a vine, and how it is drawn. Drawing only: the rules never see any of it.
//
// A pose is { c, ang, head, limbs, bend, lift }:
//   c      the middle of the body, where the rules have it (BL)
//   ang    the way the body points, feet to head
//   head   how far the head is turned from upright
//   limbs  where the two hands and the two feet are: lead hand, second hand, first foot, last foot
//   bend   how far the back is bowed (BL): above 0 the middle of the back is pushed out behind
//   lift   how far the body is drawn off `c` towards its back (BL). In flight the hands and feet pass a vine in a
//          row, so the body rides above that row and each limb reaches down to its place in it.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const INK = 0.03; // the dark line round every part (BL)
const ARM = [0.4, 0.38];
const LEG = [0.36, 0.34];
const ARM_R = [0.085, 0.072, 0.06]; // half the width of an arm at the shoulder, the elbow and the wrist
const LEG_R = [0.108, 0.082, 0.062];
const SHOULDER = 0.2; // along the body from its middle
const HIP = -0.3;
const SWING_SPEED = 7; // a swing this fast through the bottom is the monkey at full throw (BL/s)
const SWING_WIDE = 1.2; // and one this far out is a full swing (rad)

/** A point `d` from `o`, at angle `a` from straight down (forward is positive). */
const out = (o, a, d) => ({ x: o.x + Math.sin(a) * d, y: o.y + Math.cos(a) * d });

/**
 * The pose of a monkey hanging from a grip at `g`, on a vine at angle `theta` that turns at `omega`, `R` from the
 * anchor to the body, held by `limb`. `hang`: how far the body's middle is below the grip.
 *
 * The monkey works the swing with its whole body, as a child does on a swing: going forward it throws its legs
 * ahead and reaches for the next vine with its free hand; at the back of the swing it arches, legs behind.
 */
export function hangPose(g, theta, omega, R, limb, hang) {
  const speed = clamp((omega * R) / SWING_SPEED, -1, 1);
  const where = clamp(theta / SWING_WIDE, -1, 1);
  const kick = 0.5 * where + 0.32 * speed; // legs ahead of the vine's line (+) or behind it (-), rad
  const lean = theta + 0.35 * kick; // the body follows the legs a third of the way
  const limbs = [];
  limbs[limb] = g;
  if (limb < 2) {
    // By a hand: head up. The body hangs from its shoulder.
    const c = out(out(g, theta, hang - SHOULDER), lean, SHOULDER);
    const shoulder = out(c, lean, -SHOULDER);
    const hip = out(c, lean, -HIP);
    // The free arm swings against the legs, as a runner's does, and comes forward to reach as the swing rises in front.
    const reach = clamp((where - 0.1) * 1.7, 0, 1) * clamp(0.7 + speed * 1.6, 0, 1);
    limbs[1 - limb] = out(shoulder, mix(lean - 0.9 * speed - 0.6 * where, 1.95, reach), mix(0.6, 0.74, reach));
    // Legs: thrown forward together, a little apart, and tucked up on the way back.
    const legs = theta + 1.2 * kick;
    const far = 0.66 - 0.16 * Math.max(0, -speed);
    limbs[2] = out(hip, legs + 0.2 + 0.14 * speed, far);
    limbs[3] = out(hip, legs - 0.24 - 0.14 * speed, far * 0.95);
    return { c, ang: Math.atan2(-Math.cos(lean), -Math.sin(lean)), head: -0.4 * lean - 0.2 * reach, limbs, bend: 0.07 * kick, lift: 0 };
  }
  // By a foot: head down. The body hangs from its hip, and the arms do what the legs did.
  const c = out(out(g, theta, hang + HIP), lean, -HIP);
  const shoulder = out(c, lean, SHOULDER);
  const hip = out(c, lean, HIP);
  // The free leg is drawn up, its knee bent.
  limbs[5 - limb] = out(hip, lean + Math.PI - 1 + 0.3 * speed, 0.36);
  const arms = theta + 1.25 * kick;
  limbs[0] = out(shoulder, arms + 0.22 + 0.12 * speed, 0.66);
  limbs[1] = out(shoulder, arms - 0.2 - 0.12 * speed, 0.6);
  return { c, ang: Math.atan2(Math.cos(lean), Math.sin(lean)), head: Math.PI - 0.4 * lean, limbs, bend: -0.07 * kick, lift: 0 };
}

/** Fills a rounded bar from `a` to `b`, `ra` wide at one end and `rb` at the other (half widths). */
function bar(ctx, a, ra, b, rb) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.beginPath();
  ctx.arc(a.x, a.y, ra, ang + Math.PI / 2, ang - Math.PI / 2);
  ctx.arc(b.x, b.y, rb, ang - Math.PI / 2, ang + Math.PI / 2);
  ctx.closePath();
  ctx.fill();
}

/** Where the elbow or knee is for a limb from `root` to `tip`, with bones `a` and `b` long. It bends towards `way`. */
function joint(root, tip, a, b, way) {
  const dx = tip.x - root.x;
  const dy = tip.y - root.y;
  const d = Math.hypot(dx, dy) || 1e-6;
  // Out of reach: the limb is drawn straight, and as long as it has to be.
  if (d >= a + b) return { x: root.x + (dx * a) / (a + b), y: root.y + (dy * a) / (a + b) };
  const ux = dx / d;
  const uy = dy / d;
  const dd = Math.max(d, Math.abs(a - b) + 1e-3);
  const along = (a * a - b * b + dd * dd) / (2 * dd);
  const off = Math.sqrt(Math.max(0, a * a - along * along));
  // The bend eases through zero as the limb swings past the line it bends towards, so the joint never snaps across.
  const side = clamp((-uy * way.x + ux * way.y) * 3, -1, 1);
  return { x: root.x + ux * along - uy * off * side, y: root.y + uy * along + ux * off * side };
}

/** A hand or a foot at `at`, pointing along `ang`. Open, it shows three fingers and a thumb; `closed`, it is a fist round a vine. */
function paw(ctx, at, ang, r, color, ink, closed, thumb) {
  // Each: how far along, how far across, how big, all in hand sizes.
  const lumps = closed
    ? [[0, 0, 1.08], [0.15, thumb * 0.85, 0.42]]
    : [[0, 0, 1], [0.92, -0.62, 0.42], [1.14, 0, 0.45], [0.92, 0.62, 0.42], [0.1, thumb * 1.02, 0.4]];
  const ca = Math.cos(ang) * r;
  const sa = Math.sin(ang) * r;
  for (const pass of [0, 1]) {
    ctx.fillStyle = pass ? color : ink;
    for (const [u, v, k] of lumps) {
      ctx.beginPath();
      ctx.arc(at.x + ca * u - sa * v, at.y + sa * u + ca * v, k * r + (pass ? 0 : INK), 0, 7);
      ctx.fill();
    }
  }
  if (!closed) return;
  // Fingers wrapped round the vine.
  ctx.strokeStyle = ink;
  ctx.lineWidth = INK * 0.8;
  ctx.lineCap = 'round';
  for (const u of [-0.32, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(at.x + ca * u + sa * 0.6, at.y + sa * u - ca * 0.6);
    ctx.lineTo(at.x + ca * u - sa * 0.6, at.y + sa * u + ca * 0.6);
    ctx.stroke();
  }
}

function head(ctx, m, at, turn) {
  const { col, mood } = m;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(turn);
  // The face is seen from the front, turned a little the way the monkey is going.
  const gx = clamp(Math.cos(turn) * m.face * 0.05, -0.05, 0.05);
  const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const oval = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); };
  const tuft = (k) => {
    ctx.beginPath();
    ctx.moveTo(-0.13 - k, -0.24);
    ctx.lineTo(-0.07, -0.385 - k);
    ctx.lineTo(-0.02, -0.33);
    ctx.lineTo(0.035, -0.41 - k);
    ctx.lineTo(0.13 + k, -0.24);
    ctx.fill();
  };
  // The dark line first, round everything.
  ctx.fillStyle = col.ink;
  disc(-0.29, 0.02, 0.085 + INK);
  disc(0.29, 0.02, 0.085 + INK);
  disc(0, 0, 0.33 + INK);
  tuft(INK);
  // Small ears, a thick ruff of fur, then the bare rosy face with a brow and a short muzzle.
  ctx.fillStyle = col.face;
  disc(-0.29, 0.02, 0.085);
  disc(0.29, 0.02, 0.085);
  ctx.fillStyle = col.furFar;
  disc(0, 0, 0.33);
  ctx.fillStyle = col.fur;
  disc(0, -0.025, 0.3);
  tuft(0);
  ctx.fillStyle = col.face;
  oval(gx, 0.04, 0.2, 0.19);
  ctx.fillStyle = col.muzzle;
  oval(gx * 1.3, 0.14, 0.13, 0.1);
  // The brow: two tufts of fur that meet over the nose.
  ctx.fillStyle = col.fur;
  oval(gx - 0.09, -0.125, 0.115, 0.07);
  oval(gx + 0.09, -0.125, 0.115, 0.07);
  const ex = gx * 1.5;
  const scared = mood === 'scared';
  if (m.blink && !scared) {
    ctx.strokeStyle = col.ink;
    ctx.lineWidth = 0.024;
    ctx.lineCap = 'round';
    for (const x of [-0.075, 0.075]) {
      ctx.beginPath(); ctx.moveTo(ex + x - 0.035, -0.015); ctx.lineTo(ex + x + 0.035, -0.015); ctx.stroke();
    }
  } else {
    if (scared) {
      ctx.fillStyle = '#ffffff';
      disc(ex - 0.08, -0.025, 0.062);
      disc(ex + 0.08, -0.025, 0.062);
    }
    const r = scared ? 0.032 : 0.043;
    ctx.fillStyle = col.ink;
    disc(ex - 0.078, -0.02, r);
    disc(ex + 0.078, -0.02, r);
    ctx.fillStyle = '#ffffff';
    disc(ex - 0.09, -0.034, r * 0.36);
    disc(ex + 0.066, -0.034, r * 0.36);
  }
  ctx.fillStyle = col.ink;
  const mx = gx * 1.6;
  disc(mx - 0.024, 0.095, 0.011);
  disc(mx + 0.024, 0.095, 0.011);
  ctx.lineWidth = 0.026;
  ctx.strokeStyle = col.ink;
  ctx.lineCap = 'round';
  if (mood === 'calm') {
    ctx.beginPath(); ctx.arc(mx, 0.125, 0.065, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  } else if (scared) {
    oval(mx, 0.175, 0.04, 0.05);
  } else {
    // A wide open grin, with a tongue in it.
    ctx.beginPath(); ctx.arc(mx, 0.145, 0.07, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff9aa8';
    oval(mx, 0.195, 0.035, 0.018);
  }
  ctx.restore();
}

/**
 * Draws the monkey. `ctx` is already scaled to body lengths.
 * `m`: { pose, face (1 going right, -1 going left), col, hot (limbs drawn big: the ones that hold or would grab),
 * grip (limbs closed round a vine), mood ('calm', 'glad' or 'scared'), blink, wag (the tail's swing, rad) }.
 */
export function drawMonkey(ctx, m) {
  const { pose, col } = m;
  const A = { x: Math.cos(pose.ang), y: Math.sin(pose.ang) }; // along the body, feet to head
  const D = { x: m.face * A.y, y: -m.face * A.x }; // out of its back
  const c = { x: pose.c.x + D.x * pose.lift, y: pose.c.y + D.y * pose.lift };
  const P = (a, d = 0) => ({ x: c.x + A.x * a + D.x * d, y: c.y + A.y * a + D.y * d });
  const way = (a, d) => ({ x: A.x * a + D.x * d, y: A.y * a + D.y * d });
  // Hanging, the arms come off the back of the shoulders and pass behind the head; in flight they reach out from under the chin.
  const flying = clamp(pose.lift / 0.3, 0, 1);
  const shoulder = P(SHOULDER, mix(0.12, -0.13, flying));
  const hip = P(HIP, 0.02);
  const elbowWay = way(-1, -0.3); // elbows bend back along the body and to the front,
  const kneeWay = way(1, -0.6); // knees up along the body and to the front

  /** One arm or leg, fur to the wrist or ankle and then the hand or foot in its colour. */
  const limb = (i, fur) => {
    const arm = i < 2;
    const [a, b] = arm ? ARM : LEG;
    const r = arm ? ARM_R : LEG_R;
    const root = arm ? shoulder : hip;
    const tip = pose.limbs[i];
    const j = joint(root, tip, a, b, arm ? elbowWay : kneeWay);
    for (const pass of [0, 1]) {
      ctx.fillStyle = pass ? fur : col.ink;
      const o = pass ? 0 : INK;
      bar(ctx, root, r[0] + o, j, r[1] + o);
      bar(ctx, j, r[1] + o, tip, r[2] + o);
    }
    const size = (arm ? 0.118 : 0.124) * (m.hot[i] ? 1.22 : 1);
    paw(ctx, tip, Math.atan2(tip.y - j.y, tip.x - j.x), size, arm ? col.hand : col.foot, col.ink, m.grip[i], i % 2 ? -1 : 1);
  };

  // A macaque's short stub of a tail.
  const tail = P(-0.5, 0.14);
  const tailTip = { x: tail.x + (D.x * 0.2 - A.x * 0.1) * Math.cos(m.wag) - (D.y * 0.2 - A.y * 0.1) * Math.sin(m.wag), y: tail.y + (D.y * 0.2 - A.y * 0.1) * Math.cos(m.wag) + (D.x * 0.2 - A.x * 0.1) * Math.sin(m.wag) };
  ctx.fillStyle = col.ink;
  bar(ctx, tail, 0.075 + INK, tailTip, 0.055 + INK);
  ctx.fillStyle = col.fur;
  bar(ctx, tail, 0.075, tailTip, 0.055);

  // Far-side limbs, body, near-side leg, head, near-side arm.
  limb(3, col.furFar);
  limb(1, col.furFar);
  const chest = P(0.13);
  const waist = P(-0.08, pose.bend);
  const rump = P(-0.3);
  ctx.fillStyle = col.ink;
  bar(ctx, chest, 0.27 + INK, waist, 0.26 + INK);
  bar(ctx, waist, 0.26 + INK, rump, 0.25 + INK);
  ctx.fillStyle = col.fur;
  bar(ctx, chest, 0.27, waist, 0.26);
  bar(ctx, waist, 0.26, rump, 0.25);
  // The cream chest and belly, on the front of the body.
  ctx.fillStyle = col.belly;
  bar(ctx, P(0.1, -0.1), 0.15, P(-0.08, pose.bend - 0.1), 0.15);
  bar(ctx, P(-0.08, pose.bend - 0.1), 0.15, P(-0.26, -0.09), 0.14);
  limb(2, col.fur);
  // The head sits a little to the front of the neck when the monkey hangs, so the arm that holds the vine shows
  // beside it. In flight the head is up, and the lead arm reaches out beneath it.
  if (flying > 0.5) limb(0, col.fur);
  head(ctx, m, P(mix(0.5, 0.54, flying), mix(-0.17, 0.12, flying)), pose.head);
  if (flying <= 0.5) limb(0, col.fur);
}

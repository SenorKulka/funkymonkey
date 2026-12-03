// Sounds, all synthesised (no audio files). Every call is safe before the
// first touch has unlocked audio: it just does nothing.
let ac = null;
let out = null;
let enabled = true;

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = 0.5;
    out.connect(ac.destination);
  }
  if (ac.state !== 'running') ac.resume();
}

export function setEnabled(on) {
  enabled = on;
}

function tone({ type = 'sine', from, to = from, dur = 0.15, gain = 0.3, delay = 0 }) {
  if (!ac || !enabled) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise({ dur = 0.15, gain = 0.2, from = 2000, to = 500, q = 1 }) {
  if (!ac || !enabled) return;
  const t = ac.currentTime;
  const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t);
}

// A major pentatonic scale: any run of rising notes sounds like a tune.
const SCALE = [0, 2, 4, 7, 9];
const streakHz = (n, base) => {
  const i = Math.min(Math.max(n, 1) - 1, 14);
  return base * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);
};

export function play(e) {
  if (e.type === 'catch') {
    // A plucked note that climbs with the streak; a foot grab adds a thud; a grab that lost its speed sounds dull.
    const f = streakHz(e.streak, e.limb < 2 ? 392 : 294);
    tone({ type: 'triangle', from: f, dur: 0.26, gain: 0.12 + 0.24 * Math.min(1, e.kept) });
    tone({ type: 'sine', from: f * 2, dur: 0.12, gain: 0.1 });
    if (e.limb >= 2) tone({ type: 'sine', from: 150, to: 55, dur: 0.16, gain: 0.35 });
    if (e.kept < 0.75) noise({ dur: 0.08, gain: 0.3 * (1 - e.kept), from: 500, to: 150 });
    // A vine that was tied back comes free with a snap of its thread.
    if (Math.abs(e.lean || 0) > 0.05) noise({ dur: 0.04, gain: 0.16, from: 3200, to: 1800, q: 2 });
    // Two vines taken at once: they creak as they take the monkey's speed up, lower and longer the faster it came.
    if (e.stretch) {
      const hard = Math.min(1, e.speed / 16);
      tone({ type: 'sawtooth', from: 190 - 60 * hard, to: 95 - 30 * hard, dur: 0.2 + 0.1 * hard, gain: 0.12 + 0.1 * hard });
      noise({ dur: 0.16, gain: 0.1, from: 300, to: 900, q: 2 });
    }
  } else if (e.type === 'fling') {
    // Thrown by the vines: a twang that climbs, higher the faster the throw. A catapult's is the loudest.
    const hard = Math.min(1, e.speed / 22);
    tone({ type: 'triangle', from: 140 + 80 * hard, to: 560 + 500 * hard, dur: 0.22, gain: 0.26 });
    tone({ type: 'sine', from: 90, to: 60, dur: 0.12, gain: 0.3 });
    noise({ dur: 0.2, gain: 0.1 + 0.08 * hard, from: 800, to: 3400, q: 0.8 });
  } else if (e.type === 'taut') {
    // A held catapult or springy vine at the top of its draw: a clear ring. This is the moment to let go.
    // A springy vine's ring climbs with each bounce, as the throw does.
    const f = e.sling ? 1175 : 880 * 2 ** ((4 * Math.min(2, e.bounce)) / 12);
    tone({ type: 'triangle', from: f, dur: 0.22, gain: 0.26 });
    tone({ type: 'sine', from: f * 1.5, dur: 0.3, gain: 0.14, delay: 0.02 });
  } else if (e.type === 'fire') {
    // A catapult's thread snaps; a springy vine lets fly with a boing.
    if (e.sling) {
      noise({ dur: 0.06, gain: 0.3, from: 3600, to: 1400, q: 1.6 });
      tone({ type: 'sawtooth', from: 220, to: 90, dur: 0.12, gain: 0.16 });
    } else tone({ type: 'sine', from: 240, to: 620, dur: 0.16, gain: 0.26 });
  } else if (e.type === 'warn') {
    // The river counts a dawdling monkey's swings out loud, so the flood is no surprise: one knock after the
    // first swing, two after the second, three after the third, each set higher and louder than the last.
    const n = Math.max(1, e.swings);
    const last = e.left <= 1;
    for (let i = 0; i < n; i++) {
      const f = 330 * 2 ** ((2 * i + 3 * (n - 1)) / 12);
      tone({ type: 'square', from: f, to: f * 0.97, dur: 0.11, gain: last ? 0.2 : 0.13, delay: i * 0.13 });
      tone({ type: 'sine', from: f / 2, dur: 0.14, gain: 0.2, delay: i * 0.13 });
    }
    if (last) noise({ dur: 0.5, gain: 0.16, from: 300, to: 1800, q: 0.7 });
  } else if (e.type === 'slip') {
    // The grip gives way: a short slide down.
    tone({ type: 'triangle', from: 520, to: 180, dur: 0.22, gain: 0.2 });
  } else if (e.type === 'release') {
    noise({ dur: 0.18, gain: 0.07, from: 700, to: 2600, q: 0.8 });
  } else if (e.type === 'kick') {
    // The feet push off: a thump and a quick rising whip.
    tone({ type: 'sine', from: 170, to: 70, dur: 0.1, gain: 0.3 });
    tone({ type: 'triangle', from: 300, to: 760, dur: 0.12, gain: 0.16, delay: 0.02 });
    noise({ dur: 0.1, gain: 0.12, from: 900, to: 3200, q: 0.9 });
  } else if (e.type === 'fly') {
    // Fireflies taken in one flight climb the same scale as the catches. A gold one rings twice.
    tone({ type: 'sine', from: streakHz(e.n, 1047), dur: 0.11, gain: 0.16 });
    if (e.gold) tone({ type: 'triangle', from: streakHz(e.n, 1568), dur: 0.16, gain: 0.14, delay: 0.06 });
  } else if (e.type === 'mission') {
    [659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.16, gain: 0.22, delay: i * 0.08 }));
  } else if (e.type === 'snap') {
    noise({ dur: 0.09, gain: 0.5, from: 2400, to: 500, q: 1.5 });
    tone({ type: 'square', from: 180, to: 70, dur: 0.14, gain: 0.18 });
  } else if (e.type === 'cool') {
    // Flow lost: a soft step down.
    tone({ type: 'sine', from: 330, to: 220, dur: 0.22, gain: 0.12 });
  } else if (e.type === 'skip') {
    noise({ dur: 0.22, gain: 0.35, from: 2600, to: 700, q: 0.7 });
    tone({ type: 'sine', from: 260, to: 520, dur: 0.14, gain: 0.2 });
  } else if (e.type === 'rise') {
    // The river coming up under a monkey that dawdles: a low swell while it creeps, a climbing roar when it floods.
    if (e.flood) {
      const f = 90 + Math.min(4, e.rise) * 45;
      tone({ type: 'sawtooth', from: f, to: f * 1.5, dur: 0.3, gain: 0.13 });
      noise({ dur: 0.32, gain: 0.22, from: 500, to: 1500, q: 0.7 });
    } else {
      // (With a band a phone's small speaker can play: the low swell alone is lost on one.)
      tone({ type: 'sine', from: 75, to: 105, dur: 0.5, gain: 0.16 });
      tone({ type: 'triangle', from: 300, to: 420, dur: 0.4, gain: 0.07 });
      noise({ dur: 0.45, gain: 0.09, from: 500, to: 1100, q: 0.8 });
    }
  } else if (e.type === 'drag') {
    noise({ dur: 0.07, gain: 0.07, from: 1800, to: 900, q: 0.8 });
  } else if (e.type === 'splash') {
    noise({ dur: 0.55, gain: 0.45, from: 1800, to: 250, q: 0.6 });
    tone({ type: 'sine', from: 220, to: 60, dur: 0.3, gain: 0.3 });
    if (e.record) [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.18, gain: 0.25, delay: 0.5 + i * 0.09 }));
  }
}

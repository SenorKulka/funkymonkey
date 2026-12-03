// The page: input, the fixed-step loop, and wiring between rules, drawing and sound.
import { DT, createGame, defaultParams, press, lift, step, candidate, flightMeets, nextVine, pairCandidate, reachesNext, slingReady, tipOf, vinesAhead } from './sim.js';
import { createRenderer } from './render.js';
import * as sfx from './sfx.js';
import { buildPanel, loadSaved, DEFAULT_OPTS } from './tune.js';
import { PALETTES, choosePalette, createMeta, mission, onEvent as metaEvent, palette, snapshot } from './meta.js';

const stage = document.getElementById('stage');
const canvas = document.getElementById('game');
const panel = document.getElementById('panel');
const gear = document.getElementById('gear');
const probe = document.getElementById('probe');
const jarButton = document.getElementById('jar');
const shop = document.getElementById('shop');

const params = defaultParams();
const opts = { ...DEFAULT_OPTS };
loadSaved(params, opts);
sfx.setEnabled(opts.sound);

const BEST_KEY = 'fm.best.v2';
const game = createGame(params, (Math.random() * 2 ** 32) >>> 0);
try {
  const saved = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
  game.best = Number(saved.score) || 0;
  game.bestDist = Number(saved.dist) || 0;
} catch {
  // No storage: the best score lasts for this visit only.
}

// What lasts between runs: the firefly jar, the mission ladder, the colours bought.
const META_KEY = 'fm.meta.v1';
let stored = {};
try {
  stored = JSON.parse(localStorage.getItem(META_KEY) || '{}');
} catch {
  // No storage: the jar lasts for this visit only.
}
const meta = createMeta(stored);
function saveMeta() {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(snapshot(meta)));
  } catch {
    // Ignore.
  }
}

// Offline play for the installed game. Only on the real site: on localhost a
// cached copy would hide the edit just made, and a plain-http address on the
// Wi-Fi cannot run a service worker at all.
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
if ('serviceWorker' in navigator && window.isSecureContext && !local) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// A handle for the browser console and for scripted play-throughs.
window.funky = { game, params, meta, candidate: () => candidate(game), pair: () => pairCandidate(game), reaches: () => reachesNext(game) };

const assets = {};
for (const [name, src] of [['bg', 'assets/bg-jungle-tall.jpg'], ['leaves', 'assets/leaves-band.png'], ['icon', 'assets/icon-180.png']]) {
  const img = new Image();
  img.onload = () => (assets[name] = img);
  img.src = src;
}

const renderer = createRenderer(canvas, assets);
window.funky.view = () => renderer.view();
renderer.setPalette(palette(meta));

// The game is always landscape. A phone held upright (or locked to portrait)
// gets the stage turned a quarter, so turning the phone on its side is enough.
function fit() {
  const turned = window.innerHeight > window.innerWidth;
  document.body.classList.toggle('turned', turned);
  const cs = getComputedStyle(probe);
  const edge = (side) => parseFloat(cs.getPropertyValue(`padding-${side}`)) || 0;
  const insets = turned
    ? { l: edge('top'), r: edge('bottom'), t: edge('right'), b: edge('left') }
    : { l: edge('left'), r: edge('right'), t: edge('top'), b: edge('bottom') };
  for (const k in insets) stage.style.setProperty(`--safe-${k}`, `${insets[k]}px`);
  renderer.resize(insets);
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 250));
fit();

buildPanel(panel, params, opts, () => sfx.setEnabled(opts.sound));
gear.addEventListener('click', () => (panel.hidden = !panel.hidden));

// ---- The jar: what the fireflies buy. Open only between runs. ----
function buildShop() {
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };
  const close = el('button', { textContent: 'Close' });
  close.addEventListener('click', () => (shop.hidden = true));
  const m = mission(meta, game);
  const list = el('div', { className: 'palettes' });
  for (const p of PALETTES) {
    const owned = meta.owned.includes(p.id);
    const worn = meta.palette === p.id;
    const dot = (color) => {
      const d = el('i');
      d.style.background = color;
      return d;
    };
    const pick = el('button', { textContent: worn ? 'Wearing' : owned ? 'Wear' : `✦ ${p.cost}`, disabled: worn || (!owned && meta.jar < p.cost) });
    pick.addEventListener('click', () => {
      if (!choosePalette(meta, p.id)) return;
      renderer.setPalette(palette(meta));
      saveMeta();
      buildShop();
    });
    list.append(el('div', { className: worn ? 'row worn' : 'row' }, dot(p.hand), dot(p.foot), el('span', { textContent: p.name }), pick));
  }
  shop.replaceChildren(
    el('div', { className: 'bar' }, el('strong', { textContent: `✦ ${meta.jar} fireflies` }), close),
    el('p', { textContent: `Mission ${meta.mission + 1}: ${m.text}. Reward ✦ ${m.reward}.` }),
    el('p', { textContent: 'Fireflies you catch go in the jar. Spend them on colours for the monkey’s hands and feet.' }),
    list,
  );
}
jarButton.addEventListener('click', () => {
  buildShop();
  shop.hidden = false;
});

// ---- Input: the whole canvas is one button. ----
const fingers = new Set();
let down = false;
function setDown(on) {
  if (on === down) return;
  // With the tuning panel or the jar open, the game is paused and takes no touches.
  if (on && !(panel.hidden && shop.hidden)) return;
  down = on;
  sfx.unlock();
  if (on) press(game);
  else lift(game);
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  fingers.add(e.pointerId);
  setDown(true);
});
const pointerGone = (e) => {
  fingers.delete(e.pointerId);
  if (fingers.size === 0) setDown(false);
};
window.addEventListener('pointerup', pointerGone);
window.addEventListener('pointercancel', pointerGone);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat) {
    e.preventDefault();
    setDown(true);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') setDown(false);
});
for (const type of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart']) {
  document.addEventListener(type, (e) => e.preventDefault());
}
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

// ---- Loop ----
let last = performance.now();
let acc = 0;
let coached = 0; // grabs made this visit; the one-word prompts stop after a few
let rottenMet = 0; // rotten vines held this visit
let floodsMet = 0; // times the river has flooded under the monkey this visit
let flooding = false;
let dawdles = 0; // times the river has started to creep up this visit
let creeping = false;
let thrown = 0; // times a catapult has thrown the monkey this visit; the catapult explains itself until there have been a few
let springs = 0; // springy vines bounced on this visit

/** A catapult still drawn back among the next few vines, or null. */
function slingAhead() {
  return vinesAhead(game, 3).find((v) => v.kind === 'sling' && !v.spent && v.mate > v.id) || null;
}

function hint() {
  if (game.mode === 'stretch') {
    // In a catapult or on a springy vine: the first few times, say when the vines have thrown the monkey.
    // A catapult holds the monkey until it lets go: the first few times, say when the draw is at its top.
    if (game.cocked) {
      if (thrown > 4) return null;
      return slingReady(game) ? { hint: 'LET GO!', hintColor: '#ffd166' } : { hint: 'hold… wait for the ring', hintColor: 'rgba(244,255,242,0.7)' };
    }
    if (game.fired || springs > 3) return null;
    return game.vel.y < -1 && game.pair.every((e) => e.ext === 0) ? { hint: 'LET GO!' } : { hint: 'hold…', hintColor: 'rgba(244,255,242,0.7)' };
  }
  if (game.mode !== 'vine' && game.mode !== 'flight') return null;
  // A rotten vine explains itself the first few times it comes up.
  if (rottenMet < 3) {
    if (game.mode === 'vine' && game.cur.kind === 'rotten') return { hint: "DON'T WAIT", hintColor: '#ff7a59' };
    const target = nextVine(game);
    if (target && target.kind === 'rotten') return { hint: 'ROTTEN', hintColor: '#ff7a59', hintAt: { x: target.x, y: target.len + 0.6 } };
  }
  // The rising river explains itself the first few times, too. A flood says so whoever is playing.
  if (game.mode === 'vine' && flooding && floodsMet <= 3) return { hint: 'GO!', hintColor: '#ff7a59' };
  if (coached >= 5 && game.best > 0) {
    if (game.mode === 'vine' && creeping && dawdles <= 3 && game.rise > 0.15) return { hint: 'the river is rising', hintColor: '#9fe6f0' };
    // The catapult explains itself until it has thrown the player a few times: a line under its knot says what it is.
    if (thrown < 3) {
      if (game.mode === 'flight' && !down && pairCandidate(game)?.sling) return { hint: 'HOLD!', hintColor: '#ffd166' };
      const sling = slingAhead();
      if (sling) {
        const knot = tipOf(sling);
        return { hint: 'catapult: fly in holding', hintColor: '#ffd166', hintAt: { x: knot.x, y: knot.y + 0.9 } };
      }
    }
    return null;
  }
  if (game.mode === 'vine') {
    if (!down) return { hint: 'HOLD', hintColor: '#b6f23a' };
    // Let go on the way up: a flight let go low only just catches the end of the next vine, and the monkey sinks.
    const rising = game.theta > 0.45 || game.R * game.omega < 3;
    return rising && reachesNext(game) ? { hint: 'LET GO!' } : { hint: 'hold…', hintColor: 'rgba(244,255,242,0.7)' };
  }
  if (!down) {
    // In the air with the thumb up: prompt once the flight is carrying the monkey to a vine.
    const next = nextVine(game);
    if (candidate(game) || (next && next.x - game.pos.x < 4 && flightMeets(params, game.pos, game.vel, next))) return { hint: 'HOLD!', hintColor: '#b6f23a' };
  }
  return null;
}

function handle(e) {
  renderer.onEvent(e, game);
  sfx.play(e);
  // Missions and the jar. A finished mission is announced like any other event.
  const jarBefore = meta.jar;
  for (const done of metaEvent(meta, e, game)) {
    renderer.onEvent(done, game);
    sfx.play(done);
  }
  if (e.type === 'splash' || meta.jar - jarBefore > 3) saveMeta();
  if (e.type === 'rise') {
    if (!creeping) dawdles++;
    if (e.flood && !flooding) floodsMet++;
    creeping = true;
    flooding = e.flood;
  }
  if (e.type === 'catch' || e.type === 'release' || e.type === 'splash') creeping = flooding = false;
  if (e.type === 'fling') e.sling ? thrown++ : springs++;
  if (e.type === 'catch') {
    coached++;
    if (e.kind === 'rotten') rottenMet++;
  }
  if (e.type === 'splash') {
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify({ score: game.best, dist: game.bestDist }));
    } catch {
      // Ignore.
    }
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (panel.hidden && shop.hidden) {
    acc += dt * opts.slow;
    while (acc >= DT) {
      step(game);
      acc -= DT;
      for (const e of game.events) handle(e);
      game.events.length = 0;
    }
  }
  // Events raised by a touch between steps (the start of a run).
  for (const e of game.events) handle(e);
  game.events.length = 0;
  // The jar opens only between runs, so it can never be hit by mistake in the middle of one.
  const idle = game.mode === 'title' || game.mode === 'dead';
  if (jarButton.hidden === idle) {
    jarButton.hidden = !idle;
    if (idle) saveMeta();
  }
  if (idle) jarButton.textContent = `✦ ${meta.jar}`;
  renderer.draw(game, dt * opts.slow, { aim: opts.aim, view: opts.view, pull: opts.pull, jar: meta.jar, mission: mission(meta, game), ...(hint() || {}) });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

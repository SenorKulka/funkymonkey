// The slider panel behind the gear button: every number in PARAMS, live.
import { PARAMS } from './sim.js';

// v4: hold-to-grab with real swing momentum, boughs and extra vines. Its numbers mean different things, so earlier tunings are left behind.
const KEY = 'fm.tune.v4';

/** view: body lengths from the top of the screen to the bottom. pull: how far the camera pulls back at full speed (0.2 = a fifth further out). */
export const DEFAULT_OPTS = { slow: 1, view: 9.5, pull: 0.22, aim: false, sound: true };

export function loadSaved(params, opts) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const k in saved.params || {}) if (k in params && typeof saved.params[k] === 'number') params[k] = saved.params[k];
    Object.assign(opts, saved.opts || {});
  } catch {
    // No storage (private window): the defaults stand.
  }
}

function save(params, opts) {
  try {
    const changed = {};
    for (const k in params) if (params[k] !== PARAMS[k].v) changed[k] = params[k];
    localStorage.setItem(KEY, JSON.stringify({ params: changed, opts }));
  } catch {
    // Ignore.
  }
}

/** opts: see DEFAULT_OPTS. */
export function buildPanel(root, params, opts, onChange) {
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };
  const rows = el('div', { className: 'rows' });
  const inputs = [];
  const slider = (label, min, max, stepV, get, set) => {
    const val = el('b', { textContent: String(get()) });
    const input = el('input', { type: 'range', min, max, step: stepV, value: get() });
    input.addEventListener('input', () => {
      set(Number(input.value));
      val.textContent = input.value;
      save(params, opts);
      onChange();
    });
    inputs.push(() => {
      input.value = get();
      val.textContent = String(get());
    });
    rows.append(el('label', {}, el('span', {}, label, ' ', val), input));
  };
  const toggle = (label, key) => {
    const input = el('input', { type: 'checkbox', checked: !!opts[key] });
    input.addEventListener('change', () => {
      opts[key] = input.checked;
      save(params, opts);
      onChange();
    });
    inputs.push(() => (input.checked = !!opts[key]));
    rows.append(el('label', { className: 'check' }, input, el('span', {}, label)));
  };
  toggle('sound', 'sound');
  toggle('show the flight path while hanging', 'aim');
  slider('game speed (1 = normal)', 0.2, 1, 0.05, () => opts.slow, (v) => (opts.slow = v));
  slider('screen height (BL): lower is zoomed in', 8, 12, 0.5, () => opts.view, (v) => (opts.view = v));
  slider('camera pull-back at full speed (0 = none)', 0, 0.5, 0.02, () => opts.pull, (v) => (opts.pull = v));
  for (const k in PARAMS) {
    const [min, max, stepV, label] = PARAMS[k].ui;
    slider(label, min, max, stepV, () => params[k], (v) => (params[k] = v));
  }
  const reset = el('button', { textContent: 'Reset all' });
  reset.addEventListener('click', () => {
    for (const k in PARAMS) params[k] = PARAMS[k].v;
    Object.assign(opts, DEFAULT_OPTS);
    inputs.forEach((f) => f());
    save(params, opts);
    onChange();
  });
  const close = el('button', { textContent: 'Close' });
  close.addEventListener('click', () => (root.hidden = true));
  root.append(
    el('div', { className: 'bar' }, el('strong', { textContent: 'Tuning' }), reset, close),
    el('p', { textContent: 'Changes apply at once and are kept on this device. Vine sliders (gaps, lengths, rotten vines, fireflies) apply from the next run.' }),
    rows,
  );
}

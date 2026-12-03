// What lasts between runs: the firefly jar, the mission ladder, and the limb
// colours the jar buys. No drawing and no browser APIs: the page saves and
// loads the plain object `snapshot` returns.

/** Limb colours for sale. The first is free and always owned. */
export const PALETTES = [
  { id: 'classic', name: 'Classic', hand: '#ffd23f', foot: '#3fe0ff', cost: 0 },
  { id: 'mango', name: 'Mango', hand: '#ff9f1c', foot: '#b6f23a', cost: 60 },
  { id: 'berry', name: 'Berry', hand: '#ff5fa2', foot: '#a98bff', cost: 120 },
  { id: 'ember', name: 'Ember', hand: '#ff5a3c', foot: '#ffe066', cost: 200 },
  { id: 'frost', name: 'Frost', hand: '#ffffff', foot: '#8fd3ff', cost: 300 },
];

export const FLY_WORTH = 1; // fireflies a plain firefly puts in the jar
export const GOLD_WORTH = 3;

/** How each kind of mission is worded, and where its progress in the current run comes from. */
const KINDS = {
  grabs: { text: (n) => `Grab ${n} vines in one run`, have: (run, g) => g.catches },
  dist: { text: (n) => `Travel ${n} in one run`, have: (run, g) => Math.floor(g.dist) },
  flies: { text: (n) => `Catch ${n} fireflies in one run`, have: (run, g) => g.flyCount },
  gold: { text: (n) => `Catch ${n} gold ${n === 1 ? 'firefly' : 'fireflies'} in one run`, have: (run, g) => g.goldCount },
  streak: { text: (n) => `Grab ${n} vines in a row`, have: (run) => run.peakStreak },
  save: { text: (n) => (n === 1 ? 'Skip off the river, then grab a vine' : `Skip off the river and grab a vine ${n} times in one run`), have: (run) => run.saves },
  score: { text: (n) => `Score ${n} in one run`, have: (run, g) => g.score },
  sling: { text: (n) => (n === 1 ? 'Be thrown by a catapult' : `Be thrown by a catapult ${n} times in one run`), have: (run, g) => g.throws || 0 },
  up: { text: (n) => `Grab ${n} ${n === 1 ? 'vine' : 'vines'} above the canopy in one run`, have: (run, g) => g.ups || 0 },
};

/** The ladder, climbed one mission at a time: [kind, target, reward in fireflies]. */
const LADDER = [
  ['grabs', 5, 10],
  ['dist', 40, 15],
  ['flies', 6, 15],
  ['streak', 4, 20],
  ['save', 1, 25],
  ['dist', 100, 30],
  ['gold', 2, 30],
  ['streak', 8, 40],
  ['score', 500, 40],
  ['flies', 20, 40],
  ['dist', 200, 60],
  ['streak', 12, 60],
  ['gold', 5, 60],
  ['score', 1500, 80],
  // Added with the storey above. New missions go on the end: a saved place on the ladder is a number, and
  // putting one in the middle would hand a player missions they have already done.
  ['sling', 1, 30],
  ['up', 3, 40],
  ['up', 10, 70],
];
const LADDER_NO = 2; // which ladder a save was made on. The first had 14 missions.
const FIRST_LADDER = 14;

/**
 * Mission number `i`, counted from 0. Past the end of the ladder the missions go on for ever, further each time.
 * `tail`: how many of those a player had already done on a shorter ladder; they are not asked for again.
 */
export function missionAt(i, tail = 0) {
  const [kind, target, reward] = i < LADDER.length
    ? LADDER[i]
    : ['dist', 300 + 100 * (i - LADDER.length + tail), 80 + 10 * (i - LADDER.length + tail)];
  return { kind, target, reward, text: KINDS[kind].text(target) };
}

const newRun = () => ({ peakStreak: 0, saves: 0, skipped: false });

export function createMeta(saved = {}) {
  const owned = Array.isArray(saved.owned) ? saved.owned.filter((id) => PALETTES.some((p) => p.id === id)) : [];
  if (!owned.includes('classic')) owned.unshift('classic');
  let place = Math.max(0, Math.floor(Number(saved.mission) || 0));
  let tail = Math.max(0, Math.floor(Number(saved.tail) || 0));
  // A save from the first ladder that had gone past its end: the player gets the missions added since, and then
  // goes on from the distance they had reached.
  if (saved.ladder !== LADDER_NO && place > FIRST_LADDER) {
    tail = place - FIRST_LADDER;
    place = FIRST_LADDER;
  }
  return {
    jar: Math.max(0, Math.floor(Number(saved.jar) || 0)),
    mission: place,
    tail,
    owned,
    palette: owned.includes(saved.palette) ? saved.palette : 'classic',
    run: newRun(),
  };
}

/** The part of the state worth saving. */
export function snapshot(meta) {
  return { jar: meta.jar, mission: meta.mission, owned: meta.owned, palette: meta.palette, ladder: LADDER_NO, tail: meta.tail };
}

export function palette(meta) {
  return PALETTES.find((p) => p.id === meta.palette) || PALETTES[0];
}

/** The current mission with its progress in this run: { text, have, target, reward }. */
export function mission(meta, game) {
  const m = missionAt(meta.mission, meta.tail);
  return { ...m, have: Math.min(m.target, KINDS[m.kind].have(meta.run, game)) };
}

/**
 * Feed every game event through here. Fireflies go into the jar as they are
 * caught, and a mission pays out the moment it is met. Returns the missions
 * completed by this event, for the page to announce.
 */
export function onEvent(meta, e, game) {
  const run = meta.run;
  if (e.type === 'start') meta.run = newRun();
  else if (e.type === 'fly') meta.jar += e.gold ? GOLD_WORTH : FLY_WORTH;
  else if (e.type === 'skip') run.skipped = true;
  else if (e.type === 'splash') run.skipped = false;
  else if (e.type === 'catch') {
    run.peakStreak = Math.max(run.peakStreak, e.streak);
    if (run.skipped) run.saves++;
    run.skipped = false;
  }
  const done = [];
  // One event can finish several missions in a row: the next one counts what this run has already done.
  for (let m = mission(meta, game); m.have >= m.target && done.length < 5; m = mission(meta, game)) {
    meta.jar += m.reward;
    meta.mission++;
    done.push({ type: 'mission', text: m.text, reward: m.reward });
  }
  return done;
}

/** Buys a palette if the jar can pay for it, and puts it on. Returns whether it is now worn. */
export function choosePalette(meta, id) {
  const p = PALETTES.find((x) => x.id === id);
  if (!p) return false;
  if (!meta.owned.includes(id)) {
    if (meta.jar < p.cost) return false;
    meta.jar -= p.cost;
    meta.owned.push(id);
  }
  meta.palette = id;
  return true;
}

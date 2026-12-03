import test from 'node:test';
import assert from 'node:assert/strict';
import { PALETTES, choosePalette, createMeta, mission, missionAt, onEvent, palette, snapshot } from '../src/meta.js';

/** The few numbers of a run that missions read. */
const game = (over = {}) => ({ catches: 0, dist: 0, flyCount: 0, goldCount: 0, score: 0, ...over });

test('fireflies fill the jar, and a mission pays out the moment it is met', () => {
  const meta = createMeta();
  assert.equal(mission(meta, game()).text, 'Grab 5 vines in one run');
  // Plain fireflies are worth 1 in the jar, gold ones 3.
  onEvent(meta, { type: 'fly', gold: false }, game());
  onEvent(meta, { type: 'fly', gold: true }, game());
  assert.equal(meta.jar, 4);
  // Progress shows, capped at the target; nothing pays early.
  assert.deepEqual(onEvent(meta, { type: 'catch', streak: 1 }, game({ catches: 4 })), []);
  assert.equal(mission(meta, game({ catches: 4 })).have, 4);
  // The fifth grab completes it; a long run completes the next one in the same breath.
  const done = onEvent(meta, { type: 'catch', streak: 2 }, game({ catches: 5, dist: 45 }));
  assert.deepEqual(done.map((d) => d.reward), [10, 15]);
  assert.equal(meta.jar, 29);
  assert.equal(meta.mission, 2);
  assert.equal(mission(meta, game({ catches: 5, dist: 45, flyCount: 2 })).have, 2);
});

test('missions that count within a run: grabs in a row, and a vine grabbed after a skip', () => {
  const meta = createMeta({ mission: 3 });
  assert.equal(mission(meta, game()).text, 'Grab 4 vines in a row');
  onEvent(meta, { type: 'catch', streak: 3 }, game());
  // The best streak of the run counts, even after it is lost; a new run starts from nothing.
  onEvent(meta, { type: 'catch', streak: 1 }, game());
  assert.equal(mission(meta, game()).have, 3);
  onEvent(meta, { type: 'start' }, game());
  assert.equal(mission(meta, game()).have, 0);
  assert.equal(onEvent(meta, { type: 'catch', streak: 4 }, game()).length, 1);
  // Next: a skip only counts once a vine is grabbed after it. Sinking after the skip does not.
  assert.equal(mission(meta, game()).kind, 'save');
  onEvent(meta, { type: 'skip' }, game());
  onEvent(meta, { type: 'splash' }, game());
  onEvent(meta, { type: 'start' }, game());
  assert.deepEqual(onEvent(meta, { type: 'catch', streak: 1 }, game()), []);
  onEvent(meta, { type: 'skip' }, game());
  assert.equal(onEvent(meta, { type: 'catch', streak: 1 }, game())[0].reward, 25);
  // Past the end of the ladder there is always another mission, further than the last.
  assert.ok(missionAt(40).target > missionAt(39).target);
});

test('the jar buys limb colours, once, and what is saved comes back', () => {
  const meta = createMeta({ jar: 70 });
  const [, mango, berry] = PALETTES;
  assert.equal(choosePalette(meta, berry.id), false, 'not enough fireflies');
  assert.equal(meta.jar, 70);
  assert.equal(choosePalette(meta, mango.id), true);
  assert.equal(meta.jar, 70 - mango.cost);
  assert.equal(palette(meta).hand, mango.hand);
  // Switching between owned colours is free.
  choosePalette(meta, 'classic');
  choosePalette(meta, mango.id);
  assert.equal(meta.jar, 70 - mango.cost);
  const back = createMeta(JSON.parse(JSON.stringify(snapshot(meta))));
  assert.deepEqual(snapshot(back), snapshot(meta));
  // Rubbish in storage falls back to a fresh start.
  assert.deepEqual(snapshot(createMeta({ jar: 'x', owned: ['nope'], palette: 'nope' })), { jar: 0, mission: 0, owned: ['classic'], palette: 'classic', ladder: 2, tail: 0 });
  // A save from the first ladder, of 14 missions, keeps its place: nothing it has done is asked for again.
  const mid = createMeta({ jar: 5, mission: 6 });
  assert.equal(mission(mid, game()).text, 'Catch 2 gold fireflies in one run');
  // One that had gone past the end of that ladder (two distance missions done, "Travel 500" in hand) gets the
  // missions of the storey above, which are new to it, and then goes on from the distance it had reached.
  const far = createMeta({ jar: 5, mission: 16 });
  assert.equal(mission(far, game()).text, 'Be thrown by a catapult');
  assert.deepEqual(onEvent(far, { type: 'catch', streak: 1 }, game({ throws: 1, ups: 2 })).map((d) => d.reward), [30]);
  assert.deepEqual([mission(far, game({ ups: 2 })).text, mission(far, game({ ups: 2 })).have], ['Grab 3 vines above the canopy in one run', 2]);
  onEvent(far, { type: 'catch', streak: 1 }, game({ ups: 10 }));
  assert.equal(mission(far, game()).text, 'Travel 500 in one run');
  // Saved again and loaded, it is where it was.
  assert.equal(mission(createMeta(JSON.parse(JSON.stringify(snapshot(far)))), game()).text, 'Travel 500 in one run');
});

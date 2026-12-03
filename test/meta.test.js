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
  // Then the storey above: a throw by a catapult, and after a run of distance, grabs above the canopy.
  assert.equal(mission(meta, game()).text, 'Be thrown by a catapult');
  assert.deepEqual(onEvent(meta, { type: 'catch', streak: 1 }, game({ throws: 1, dist: 120 })).map((d) => d.reward), [25, 30]);
  assert.equal(mission(meta, game({ ups: 2 })).text, 'Grab 3 vines above the canopy in one run');
  assert.equal(mission(meta, game({ ups: 2 })).have, 2);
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
  assert.deepEqual(snapshot(createMeta({ jar: 'x', owned: ['nope'], palette: 'nope' })), { jar: 0, mission: 0, owned: ['classic'], palette: 'classic' });
});

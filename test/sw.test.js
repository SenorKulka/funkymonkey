// The service worker installs only if every file it pre-caches is served:
// one missing path and the installed game no longer opens offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const source = readFileSync(new URL('sw.js', root), 'utf8');
const core = JSON.parse(source.match(/const CORE = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
const served = JSON.parse(readFileSync(new URL('serve.mjs', root), 'utf8').match(/const served = (\[.*?\]);/)[1].replace(/'/g, '"'));

test('every pre-cached file exists and is served', () => {
  for (const path of core) {
    if (path === './') continue;
    assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
    assert.ok(served.includes(path.split('/')[0]), `${path} is not served`);
  }
  assert.ok(served.includes('sw.js'), 'sw.js itself is not served');
});

// Names that never change (the private hub, "Names that never change"): browsers keep the login, the language and the
// once-per-tab move under them, so renaming one loses what is already there, with no error. The page may be renamed;
// these may not. If one of these assertions fails, the change is wrong, not the test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the login stays under eco.login', () => {
  assert.match(read('site/js/gate.js'), /const KEY = 'eco\.login';/);
});

test('the language stays under eco.lang and eco.lang.changed', () => {
  const i18n = read('site/js/i18n.js');
  assert.match(i18n, /const KEY = 'eco\.lang';/);
  assert.match(i18n, /const CHANGED = 'eco\.lang\.changed';/);
});

test('the move from GitHub Pages keeps its once-per-tab mark eco.moved', () => {
  const script = read('site/index.html').match(/<script id="address">([\s\S]*?)<\/script>/)[1];
  assert.match(script, /store\.getItem\('eco\.moved'\)/);
  assert.match(script, /store\.setItem\('eco\.moved', '1'\)/);
});

test('every name the page stores starts with eco.', () => {
  const files = ['site/js/gate.js', 'site/js/i18n.js', 'site/js/main.js', 'site/js/visit.js', 'site/js/charts.js', 'site/js/sim.js', 'site/index.html'];
  for (const file of files) {
    for (const [, name] of read(file).matchAll(/(?:const (?:KEY|CHANGED) = |(?:get|set|remove)Item\()'([^']+)'/g)) {
      assert.ok(name.startsWith('eco.'), `${file}: ${name}`);
    }
  }
});

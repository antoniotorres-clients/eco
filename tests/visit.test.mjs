// The demo's visit (site/js/visit.js): every stop has words, only the last one ends it, and every element a stop
// lights exists in the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STOPS } from '../site/js/visit.js';

const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');

test('every stop has a title and a text, and only the last one ends the visit', () => {
  assert.ok(STOPS.length >= 2);
  for (const stop of STOPS) {
    assert.ok(stop.title?.trim(), 'title');
    assert.ok(stop.text?.trim(), stop.title);
  }
  assert.deepEqual(STOPS.map((s) => !!s.last), STOPS.map((_, i) => i === STOPS.length - 1));
});

test('every id and class that a stop lights is in the page', () => {
  for (const { at, title } of STOPS.filter((s) => s.at)) {
    const names = [...at.matchAll(/([#.])([a-zA-Z][\w-]*)/g)];
    assert.ok(names.length, title);
    for (const [, kind, name] of names) {
      const found = kind === '#' ? html.includes(`id="${name}"`) : new RegExp(`class="[^"]*\\b${name}\\b`).test(html);
      assert.ok(found, `${title}: ${kind}${name} is not in index.html`);
    }
  }
});

test('the login screen offers the demo', () => {
  assert.match(html, /Ainda não tens conta\? <button[^>]*id="gateDemo"[^>]*>Vê a demonstração<\/button>/);
});

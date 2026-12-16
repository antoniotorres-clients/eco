// The page's public address is antoniotorres.eu/eco/; GitHub Pages only publishes its files, at /eco-viewer/ and, once
// the repository is renamed, at /eco/. The small script at the top of index.html moves a visit there, once per tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const page = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
const script = page.match(/<script id="address">([\s\S]*?)<\/script>/)[1];

function visit(href, store = new Map(), { broken = false } = {}) {
  const url = new URL(href);
  const moves = [];
  const location = {
    hostname: url.hostname, pathname: url.pathname, search: url.search, hash: url.hash,
    replace: (to) => moves.push(to),
  };
  const sessionStorage = {
    getItem: (k) => { if (broken) throw new Error('blocked'); return store.has(k) ? store.get(k) : null; },
    setItem: (k, v) => { if (broken) throw new Error('blocked'); store.set(k, String(v)); },
  };
  vm.runInNewContext(script, { location, sessionStorage });
  return { moves, store };
}

test('the address script comes before any stylesheet or module', () => {
  assert.ok(page.indexOf('<script id="address">') < page.indexOf('<link rel="stylesheet"'));
  assert.ok(page.indexOf('<script id="address">') < page.indexOf('js/main.js'));
});

test('GitHub Pages moves on to Eco on antoniotorres.eu, keeping the path, query and hash, before and after the rename', () => {
  for (const repo of ['eco-viewer', 'eco']) {
    assert.deepEqual(visit(`https://antoniotorres-clients.github.io/${repo}/`).moves, ['https://antoniotorres.eu/eco/'], repo);
    assert.deepEqual(visit(`https://antoniotorres-clients.github.io/${repo}`).moves, ['https://antoniotorres.eu/eco'], repo);
    assert.deepEqual(visit(`https://antoniotorres-clients.github.io/${repo}/index.html?lang=en#x`).moves,
      ['https://antoniotorres.eu/eco/index.html?lang=en#x'], repo);
  }
});

test('the public address, the old one and localhost stay where they are', () => {
  for (const href of ['https://antoniotorres.eu/eco/', 'https://antoniotorres.eu/eco-viewer/', 'http://localhost:8765/', 'http://127.0.0.1:8765/']) {
    assert.deepEqual(visit(href).moves, [], href);
  }
});

test('a second visit in the same tab stays, so the two addresses can never bounce', () => {
  const first = visit('https://antoniotorres-clients.github.io/eco-viewer/');
  assert.equal(first.moves.length, 1);
  assert.deepEqual(visit('https://antoniotorres-clients.github.io/eco-viewer/', first.store).moves, []);
});

test('without session storage the page stays rather than risk a loop', () => {
  assert.deepEqual(visit('https://antoniotorres-clients.github.io/eco-viewer/', new Map(), { broken: true }).moves, []);
});

test('the title and the share preview say Eco at the public address', () => {
  assert.match(page, /<title>Eco<\/title>/);
  assert.match(page, /<meta property="og:url" content="https:\/\/antoniotorres\.eu\/eco\/">/);
  assert.match(page, /<meta property="og:title" content="Eco - Lotação de eventos em tempo real\.">/);
  assert.match(page, /<link rel="canonical" href="https:\/\/antoniotorres\.eu\/eco\/">/);
  assert.match(page, /<meta property="og:image" content="https:\/\/antoniotorres\.eu\/eco\/og-image\.png">/);
  assert.match(page, /<meta name="twitter:card" content="summary_large_image">/);
  assert.doesNotMatch(page, /Viewer/);
});

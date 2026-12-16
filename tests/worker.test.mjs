// The address proxy on antoniotorres.eu (worker/site.js): Eco at /eco, from the GitHub Pages files of eco-viewer and,
// after the rename, of eco; the old address /eco-viewer moves on. The upstream fetch is stubbed: no network.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { handle, movedTo, upstreamUrls, publicLocation, PAGES_ORIGIN } from '../worker/site.js';
import { digest } from '../site/js/login.js';

const PUBLIC = 'https://antoniotorres.eu';

let calls;
let answer;
const realFetch = globalThis.fetch;
beforeEach(() => {
  calls = [];
  answer = () => new Response('<!DOCTYPE html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'max-age=600', ETag: '"abc"' },
  });
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return answer();
  };
});
afterEach(() => { globalThis.fetch = realFetch; });

const req = (path, { method = 'GET', headers = {} } = {}) => new Request(PUBLIC + path, { method, headers });

test('the Worker maps only /eco to GitHub Pages, before and after the rename, query included', () => {
  const pages = (path) => [PAGES_ORIGIN + '/eco-viewer' + path, PAGES_ORIGIN + '/eco' + path];
  assert.deepEqual(upstreamUrls(PUBLIC + '/eco/'), pages('/'));
  assert.deepEqual(upstreamUrls(PUBLIC + '/eco'), pages(''));
  assert.deepEqual(upstreamUrls(PUBLIC + '/eco/js-1a2b/main.js?x=1'), pages('/js-1a2b/main.js?x=1'));
  for (const path of ['/', '/ecox/', '/eco-old/', '/other/eco/', '/eco-viewer/', '/field/']) {
    assert.equal(upstreamUrls(PUBLIC + path), null, path);
  }
});

test('asks the renamed repository only when the current one answers 404', async () => {
  answer = () => new Response('missing', { status: 404 });
  assert.equal((await handle(req('/eco/nope.js?x=1'))).status, 404);
  assert.deepEqual(calls.map((c) => c.url), [PAGES_ORIGIN + '/eco-viewer/nope.js?x=1', PAGES_ORIGIN + '/eco/nope.js?x=1']);

  calls = [];
  answer = () => calls.length === 1 ? new Response('missing', { status: 404 }) : new Response('<!DOCTYPE html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
  const renamed = await handle(req('/eco/'));
  assert.equal(renamed.status, 200);
  assert.equal(await renamed.text(), '<!DOCTYPE html>');
  assert.deepEqual(calls.map((c) => c.url), [PAGES_ORIGIN + '/eco-viewer/', PAGES_ORIGIN + '/eco/']);

  calls = [];
  answer = () => new Response(null, { status: 304 });
  assert.equal((await handle(req('/eco/'))).status, 304);
  assert.equal(calls.length, 1, 'any other answer of the current repository is final');
});

test('redirects from GitHub Pages stay on the public address', () => {
  assert.equal(publicLocation(PAGES_ORIGIN + '/eco-viewer/', PUBLIC), PUBLIC + '/eco/');
  assert.equal(publicLocation(PAGES_ORIGIN + '/eco-viewer', PUBLIC), PUBLIC + '/eco');
  assert.equal(publicLocation(PAGES_ORIGIN + '/eco/', PUBLIC), PUBLIC + '/eco/');
  assert.equal(publicLocation('/eco-viewer/?x=1', PUBLIC), '/eco/?x=1');
  assert.equal(publicLocation('/eco/?x=1', PUBLIC), '/eco/?x=1');
  assert.equal(publicLocation('https://example.org/', PUBLIC), 'https://example.org/');
  assert.equal(publicLocation(PAGES_ORIGIN + '/ecox/', PUBLIC), PAGES_ORIGIN + '/ecox/');
});

test('the old address moves straight on to the new one, keeping the path and query, without asking GitHub Pages', async () => {
  for (const [path, to] of [
    ['/eco-viewer', '/eco'], ['/eco-viewer/', '/eco/'], ['/eco-viewer/?lang=en#x', '/eco/?lang=en'],
    ['/eco-viewer/js-1a2b/main.js?v=3', '/eco/js-1a2b/main.js?v=3'],
  ]) {
    const res = await handle(req(path));
    assert.equal(res.status, 302, path);
    assert.equal(res.headers.get('Location'), PUBLIC + to, path);
    assert.equal(res.headers.get('Cache-Control'), 'no-store', path);
  }
  assert.equal((await handle(req('/eco-viewer/', { method: 'HEAD' }))).status, 302);
  assert.equal(calls.length, 0);
  for (const path of ['/eco-viewerx/', '/eco-viewer-old', '/other/eco-viewer/']) assert.equal(movedTo(PUBLIC + path), null, path);
});

test('serves a file with its type and cache headers, sending only cache headers upstream', async () => {
  const res = await handle(req('/eco/', {
    headers: { Accept: 'text/html', 'If-None-Match': '"old"', Cookie: 'a=b', Authorization: 'Token x' },
  }));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Content-Type'), 'text/html; charset=utf-8');
  assert.equal(res.headers.get('Cache-Control'), 'max-age=600');
  assert.equal(res.headers.get('ETag'), '"abc"');
  assert.equal(await res.text(), '<!DOCTYPE html>');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, PAGES_ORIGIN + '/eco-viewer/');
  assert.equal(calls[0].init.redirect, 'manual');
  assert.deepEqual(Object.keys(calls[0].init.headers).sort(), ['Accept', 'If-None-Match']);
});

test('rewrites the trailing-slash redirect, drops cookies, and answers only GET and HEAD', async () => {
  answer = () => new Response(null, { status: 301, headers: { Location: PAGES_ORIGIN + '/eco-viewer/', 'Set-Cookie': 'x=y' } });
  const res = await handle(req('/eco'));
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('Location'), PUBLIC + '/eco/');
  assert.equal(res.headers.get('Set-Cookie'), null);
  assert.equal((await handle(req('/eco/', { method: 'POST' }))).status, 405);
  assert.equal((await handle(req('/elsewhere/'))).status, 404);
});

test('the login ignores case and outer spaces in the user name, not in the password', async () => {
  const salt = '00112233445566778899aabbccddeeff';
  const a = await digest('Someone ', 'secret', salt);
  assert.equal(a, await digest('someone', 'secret', salt));
  assert.notEqual(a, await digest('someone', 'Secret', salt));
});

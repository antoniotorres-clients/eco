import { test } from 'node:test';
import assert from 'node:assert/strict';
import { upstreamUrl, publicLocation } from '../worker/site.js';
import { digest } from '../site/js/login.js';

test('the Worker maps only /eco-viewer to GitHub Pages', () => {
  assert.equal(upstreamUrl('https://antoniotorres.eu/eco-viewer/'), 'https://antoniotorres-clients.github.io/eco-viewer/');
  assert.equal(upstreamUrl('https://antoniotorres.eu/eco-viewer/js/main.js?x=1'), 'https://antoniotorres-clients.github.io/eco-viewer/js/main.js?x=1');
  assert.equal(upstreamUrl('https://antoniotorres.eu/eco-viewer'), 'https://antoniotorres-clients.github.io/eco-viewer');
  assert.equal(upstreamUrl('https://antoniotorres.eu/eco-viewerx/'), null);
  assert.equal(upstreamUrl('https://antoniotorres.eu/field-viewer/'), null);
});

test('redirects from GitHub Pages stay on the public address', () => {
  assert.equal(publicLocation('https://antoniotorres-clients.github.io/eco-viewer/', 'https://antoniotorres.eu'), 'https://antoniotorres.eu/eco-viewer/');
  assert.equal(publicLocation('/eco-viewer/', 'https://antoniotorres.eu'), '/eco-viewer/');
  assert.equal(publicLocation('https://example.org/', 'https://antoniotorres.eu'), 'https://example.org/');
});

test('the login ignores case and outer spaces in the user name, not in the password', async () => {
  const salt = '00112233445566778899aabbccddeeff';
  const a = await digest('Someone ', 'secret', salt);
  assert.equal(a, await digest('someone', 'secret', salt));
  assert.notEqual(a, await digest('someone', 'Secret', salt));
});

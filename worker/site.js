// Address proxy for Eco: a stateless Cloudflare Worker on antoniotorres.eu.
//
// GitHub Pages publishes the page at antoniotorres-clients.github.io/<repository>/. This Worker serves those same files
// at antoniotorres.eu/eco, so the browser keeps showing antoniotorres.eu. It only serves the public files of the page.
// It stores nothing and logs nothing.
//
// The repository is eco-viewer and becomes eco: GitHub Pages does not redirect after a rename, so each file is asked at
// the current path first and at the next one when the first answers 404. Either order of rename and paste works.
//
// The old address /eco-viewer moves on to /eco with the rest of the path, so links shared before keep working: 302 while
// the change is recent (a browser keeps a 301 for ever, which would loop if it were reverted).
//
// Deploy: paste this file into the Worker in the Cloudflare dashboard and add its routes (see README).

export const PAGES_ORIGIN = 'https://antoniotorres-clients.github.io';
export const PAGES_BASES = ['/eco-viewer', '/eco'];
export const BASE = '/eco';
export const MOVED = { '/eco-viewer': '/eco' };

// Request headers passed on, so that the browser cache keeps working. Nothing else (no cookies) is sent.
const FORWARDED = ['Accept', 'If-None-Match', 'If-Modified-Since'];

const under = (pathname, base) => pathname === base || pathname.startsWith(base + '/');

// The new address for an old one, keeping the rest of the path and the query, or null.
export function movedTo(requestUrl) {
  const url = new URL(requestUrl);
  const old = Object.keys(MOVED).find((base) => under(url.pathname, base));
  if (!old) return null;
  return url.origin + MOVED[old] + url.pathname.slice(old.length) + url.search;
}

// The GitHub Pages addresses for a path under BASE, in the order they are tried, or null for anything else.
export function upstreamUrls(requestUrl) {
  const url = new URL(requestUrl);
  if (!under(url.pathname, BASE)) return null;
  return PAGES_BASES.map((pages) => PAGES_ORIGIN + pages + url.pathname.slice(BASE.length) + url.search);
}

// A redirect from GitHub Pages (such as /eco-viewer to /eco-viewer/) must stay on the public address.
export function publicLocation(location, publicOrigin) {
  if (!location) return location;
  for (const pagesBase of PAGES_BASES) {
    const pages = PAGES_ORIGIN + pagesBase;
    if (location === pages || location.startsWith(pages + '/')) return publicOrigin + BASE + location.slice(pages.length);
    if (under(location.split(/[?#]/)[0], pagesBase)) return BASE + location.slice(pagesBase.length);
  }
  return location;
}

function reply(status, message, extra = {}) {
  return new Response(message + '\n', {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}

export async function handle(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return reply(405, 'Only GET and HEAD', { Allow: 'GET, HEAD' });

  const moved = movedTo(request.url);
  if (moved) return reply(302, 'Moved', { Location: moved });
  const url = new URL(request.url);
  const targets = upstreamUrls(request.url);
  if (!targets) return reply(404, 'Not found');

  const headers = {};
  for (const name of FORWARDED) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }

  let upstream;
  try {
    for (const target of targets) {
      if (upstream) await upstream.body?.cancel();
      upstream = await fetch(target, { method: request.method, headers, redirect: 'manual' });
      if (upstream.status !== 404) break;
    }
  } catch {
    return reply(502, 'The page could not be reached');
  }

  const out = new Headers(upstream.headers);
  out.delete('Set-Cookie');
  const location = out.get('Location');
  if (location) out.set('Location', publicLocation(location, url.origin));
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
}

export default {
  fetch: (request) => handle(request),
};

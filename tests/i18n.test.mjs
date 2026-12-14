// The page in English (en-GB), as in Field Viewer and Bici Viewer (kobo-viewer, tests/i18n.test.mjs): every text has a
// translation, and the language changes the words and the number format, never the figures of the day.
// All data is invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { EN } from '../site/js/en.js';
import { DEMO_EN } from '../site/js/demo-en.js';

const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const ALL = { ...EN, ...DEMO_EN };

/* ---------- the texts ---------- */
// The same in every language.
const NAMES = new Set(['Eco Viewer', 'antoniotorres.eu', '/eco-viewer', 'Português', 'English', 'PT', 'EN', 'Eco-Visio', 'Eco-Counter', 'API']);
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

function pageTexts() {
  const body = read('index.html').replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|^[\s\S]*?<body/g, '');
  const found = [...body.matchAll(/>([^<>]+)</g), ...body.matchAll(/\s(?:title|aria-label|placeholder)="([^"]+)"/g)].map((m) => decode(m[1]).replace(/[ \t\n]+/g, ' ').trim());
  return found.filter((t) => /\p{L}{2}/u.test(t) && !NAMES.has(t) && !/^https?:/.test(t));
}

// The template that starts at src[i], after its opening backtick: its key, and where it ends.
function template(src, i) {
  let key = '';
  for (let n = 0; src[i] !== '`'; i++) {
    if (src[i] === '\\') { key += src.slice(i, i + 2); i++; } else if (src[i] === '$' && src[i + 1] === '{') {
      key += `{${n++}}`;
      for (i += 2; src[i] !== '}'; i++) i = skip(src, i);
    } else key += src[i];
  }
  return { key: key.replace(/\\u([\da-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))).replace(/\\(.)/g, '$1'), end: i };
}
// The last position of what starts at src[i], inside a value of a template: a string, a template, braces or one character.
function skip(src, i) {
  if (src[i] === '`') return template(src, i + 1).end;
  if (src[i] === "'" || src[i] === '"') { const q = src[i]; for (i++; src[i] !== q; i++) if (src[i] === '\\') i++; return i; }
  if (src[i] === '{') { for (i++; src[i] !== '}'; i++) i = skip(src, i); }
  return i;
}
const codeTexts = (src) => [...src.matchAll(/\btx`/g)].map((m) => template(src, m.index + m[0].length).key.trim());
const files = readdirSync(new URL('../site/js/', import.meta.url)).filter((f) => !['i18n.js', 'en.js', 'demo-en.js'].includes(f));
const DEMO = ['visit.js']; // its texts may be in demo-en.js, loaded only with it

test('every text of the page and of the code has an English translation, and no translation is left over', () => {
  const page = pageTexts();
  assert.ok(page.length > 80);
  assert.deepEqual(page.filter((t) => !Object.hasOwn(EN, t)), []);
  const used = new Set(page);
  for (const f of files) {
    const keys = codeTexts(read(`js/${f}`));
    keys.forEach((k) => used.add(k));
    assert.deepEqual(keys.filter((k) => !Object.hasOwn(DEMO.includes(f) ? ALL : EN, k)), [], f);
  }
  assert.deepEqual(Object.keys(ALL).filter((k) => !used.has(k)), []);
  assert.deepEqual(Object.keys(DEMO_EN).filter((k) => Object.hasOwn(EN, k)), [], 'a text in both dictionaries');
});

test('no Portuguese text in the code is outside tx``', () => {
  for (const f of files) {
    const code = read(`js/${f}`).replace(/^\s*\/\/.*$|\s\/\/ .*$|\/\*.*?\*\//gm, '');
    const loose = [...code.matchAll(/'(?:[^'\\\n]|\\.)*'|(?<!tx)`[^`$\n]*`/g)].map((m) => m[0]).filter((t) => /[ãõçáéíóúâêôà]/i.test(t));
    assert.deepEqual(loose, [], f);
  }
});

test('a translation has the values and the figures of its original', () => {
  const values = (t) => (t.match(/\{\d+\}/g) ?? []).sort();
  // "2 000" in Portuguese is "2,000" in English, and "de 15 em 15 minutos" is "every 15 minutes": the same figures.
  const figures = (t) => (t.replace(/\{\d+\}/g, '').replace(/(\d)[\s ,](?=\d{3}\b)/g, '$1').replace(/\bde (\d+) em \1\b/gi, '$1').match(/\d+(?:[.,]\d+)*/g) ?? []).sort();
  for (const [pt, en] of Object.entries(ALL)) {
    assert.deepEqual(values(en), values(pt), pt);
    assert.deepEqual(figures(en), figures(pt), pt);
  }
});

/* ---------- the page running in one language ---------- */
// The language is fixed when the modules load, so each one runs in a process of its own.
function run(lang, body) {
  const script = `
    const lang = ${JSON.stringify(lang)};
    Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => (k === 'eco.lang' ? lang : null) }, configurable: true });
    const from = (name) => import(${JSON.stringify(new URL('../site/js/', import.meta.url).href)} + name);
    const out = await (async () => { ${body} })();
    console.log(JSON.stringify(out));`;
  return JSON.parse(execFileSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', script], { encoding: 'utf8' }));
}

test('in English the day has the same figures, in English words and number format', () => {
  const body = `
    const { Monitor, EVENT, DOORS, at, num, pct } = await from('sim.js');
    const { STOPS } = await from('visit.js');
    const m = new Monitor({ interval: 15 });
    m.advanceTo(EVENT.end);
    return {
      figures: [m.entries(), m.exits(), m.alerts.length, m.alerts.map((a) => a.level)],
      alerts: m.alerts.map((a) => a.text), formats: [num(1284), pct(0.643, 1)], names: [EVENT.name, EVENT.day, ...DOORS.map((d) => d.name)],
      visit: STOPS.map((s) => s.title + ' ' + s.text).join(' '),
    };`;
  const [pt, en] = ['pt', 'en'].map((lang) => run(lang, body));
  assert.deepEqual(en.figures, pt.figures);
  assert.deepEqual(pt.formats.map((t) => t.replace(/\s/g, ' ')), ['1 284', '64,3%']);
  assert.deepEqual(en.formats, ['1,284', '64.3%']);
  assert.deepEqual(en.names, ['Spring Fair', 'Saturday', 'North gate', 'South gate', 'Bicycle entrance']);
  assert.ok(en.alerts.some((t) => t.startsWith('Opening')));
  for (const text of [...en.alerts, en.visit]) assert.doesNotMatch(text, /[ãõçáéíóúâêôà]/i, text);
});

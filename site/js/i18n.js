// The language of the page, as in Field Viewer and Bici Viewer (kobo-viewer, i18n.js). The Portuguese texts stay where
// they are used, in index.html and in the code as tx`...`, and are the keys of one dictionary per language (en.js; the
// demo visit's texts are in demo-en.js). tests/i18n.test.mjs fails when a text has no translation.
// The language is fixed while the page is open: changing it reloads the page.
import { EN } from './en.js';

const KEY = 'eco.lang';
const CHANGED = 'eco.lang.changed';
const LANGUAGES = {
  pt: { locale: 'pt-PT' },
  en: { locale: 'en-GB', texts: EN },
};
const safe = (fn) => { try { return fn(); } catch { return null; } };

// The one chosen. Without a choice: the browser's language, English for any language the page does not have (owner
// decision, 2026-12-14). Outside a browser (the tests): Portuguese.
function current() {
  const saved = safe(() => localStorage.getItem(KEY));
  if (Object.hasOwn(LANGUAGES, saved ?? '')) return saved;
  if (typeof navigator === 'undefined' || typeof document === 'undefined') return 'pt';
  const wanted = String(navigator.language).slice(0, 2).toLowerCase();
  return Object.hasOwn(LANGUAGES, wanted) ? wanted : 'en';
}

export const LANG = current();
export const { locale: LOCALE } = LANGUAGES[LANG];
const texts = { ...LANGUAGES[LANG].texts };

// More texts for one language, from a module loaded later (demo-en.js).
export function addTexts(lang, more) { if (lang === LANG) Object.assign(texts, more); }

// The spaces around a text are kept and are not part of its key.
function translate(text) {
  const [, before, key, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  return Object.hasOwn(texts, key) ? before + texts[key] + after : text;
}

// tx`${n} de ${total}` has the key "{0} de {1}". A translation can change the order of the values.
export function tx(strings, ...values) {
  return translate(strings.reduce((all, s, i) => `${all}{${i - 1}}${s}`)).replace(/\{(\d+)\}/g, (_, i) => values[i]);
}

/* ---------- index.html ---------- */
const ATTRIBUTES = ['title', 'aria-label', 'placeholder'];
const flat = (text) => text.replace(/[ \t\r\n]+/g, ' ');

export function translatePage() {
  document.documentElement.lang = LOCALE;
  for (const b of document.querySelectorAll('[data-lang]')) {
    b.setAttribute('aria-pressed', String(b.dataset.lang === LANG));
    b.addEventListener('click', (e) => { e.stopPropagation(); choose(b.dataset.lang); }); // a click on the splash closes it
  }
  if (!LANGUAGES[LANG].texts) return;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement.tagName !== 'SCRIPT' && /\S/.test(node.data)) node.data = translate(flat(node.data));
  }
  for (const name of ATTRIBUTES) for (const n of document.body.querySelectorAll(`[${name}]`)) n.setAttribute(name, translate(n.getAttribute(name)));
}

function choose(lang) {
  if (lang === LANG) return;
  safe(() => localStorage.setItem(KEY, lang));
  safe(() => sessionStorage.setItem(CHANGED, '1'));
  location.reload();
}

// Whether this load comes from changing the language, once: the splash then does not play again.
export function justChanged() {
  const changed = safe(() => sessionStorage.getItem(CHANGED)) === '1';
  safe(() => sessionStorage.removeItem(CHANGED));
  return changed;
}

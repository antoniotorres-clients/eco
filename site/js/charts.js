// The charts of the page, drawn as SVG at the real width of their card, so text keeps its size on a phone. Each one
// leaves a hover model on its container: a crosshair or the hovered column, and one tooltip that lists every series.
// Marks follow the dataviz rules of the kit: 2px lines, columns of at most 24px with a 4px rounded end, hairline grid,
// dashed reference lines that carry their name and number. Colours: green and blue (checked for colour blindness),
// grey for last week.
import { tx } from './i18n.js';
import { EVENT, BIN, binEnd, hm, num } from './sim.js';

export const COLORS = { today: '#2e7a4b', second: '#2a6fb0', week: '#a39a90' };
const SHOWN = 42; // 15-minute steps shown, from the opening to 20:30
const X0 = EVENT.open;
const X1 = EVENT.open + SHOWN * BIN;

const scale = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) * (r1 - r0)) / (d1 - d0);
const f1 = (n) => Math.round(n * 10) / 10;

// Clean steps for an axis up to `max`: 1, 2 or 5 times a power of ten.
function niceStep(max, count) {
  const raw = Math.max(1, max) / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
}

// A column with a 4px rounded end away from the baseline, square at the baseline.
function column(x, w, yBase, yEnd) {
  const h = Math.abs(yBase - yEnd);
  if (h < 0.5) return '';
  const r = Math.min(4, w / 2, h);
  const up = yEnd < yBase;
  const s = up ? 1 : -1;
  return `M${f1(x)} ${f1(yBase)}V${f1(yEnd + s * r)}q0 ${f1(-s * r)} ${f1(r)} ${f1(-s * r)}h${f1(w - 2 * r)}q${f1(r)} 0 ${f1(r)} ${f1(s * r)}V${f1(yBase)}z`;
}

function timeAxis(x, y, height, step = 2) {
  let s = '<g class="axis">';
  for (let h = 10; h <= 20; h += step) {
    const t = h * 3600;
    s += `<text x="${f1(x(t))}" y="${f1(height - 8)}" text-anchor="middle">${hm(t)}</text>`;
  }
  return s + '</g>';
}

function waitBand(x, now, cut, top, bottom, label = true) {
  if (now <= cut || cut >= X1) return '';
  const a = x(Math.max(X0, cut));
  const b = x(Math.min(X1, now));
  let s = `<rect class="wait" x="${f1(a)}" y="${top}" width="${f1(Math.max(0, b - a))}" height="${bottom - top}"/>`;
  if (label && b - a > 96) s += `<text class="wait-label" x="${f1(a + 6)}" y="${top + 14}">${tx`à espera de dados`}</text>`;
  return s;
}

function nowLine(x, now, top, bottom) {
  if (now < X0 || now > X1) return '';
  const nx = x(now);
  return `<line class="now" x1="${f1(nx)}" x2="${f1(nx)}" y1="${top - 4}" y2="${bottom}"/><text class="now-label" x="${f1(nx)}" y="${top - 8}" text-anchor="${nx > 120 ? 'end' : 'start'}" dx="${nx > 120 ? -4 : 4}">${tx`agora ${hm(now)}`}</text>`;
}

// People inside through the day: today (solid while every counter has sent, dashed past a silent one), last Saturday
// in grey, the capacity and the 70% alert as reference lines, the wait for the next data in yellow.
export function occupancyChart(el, { curve, week, now, cut }) {
  const W = el.clientWidth || 640;
  const H = W < 520 ? 250 : 300;
  const m = { l: 46, r: W < 520 ? 10 : 18, t: 30, b: 30 };
  const x = scale(X0, X1, m.l, W - m.r);
  const yMax = EVENT.capacity * 1.12;
  const y = scale(0, yMax, H - m.b, m.t);
  const top = m.t;
  const bottom = H - m.b;
  let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${tx`Pessoas no recinto ao longo do dia`}">`;
  s += '<g class="grid">';
  for (let v = 0; v <= EVENT.capacity; v += 500) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/>`;
  s += '</g><g class="axis">';
  for (let v = 0; v <= EVENT.capacity; v += 500) s += `<text x="${m.l - 8}" y="${f1(y(v) + 4)}" text-anchor="end">${num(v)}</text>`;
  s += '</g>';
  s += waitBand(x, now, cut, top, bottom);
  // reference lines over the band, under the data
  const refs = [[EVENT.capacity, tx`Lotação máxima ${num(EVENT.capacity)}`], [EVENT.capacity * EVENT.warn, tx`Alerta 70% · ${num(EVENT.capacity * EVENT.warn)}`]];
  for (const [v, label] of refs) {
    s += `<line class="ref" x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text class="ref-label" x="${m.l + 6}" y="${f1(y(v) - 6)}">${label}</text>`;
  }
  // last Saturday, the whole day
  const weekPts = [[X0, 0], ...week.occupancy.slice(0, SHOWN).map((v, b) => [binEnd(b), v])];
  s += `<path class="series" stroke="${COLORS.week}" d="M${weekPts.map(([t, v]) => `${f1(x(t))} ${f1(y(v))}`).join('L')}"/>`;
  // today
  const solid = curve.filter((p) => !p.partial);
  const lastSolid = solid[solid.length - 1];
  const partial = curve.filter((p) => p.partial);
  if (solid.length > 1) {
    const d = solid.map((p) => `${f1(x(p.t))} ${f1(y(p.occ))}`).join('L');
    s += `<path class="area" fill="${COLORS.today}" d="M${d}L${f1(x(lastSolid.t))} ${f1(y(0))}L${f1(x(X0))} ${f1(y(0))}z"/>`;
    s += `<path class="series" stroke="${COLORS.today}" d="M${d}"/>`;
  }
  if (partial.length) {
    s += `<path class="series partial" stroke="${COLORS.today}" d="M${[lastSolid, ...partial].map((p) => `${f1(x(p.t))} ${f1(y(p.occ))}`).join('L')}"/>`;
  }
  s += nowLine(x, now, top, bottom);
  const last = curve[curve.length - 1];
  if (curve.length > 1) {
    const lx = x(last.t);
    const ly = y(last.occ);
    s += `<circle class="end" fill="${COLORS.today}" cx="${f1(lx)}" cy="${f1(ly)}" r="5"/>`;
    s += `<text class="end-label" x="${f1(Math.min(W - m.r - 18, lx))}" y="${f1(ly - 12)}" text-anchor="middle">${num(last.occ)}</text>`;
  }
  s += timeAxis(x, y, H);
  s += `<line class="cross" x1="0" x2="0" y1="${top}" y2="${bottom}" visibility="hidden"/>`;
  s += `<rect class="hit" x="${m.l}" y="${top}" width="${W - m.l - m.r}" height="${bottom - top}"/>`;
  s += '</svg>';
  el.innerHTML = s;

  const steps = Array.from({ length: SHOWN + 1 }, (_, i) => X0 + i * BIN);
  const byTime = new Map(curve.map((p) => [p.t, p]));
  el._model = {
    count: steps.length,
    index: (px) => Math.max(0, Math.min(steps.length - 1, Math.round((px - m.l) / ((W - m.l - m.r) / SHOWN)))),
    mark(i) {
      const line = el.querySelector('.cross');
      line.setAttribute('x1', f1(x(steps[i])));
      line.setAttribute('x2', f1(x(steps[i])));
      line.setAttribute('visibility', 'visible');
    },
    unmark() { el.querySelector('.cross')?.setAttribute('visibility', 'hidden'); },
    tip(i) {
      const t = steps[i];
      const p = byTime.get(t);
      const rows = [];
      rows.push(p
        ? { v: num(p.occ), l: p.partial ? tx`hoje, sem uma porta` : tx`hoje`, c: COLORS.today, dash: p.partial }
        : { v: '—', l: t > now ? tx`hoje, ainda não aconteceu` : tx`hoje, à espera de dados`, c: COLORS.today });
      const wv = i === 0 ? 0 : week.occupancy[i - 1];
      rows.push({ v: num(wv), l: tx`sábado passado`, c: COLORS.week });
      return { head: tx`Às ${hm(t)}`, rows };
    },
  };
  return el._model;
}

// Entries above the baseline and exits below it, every 15 minutes, with last Saturday's entries as a grey line.
// Columns past a silent counter are paler: they lack that counter.
export function flowChart(el, { curve, week, now, cut }) {
  const W = el.clientWidth || 640;
  const H = W < 520 ? 260 : 300;
  const m = { l: 46, r: W < 520 ? 8 : 16, t: 22, b: 30 };
  const bins = curve.slice(1);
  const maxV = Math.max(120, ...bins.map((p) => Math.max(p.entries, p.exits)), ...week.entries.slice(0, SHOWN));
  const step = niceStep(maxV, 2);
  const lim = Math.ceil(maxV / step) * step;
  const base = (m.t + H - m.b) / 2;
  const half = (H - m.b - m.t) / 2;
  const yUp = (v) => base - (v / lim) * half;
  const yDown = (v) => base + (v / lim) * half;
  const x = scale(X0, X1, m.l, W - m.r);
  const band = (W - m.l - m.r) / SHOWN;
  const bw = Math.max(2, Math.min(24, band - 2));
  let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${tx`Entradas e saídas por 15 minutos`}">`;
  s += '<g class="grid">';
  for (let v = step; v <= lim; v += step) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(yUp(v))}" y2="${f1(yUp(v))}"/><line x1="${m.l}" x2="${W - m.r}" y1="${f1(yDown(v))}" y2="${f1(yDown(v))}"/>`;
  s += '</g><g class="axis">';
  s += `<text x="${m.l - 8}" y="${f1(base + 4)}" text-anchor="end">0</text>`;
  for (let v = step; v <= lim; v += step) s += `<text x="${m.l - 8}" y="${f1(yUp(v) + 4)}" text-anchor="end">${num(v)}</text><text x="${m.l - 8}" y="${f1(yDown(v) + 4)}" text-anchor="end">${num(v)}</text>`;
  s += '</g>';
  s += waitBand(x, now, cut, m.t, H - m.b, false);
  bins.forEach((p, b) => {
    const cx = x(X0 + b * BIN) + band / 2 - bw / 2;
    const op = p.partial ? ' opacity=".45"' : '';
    s += `<path class="bar" data-i="${b}" fill="${COLORS.today}"${op} d="${column(cx, bw, base - 1, yUp(p.entries))}"/>`;
    s += `<path class="bar" data-i="${b}" fill="${COLORS.second}"${op} d="${column(cx, bw, base + 1, yDown(p.exits))}"/>`;
  });
  const wk = week.entries.slice(0, SHOWN).map((v, b) => `${f1(x(X0 + b * BIN) + band / 2)} ${f1(yUp(v))}`);
  s += `<path class="series" stroke="${COLORS.week}" d="M${wk.join('L')}"/>`;
  s += `<line class="base" x1="${m.l}" x2="${W - m.r}" y1="${base}" y2="${base}"/>`;
  s += `<text class="ref-label" x="${W - m.r}" y="${m.t - 8}" text-anchor="end">${tx`↑ entradas`}</text><text class="ref-label" x="${W - m.r}" y="${H - m.b - 6}" text-anchor="end">${tx`↓ saídas`}</text>`;
  s += nowLine(x, now, m.t, H - m.b).replace(/<text[^>]*>[^<]*<\/text>/, '');
  s += timeAxis(x, null, H);
  s += `<rect class="cross-col" x="0" y="${m.t}" width="${f1(band)}" height="${H - m.b - m.t}" fill="#3a3633" opacity="0" pointer-events="none"/>`;
  s += `<rect class="hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.b - m.t}"/>`;
  s += '</svg>';
  el.innerHTML = s;
  el._model = {
    count: SHOWN,
    index: (px) => Math.max(0, Math.min(SHOWN - 1, Math.floor((px - m.l) / band))),
    mark(i) {
      const col = el.querySelector('.cross-col');
      col.setAttribute('x', f1(x(X0 + i * BIN)));
      col.setAttribute('opacity', '.05');
      el.querySelectorAll('.bar').forEach((b) => b.classList.toggle('on', b.dataset.i === String(i)));
    },
    unmark() {
      el.querySelector('.cross-col')?.setAttribute('opacity', '0');
      el.querySelectorAll('.bar.on').forEach((b) => b.classList.remove('on'));
    },
    tip(i) {
      const p = bins[i];
      const t = X0 + i * BIN;
      const rows = p
        ? [{ v: num(p.entries), l: p.partial ? tx`entradas, sem uma porta` : tx`entradas`, c: COLORS.today }, { v: num(p.exits), l: tx`saídas`, c: COLORS.second }]
        : [{ v: '—', l: t >= now ? tx`ainda não aconteceu` : tx`à espera de dados`, c: COLORS.today }];
      rows.push({ v: num(week.entries[i]), l: tx`entradas, sábado passado`, c: COLORS.week });
      return { head: `${hm(t)}–${hm(t + BIN)}`, rows };
    },
  };
  return el._model;
}

// Bicycles entering every 15 minutes: one series, the peak labelled.
export function bikeChart(el, { bins, now }) {
  const W = el.clientWidth || 600;
  const H = 160;
  const m = { l: 36, r: 8, t: 20, b: 30 };
  const max = Math.max(10, ...bins.map((b) => b.n));
  const step = niceStep(max, 2);
  const lim = Math.ceil(max / step) * step;
  const x = scale(X0, X1, m.l, W - m.r);
  const y = scale(0, lim, H - m.b, m.t);
  const band = (W - m.l - m.r) / SHOWN;
  const bw = Math.max(2, Math.min(24, band - 2));
  const peak = bins.reduce((best, b, i) => (b.n > (bins[best]?.n ?? -1) ? i : best), -1);
  let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${tx`Bicicletas a entrar por 15 minutos`}">`;
  s += '<g class="grid">';
  for (let v = step; v <= lim; v += step) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/>`;
  s += '</g><g class="axis">';
  for (let v = 0; v <= lim; v += step) s += `<text x="${m.l - 6}" y="${f1(y(v) + 4)}" text-anchor="end">${num(v)}</text>`;
  s += '</g>';
  bins.forEach((b, i) => {
    const cx = x(X0 + i * BIN) + band / 2 - bw / 2;
    s += `<path class="bar" data-i="${i}" fill="${COLORS.second}"${b.partial ? ' opacity=".45"' : ''} d="${column(cx, bw, y(0), y(b.n))}"/>`;
  });
  if (peak >= 0 && bins[peak].n > 0) {
    s += `<text class="end-label" x="${f1(x(X0 + peak * BIN) + band / 2)}" y="${f1(y(bins[peak].n) - 6)}" text-anchor="middle">${num(bins[peak].n)}</text>`;
  }
  s += `<line class="base" x1="${m.l}" x2="${W - m.r}" y1="${f1(y(0))}" y2="${f1(y(0))}"/>`;
  s += nowLine(x, now, m.t, H - m.b).replace(/<text[^>]*>[^<]*<\/text>/, '');
  s += timeAxis(x, y, H);
  s += `<rect class="hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.b - m.t}"/>`;
  s += '</svg>';
  el.innerHTML = s;
  el._model = {
    count: SHOWN,
    index: (px) => Math.max(0, Math.min(SHOWN - 1, Math.floor((px - m.l) / band))),
    mark(i) { el.querySelectorAll('.bar').forEach((b) => b.classList.toggle('on', b.dataset.i === String(i))); },
    unmark() { el.querySelectorAll('.bar.on').forEach((b) => b.classList.remove('on')); },
    tip(i) {
      const t = X0 + i * BIN;
      const b = bins[i];
      return { head: `${hm(t)}–${hm(t + BIN)}`, rows: [b ? { v: num(b.n), l: tx`bicicletas a entrar`, c: COLORS.second } : { v: '—', l: t >= now ? tx`ainda não aconteceu` : tx`à espera de dados`, c: COLORS.second }] };
    },
  };
  return el._model;
}

// A small line of a door's entries over the last whole steps, the latest one in green.
export function sparkline(values) {
  if (values.length < 2) return '';
  const W = 96, H = 26;
  const max = Math.max(1, ...values);
  const x = scale(0, values.length - 1, 2, W - 5);
  const y = scale(0, max, H - 3, 4);
  const pts = values.map((v, i) => `${f1(x(i))} ${f1(y(v))}`);
  const l = values.length - 1;
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M${pts.join('L')}" fill="none" stroke="${COLORS.week}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${f1(x(l))}" cy="${f1(y(values[l]))}" r="3.5" fill="${COLORS.today}" stroke="#fff" stroke-width="1.5"/></svg>`;
}

// The plan of the venue, drawn once; update() writes the numbers and lights a door when its data arrives.
const PLAN_DOORS = {
  norte: { x: 200, y: 62, tx: 200, ty: 30, anchor: 'middle' },
  sul: { x: 200, y: 318, tx: 200, ty: 352, anchor: 'middle' },
  bici: { x: 370, y: 190, tx: 388, ty: 186, anchor: 'start' },
};
export function plan(el, doors) {
  let stands = '';
  for (const [x0, x1] of [[50, 182], [218, 350]]) {
    for (const yy of [88, 124, 224, 260]) for (let x = x0; x + 26 <= x1; x += 34) stands += `<rect class="stand" x="${x}" y="${yy}" width="26" height="22" rx="2"/>`;
  }
  let s = `<svg viewBox="0 0 540 372" role="img" aria-label="${tx`Planta do recinto com as três portas e os seus contadores`}">`;
  s += '<path class="wall" d="M185 62H36a6 6 0 0 0-6 6v244a6 6 0 0 0 6 6h149M215 318h149a6 6 0 0 0 6-6V205M370 175V68a6 6 0 0 0-6-6H215"/>';
  s += stands;
  s += `<text class="label" x="200" y="194" text-anchor="middle">${EVENT.place}</text>`;
  for (const d of doors) {
    const p = PLAN_DOORS[d.id];
    s += `<g class="door" data-door="${d.id}"><circle class="ring" cx="${p.x}" cy="${p.y}" r="9"/><circle class="dot" cx="${p.x}" cy="${p.y}" r="8"/>`;
    s += `<text x="${p.tx}" y="${p.ty}" text-anchor="${p.anchor}" font-weight="700">${d.name}</text>`;
    s += `<text class="n" x="${p.tx}" y="${p.ty + 16}" text-anchor="${p.anchor}"></text></g>`;
  }
  s += '</svg>';
  el.innerHTML = s;
  const pulses = {};
  return {
    update(states, late = new Set()) {
      for (const st of states) {
        const g = el.querySelector(`[data-door="${st.door.id}"]`);
        const n = g.querySelector('text.n');
        g.classList.toggle('stale', st.stale);
        g.classList.toggle('late', !st.stale && late.has(st.door.id));
        n.classList.toggle('bad', st.stale);
        n.textContent = st.stale ? tx`sem dados desde ${hm(st.last)}` : late.has(st.door.id) ? tx`atrasada, último dado ${hm(st.last)}` : `↑ ${num(st.in)}  ↓ ${num(st.out)}`;
        if (pulses[st.door.id] !== undefined && pulses[st.door.id] !== st.pulse) {
          g.classList.remove('pulse');
          void g.getBoundingClientRect(); // restart the animation
          g.classList.add('pulse');
        }
        pulses[st.door.id] = st.pulse;
      }
    },
  };
}

// The one tooltip, and the hover and keyboard handling every chart shares. Text goes in with textContent.
const tipEl = () => document.getElementById('tip');
function showTip(content, cx, cy) {
  const tip = tipEl();
  tip.replaceChildren();
  const head = document.createElement('div');
  head.className = 'h';
  head.textContent = content.head;
  tip.append(head);
  for (const r of content.rows) {
    const row = document.createElement('div');
    row.className = 'row';
    const key = document.createElement('i');
    key.style.borderTopColor = r.c;
    if (r.dash) key.className = 'dash';
    const v = document.createElement('span');
    v.className = 'v';
    v.textContent = r.v;
    const l = document.createElement('span');
    l.className = 'l';
    l.textContent = r.l;
    row.append(key, v, l);
    tip.append(row);
  }
  tip.classList.add('on');
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  tip.style.left = `${Math.min(innerWidth - w - 8, Math.max(8, cx + 14))}px`;
  tip.style.top = `${Math.max(8, cy - h - 12)}px`;
}
const hideTip = () => tipEl()?.classList.remove('on');

export function hover(el) {
  if (el._hooked) return;
  el._hooked = true;
  el.tabIndex = 0;
  const at = (i, cx, cy) => {
    const m = el._model;
    if (!m) return;
    el._i = i;
    m.mark(i);
    showTip(m.tip(i), cx, cy);
  };
  el.addEventListener('pointermove', (e) => {
    const svg = el.querySelector('svg');
    if (!svg || !el._model) return;
    const box = svg.getBoundingClientRect();
    el._pointer = { x: e.clientX - box.left, cx: e.clientX, cy: e.clientY };
    at(el._model.index(el._pointer.x), e.clientX, e.clientY);
  });
  el.addEventListener('pointerleave', () => { el._pointer = null; el._i = null; el._model?.unmark(); hideTip(); });
  el.addEventListener('blur', () => { el._i = null; el._model?.unmark(); hideTip(); });
  el.addEventListener('keydown', (e) => {
    const m = el._model;
    if (!m || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = el._i ?? m.count - 1;
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: m.count - 1 }[e.key];
    const box = el.getBoundingClientRect();
    at(Math.max(0, Math.min(m.count - 1, next)), box.left + box.width / 2, box.top + 40);
  });
}

// After a redraw, the hovered step stays hovered.
export function rehover(el) {
  if (!el._model || el._i === null || el._i === undefined) return;
  el._model.mark(el._i);
  if (el._pointer) showTip(el._model.tip(el._i), el._pointer.cx, el._pointer.cy);
}


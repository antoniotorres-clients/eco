// The page: the demo clock, and everything drawn from what the monitor knows at that moment of the fictional day.
import { enter, leave } from './gate.js';
import { START, SPEED, INTERVAL } from './config.js';
import { Monitor, makeDay, lastWeek, EVENT, DOORS, BIN, BINS, MIN, at, binEnd, hm, hms, num, pct } from './sim.js';
import { translatePage, tx } from './i18n.js';
import { COLORS, occupancyChart, flowChart, bikeChart, sparkline, plan, hover, rehover } from './charts.js';

const $ = (s) => document.querySelector(s);
const day = makeDay();
const week = lastWeek();
const START_AT = at(START.h, START.m);

const run = {
  monitor: null,
  clock: START_AT,
  speed: SPEED,
  paused: false,
  interval: INTERVAL,
  seq: -1, // the monitor's seq when the data was last drawn
  minute: -1, // the clock minute when the time-dependent parts were last drawn
  shown: { alerts: -1, feed: -1, sends: -1 },
};
let venue = null;

function reset(t, interval = run.interval) {
  run.interval = interval;
  run.monitor = new Monitor({ interval, day, week });
  run.monitor.advanceTo(t);
  run.clock = t;
  run.seq = -1;
  run.minute = -1;
  run.shown = { alerts: Infinity, feed: Infinity, sends: Infinity }; // nothing flashes after a reset
  draw();
}

// ---- the clock -------------------------------------------------------------------------------------------------
let lastTick = performance.now();
function tick() {
  const nowMs = performance.now();
  const dt = Math.min(1, (nowMs - lastTick) / 1000); // a tab in the background pauses the day instead of jumping
  lastTick = nowMs;
  if (!run.paused) {
    run.clock = Math.min(EVENT.end, run.clock + dt * run.speed);
    if (run.clock >= EVENT.end) setPaused(true, true);
    run.monitor.advanceTo(run.clock);
    draw();
  }
}

function setPaused(paused, ended = false) {
  run.paused = paused;
  const b = $('#pauseBtn');
  b.textContent = ended ? tx`Fim do dia` : paused ? tx`Continuar` : tx`Pausa`;
  b.disabled = ended;
  b.setAttribute('aria-pressed', String(paused));
  $('.clock').classList.toggle('paused', paused);
}

function setSpeed(speed) {
  run.speed = speed;
  document.querySelectorAll('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === speed)));
  if (run.clock < EVENT.end) setPaused(false);
}

// ---- drawing ---------------------------------------------------------------------------------------------------
function draw() {
  const m = run.monitor;
  $('#clock').textContent = `${EVENT.day} ${hms(run.clock)}`;
  const minute = Math.floor(run.clock / MIN);
  const dataChanged = m.seq !== run.seq;
  if (!dataChanged && minute === run.minute) return;
  run.minute = minute;
  drawHero(m);
  drawCharts(m);
  drawDoors(m); // a door turns late with time alone
  if (dataChanged) {
    drawTiles(m);
    drawModes(m);
    drawAlerts(m);
    drawFeed(m);
    run.seq = m.seq;
  }
}

function age(t) {
  const min = Math.max(0, Math.floor((run.clock - t) / MIN));
  return min < 1 ? tx`há menos de 1 min` : tx`há ${num(min)} min`;
}

function drawHero(m) {
  const inside = run.clock < EVENT.open ? 0 : m.occupancy();
  const share = inside / EVENT.capacity;
  const cut = m.cutoffs();
  $('#occNow').textContent = num(inside);
  const stale = m.staleDoors();
  const parts = [tx`${pct(share)} da lotação máxima`];
  const sub = $('#occSub');
  sub.replaceChildren();
  if (run.clock < EVENT.open) parts[0] = tx`Abre às ${hm(EVENT.open)}`;
  else if (run.clock > EVENT.close) parts.push(tx`fechou às ${hm(EVENT.close)}`);
  else parts.push(tx`dados até às ${hm(cut.live)}, ${age(cut.live)}`);
  sub.append(parts.join(' · '));
  for (const s of stale) {
    const b = document.createElement('b');
    b.textContent = tx`${s.door.name} sem dados ${age(s.last)}`;
    sub.append(document.createElement('br'), b);
  }
  meter($('#occMeter'), share, share >= EVENT.crit ? 'crit' : share >= EVENT.warn ? 'warn' : '', tx`${num(inside)} pessoas, ${pct(share)} da lotação máxima de ${num(EVENT.capacity)}`);
  const last = m.arrivals[0];
  $('#fresh').textContent = last ? tx`último envio: ${last.door.name}, às ${hm(last.at)}` : tx`à espera do primeiro envio`;
}

function meter(el, share, state, label) {
  el.querySelector('span').style.width = `${Math.min(100, share * 100)}%`;
  el.classList.toggle('warn', state === 'warn');
  el.classList.toggle('crit', state === 'crit');
  el.setAttribute('aria-label', label);
}

function change(el, value, text) {
  if (el.textContent !== text) {
    el.textContent = text;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }
}

function signed(el, ratio, text) {
  el.className = 'd';
  if (ratio === null || !Number.isFinite(ratio)) { el.textContent = text ?? ''; return; }
  el.classList.add(ratio >= 0 ? 'up' : 'down');
  el.textContent = text;
}

function drawTiles(m) {
  const entries = m.entries();
  const exits = m.exits();
  change($('#kIn'), entries, num(entries));
  change($('#kOut'), exits, num(exits));
  const c = m.comparison();
  const cp = c ? pct(Math.abs(c.pct)) : '';
  signed($('#kInD'), c ? c.pct : null, !c ? tx`Comparação com sábado passado às 10:15` : c.pct >= 0 ? tx`${cp} acima de sábado passado, à mesma hora` : tx`${cp} abaixo de sábado passado, à mesma hora`);
  $('#kOutD').textContent = entries ? tx`${pct(exits / entries)} de quem entrou já saiu` : '';
  const peak = m.peak();
  change($('#kPeak'), peak.occ, num(peak.occ));
  $('#kPeakD').textContent = peak.occ ? tx`às ${hm(peak.t)} · ${pct(peak.occ / EVENT.capacity)} da lotação` : '';
  const pace = m.pace();
  const kPace = $('#kPace');
  if (pace) {
    if (kPace.firstChild?.nodeValue !== num(pace.entries)) {
      kPace.replaceChildren(num(pace.entries));
      const small = document.createElement('small');
      small.textContent = tx`em 15 min`;
      kPace.append(small);
      kPace.classList.remove('flash'); void kPace.offsetWidth; kPace.classList.add('flash');
    }
    const r = pace.before ? pace.entries / pace.before - 1 : null;
    const rp = r === null ? '' : pct(Math.abs(r));
    signed($('#kPaceD'), r, `${hm(pace.t - BIN)}–${hm(pace.t)}${r === null ? '' : r >= 0 ? tx` · ${rp} mais que antes` : tx` · ${rp} menos que antes`}`);
  } else {
    kPace.textContent = '0';
    $('#kPaceD').textContent = tx`Primeiros dados às 10:15`;
  }
}

const charts = {};
function drawCharts(m) {
  const curve = m.curve();
  const cut = m.cutoffs();
  const now = run.clock;
  const occEl = $('#occChart');
  occupancyChart(occEl, { curve, week, now, cut: cut.live });
  rehover(occEl);
  const flowEl = $('#flowChart');
  flowChart(flowEl, { curve, week, now, cut: cut.live });
  rehover(flowEl);
  const bikes = [];
  for (let b = 0; b < BINS && binEnd(b) <= cut.live; b++) bikes.push({ n: m.sum('binBikes', b), partial: binEnd(b) > cut.all });
  const bikeEl = $('#bikeChart');
  bikeChart(bikeEl, { bins: bikes, now });
  rehover(bikeEl);
  charts.curve = curve;
  if (!$('#occTable').hidden) tables();
  const c = m.comparison();
  $('#cmpNote').textContent = c
    ? tx`Até às ${hm(c.t)} entraram ${num(c.now)} pessoas; no sábado passado, à mesma hora, ${num(c.then)} (${c.pct >= 0 ? '+' : '−'}${pct(Math.abs(c.pct))}).`
    : tx`A comparação com sábado passado começa com os primeiros dados.`;
}

// The table twins of the two day charts, for reading every value without hovering.
function tables() {
  const curve = charts.curve ?? [];
  const byT = new Map(curve.map((p) => [p.t, p]));
  let occ = `<table class="ptable"><thead><tr><th>${tx`Hora`}</th><th>${tx`Hoje`}</th><th>${tx`Sábado passado`}</th></tr></thead><tbody>`;
  let flow = `<table class="ptable"><thead><tr><th>${tx`Período`}</th><th>${tx`Entradas`}</th><th>${tx`Saídas`}</th><th>${tx`Entradas, sábado passado`}</th></tr></thead><tbody>`;
  for (let b = 0; b < 42; b++) {
    const p = byT.get(binEnd(b));
    occ += `<tr><td>${hm(binEnd(b))}</td><td>${p ? num(p.occ) + (p.partial ? ' *' : '') : '—'}</td><td>${num(week.occupancy[b])}</td></tr>`;
    flow += `<tr><td>${hm(binEnd(b) - BIN)}–${hm(binEnd(b))}</td><td>${p ? num(p.entries) + (p.partial ? ' *' : '') : '—'}</td><td>${p ? num(p.exits) : '—'}</td><td>${num(week.entries[b])}</td></tr>`;
  }
  const foot = `</tbody></table><p class="note">${tx`* Sem os dados de uma porta que deixou de enviar. — Ainda sem dados.`}</p>`;
  $('#occTable').innerHTML = occ + foot;
  $('#flowTable').innerHTML = flow + foot;
}

function legend(el, items) {
  if (el.childElementCount) return;
  for (const [label, color, kind] of items) {
    const span = document.createElement('span');
    const key = document.createElement('i');
    if (kind) { key.className = kind; key.style.borderTopColor = color; } else key.style.background = color;
    span.append(key, label);
    el.append(span);
  }
}

function drawDoors(m) {
  venue ??= plan($('#plan'), DOORS);
  // Late: past its usual send and the time the data takes to arrive, but not yet long enough to raise the alert.
  const late = new Set(m.doors.filter((st) => !st.stale && st.last !== null && run.clock >= EVENT.open && run.clock - st.last > (run.interval + 5) * MIN).map((st) => st.door.id));
  venue.update(m.doors, late);
  const cut = m.cutoffs();
  let s = `<thead><tr><th>${tx`Porta`}</th><th>${tx`Entradas`}</th><th>${tx`Saídas`}</th><th>${tx`Último dado`}</th><th>${tx`Estado`}</th><th class="spark">${tx`Últimas 3 h`}</th></tr></thead><tbody>`;
  for (const st of m.doors) {
    const state = st.last === null ? `<span class="state wait">${tx`À espera`}</span>`
      : st.stale ? `<span class="state crit">${tx`Sem dados`}</span>`
        : late.has(st.door.id) ? `<span class="state late">${tx`Em atraso`}</span>` : `<span class="state">${tx`A enviar`}</span>`;
    const bins = [];
    for (let b = 0; b < BINS && binEnd(b) <= (st.last ?? EVENT.open); b++) bins.push(st.binIn[b]);
    s += `<tr class="${st.stale ? 'stale' : ''}"><td class="txt"><b>${st.door.name}</b></td><td>${num(st.in)}</td><td>${num(st.out)}</td>`;
    s += `<td>${st.last === null ? '—' : hm(st.last)}</td><td>${state}</td><td class="spark">${sparkline(bins.slice(-12))}</td></tr>`;
  }
  s += `</tbody><tfoot><tr><td class="txt"><b>${tx`Total`}</b></td><td><b>${num(m.entries())}</b></td><td><b>${num(m.exits())}</b></td><td>${hm(cut.all)}</td><td></td><td class="spark"></td></tr></tfoot>`;
  $('#doorTable').innerHTML = s;
}

function drawModes(m) {
  const bikes = m.bikesIn();
  const foot = m.entries() - bikes;
  const total = Math.max(1, foot + bikes);
  const split = $('#modeSplit');
  if (!split.childElementCount) {
    for (const [cls, color] of [['foot', COLORS.today], ['bike', COLORS.second]]) {
      const d = document.createElement('div');
      d.className = cls;
      d.style.background = color;
      split.append(d);
    }
  }
  const [a, b] = split.children;
  a.style.flexGrow = String(foot || 1);
  b.style.flexGrow = String(bikes || 0.0001);
  a.textContent = foot / total >= 0.12 ? pct(foot / total) : '';
  b.textContent = bikes / total >= 0.12 ? pct(bikes / total) : '';
  split.setAttribute('role', 'img');
  split.setAttribute('aria-label', tx`A pé ${num(foot)} (${pct(foot / total)}), de bicicleta ${num(bikes)} (${pct(bikes / total)})`);
  const lg = $('#modeLegend');
  lg.replaceChildren();
  for (const [label, n, color, bike] of [[tx`A pé`, foot, COLORS.today, false], [tx`De bicicleta`, bikes, COLORS.second, true]]) {
    const span = document.createElement('span');
    const key = document.createElement('i');
    key.style.background = color;
    span.append(key, `${label} · ${num(n)}${bike && bikes / total < 0.12 ? ` (${pct(bikes / total)})` : ''}`);
    lg.append(span);
  }
  const peak = m.bikePeak();
  $('#modeNote').textContent = peak
    ? tx`Pico de bicicletas às ${hm(peak.t)}: ${num(peak.n)} em 15 minutos. Ajuda a dimensionar o estacionamento.`
    : tx`Entradas desde a abertura.`;
  const parked = m.bikesParked();
  const share = parked / EVENT.bikeSpaces;
  change($('#parkNow'), parked, num(parked));
  $('#parkOf').textContent = tx`de ${num(EVENT.bikeSpaces)} lugares`;
  meter($('#parkMeter'), share, share >= 0.9 ? 'warn' : '', tx`${num(parked)} bicicletas estacionadas, de ${num(EVENT.bikeSpaces)} lugares`);
  const free = Math.max(0, EVENT.bikeSpaces - parked);
  $('#parkNote').textContent = share >= 0.9
    ? tx`Quase cheio: ${num(free)} lugares livres. Um aviso à entrada evita voltas à procura de lugar.`
    : tx`${num(free)} lugares livres.`;
}

const ICONS = {
  info: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="#6f665d" stroke-width="1.5"/><path d="M8 7v4.5M8 4.6v.1" stroke="#6f665d" stroke-width="1.8" stroke-linecap="round"/></svg>',
  warn: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l7 12.5H1z" fill="#b7791f"/><path d="M8 6v4M8 12v.1" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
  crit: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="2" fill="#c0392b"/><path d="M8 4v5M8 11.6v.1" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
};
const LEVEL = { info: tx`Informação`, warn: tx`Aviso`, crit: tx`Crítico` };

function drawAlerts(m) {
  const list = $('#alerts');
  list.replaceChildren();
  if (!m.alerts.length) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="empty">${tx`Sem alertas. O primeiro aparece na abertura.`}</span>`;
    list.append(li);
  }
  for (const a of m.alerts) {
    const li = document.createElement('li');
    li.className = `${a.level}${a.active ? ' active' : ''}${a.seq > run.shown.alerts ? ' new' : ''}`;
    li.innerHTML = ICONS[a.level];
    const time = document.createElement('time');
    time.textContent = hm(a.t);
    const text = document.createElement('span');
    const lvl = document.createElement('span');
    lvl.className = 'lvl';
    lvl.textContent = a.active ? tx`${LEVEL[a.level]} · ativo` : LEVEL[a.level];
    text.append(lvl, a.text);
    li.append(time, text);
    list.append(li);
  }
  run.shown.alerts = m.seq;
}

function drawFeed(m) {
  const feed = $('#feed');
  feed.replaceChildren();
  const items = m.feed.slice(0, 8);
  if (!items.length) feed.innerHTML = `<li class="empty">${tx`Ainda sem passagens recebidas.`}</li>`;
  for (const p of items) {
    const li = document.createElement('li');
    if (p.seq > run.shown.feed) li.className = 'new';
    const time = document.createElement('time');
    time.textContent = hms(p.t);
    const what = document.createElement('span');
    what.className = 'what';
    const long = document.createElement('span');
    long.className = 'long';
    long.textContent = `${p.door.name}, `;
    const short = document.createElement('span');
    short.className = 'short';
    short.textContent = `${p.door.short} · `;
    what.append(long, short);
    const small = document.createElement('small');
    small.textContent = p.bike ? tx`bicicleta, ${p.speed} km/h` : tx`a pé`;
    what.append(small);
    const dir = document.createElement('span');
    dir.className = `dir ${p.dir}`;
    dir.textContent = p.dir === 'in' ? tx`entrada` : tx`saída`;
    li.append(time, what, dir);
    feed.append(li);
  }
  run.shown.feed = m.seq;
  const sends = $('#sends');
  sends.replaceChildren();
  if (!m.arrivals.length) sends.innerHTML = `<li class="empty">${tx`Ainda nenhum contador enviou dados.`}</li>`;
  for (const a of m.arrivals.slice(0, 7)) {
    const li = document.createElement('li');
    if (a.seq > run.shown.sends) li.className = 'new';
    const time = document.createElement('time');
    time.textContent = hm(a.at);
    const span = document.createElement('span');
    span.textContent = a.door.name;
    const small = document.createElement('small');
    const late = a.from !== null && a.until - a.from > run.interval * MIN + MIN;
    const text = a.from === null || a.from < EVENT.open ? tx`${num(a.count)} passagens, desde a abertura às ${hm(a.until)}` : tx`${num(a.count)} passagens, das ${hm(a.from)} às ${hm(a.until)}`;
    small.textContent = late ? tx`${text}, com o atraso` : text;
    span.append(small);
    li.append(time, span);
    sends.append(li);
  }
  run.shown.sends = m.seq;
}

// ---- controls and start ----------------------------------------------------------------------------------------
function wire() {
  $('#leaveBtn').addEventListener('click', leave);
  $('#pauseBtn').addEventListener('click', () => setPaused(!run.paused));
  document.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => setSpeed(Number(b.dataset.speed))));
  $('#interval').addEventListener('change', (e) => reset(run.clock, Number(e.target.value)));
  $('#restartBtn').addEventListener('click', () => {
    reset(EVENT.open - MIN);
    setPaused(false);
  });
  document.querySelectorAll('.tvbtn').forEach((b) => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    b.textContent = open ? tx`Gráfico` : tx`Tabela`;
    const t = document.getElementById(b.dataset.table);
    t.hidden = !open;
    t.previousElementSibling.hidden = open;
    t.previousElementSibling.previousElementSibling.hidden = open;
    if (open) tables();
  }));
  for (const id of ['#occChart', '#flowChart', '#bikeChart']) hover($(id));
  legend($('#occLegend'), [[tx`Hoje`, COLORS.today, 'line'], [tx`Hoje, sem uma porta`, COLORS.today, 'dash'], [tx`Sábado passado`, COLORS.week, 'line']]);
  legend($('#flowLegend'), [[tx`Entradas`, COLORS.today], [tx`Saídas`, COLORS.second], [tx`Entradas de sábado passado`, COLORS.week, 'line']]);
  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return;
    width = innerWidth;
    run.minute = -1;
    run.seq = -1;
    draw();
  });
  // the section in view is marked in the section bar
  const links = [...document.querySelectorAll('nav.areas a')];
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => (a.getAttribute('href') === `#${e.target.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    }
  }, { rootMargin: '-40% 0px -55% 0px' });
  document.querySelectorAll('main > section.block').forEach((s) => seen.observe(s));
}

// The demo's visit (visit.js) talks about the day at 17:05, when the afternoon's alerts are on the list and Porta Sul
// has sent nothing since 16:09. It holds the clock there, with the default send interval, and lets it run at the end.
const VISIT_AT = at(17, 5);
const visitClock = {
  stop() {
    $('#interval').value = String(INTERVAL);
    setSpeed(SPEED);
    reset(VISIT_AT, INTERVAL);
    setPaused(true);
  },
  run() {
    lastTick = performance.now();
    setPaused(false);
  },
};

translatePage(); // before the splash shows
enter((gone, demo) => {
  wire();
  setSpeed(SPEED);
  reset(START_AT);
  setPaused(true);
  if (demo) import('./visit.js').then((v) => v.prepareDemo(gone, visitClock));
  gone.then(() => {
    lastTick = performance.now();
    if (!demo) setPaused(false);
    setInterval(tick, 250);
  });
});

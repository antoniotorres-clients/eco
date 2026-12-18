// The fictional fair day behind the demo, and what a monitoring server would know of it minute by minute.
//
// makeDay() draws the visitors of one Saturday and the passages they leave at the three counters. Monitor replays that
// day the way the real panel would see it through the Eco-Visio API: each counter sends its data every few minutes,
// the data shows up shortly after, and everything on the page (occupancy, curves, alerts) is computed only from what
// has arrived. Pure and seeded, with no DOM, so the page, the tests and every visit see the same day.
// Nothing here is real data: the fair, the doors and every number are fictional.

import { LOCALE, tx } from './i18n.js';

export const MIN = 60; // seconds
export const at = (h, m = 0) => (h * 60 + m) * MIN; // clock time, in seconds since midnight
export const BIN = 15 * MIN; // the API's finest aggregation (PT15M)

export const EVENT = {
  name: tx`Feira de Primavera`,
  place: tx`Pavilhão 2`,
  day: tx`Sábado`,
  open: at(10),
  close: at(20),
  end: at(20, 45), // the replay stops here, once the closing check is done
  capacity: 2000,
  warn: 0.7,
  crit: 0.9,
  bikeSpaces: 200,
  latency: 2 * MIN, // from a counter's send to the page: Eco-Visio, then our poll every minute
};

// The counters. `bikes` is the share of arrivals by bicycle at that door; bicycles enter and leave only through the
// bicycle access. Only the counters with `timestamped` send individual passages. Porta Sul stops sending for an hour
// in the afternoon and then sends what it kept, as counters do.
export const DOORS = [
  { id: 'norte', name: tx`Porta Norte`, short: tx`Norte`, share: 0.55, bikes: 0, timestamped: true, offset: 0 },
  { id: 'sul', name: tx`Porta Sul`, short: tx`Sul`, share: 0.28, bikes: 0, timestamped: false, offset: 9, outage: [at(16, 10), at(17, 20)] },
  { id: 'bici', name: tx`Acesso de bicicletas`, short: tx`Bicicletas`, share: 0.17, bikes: 0.62, timestamped: true, offset: 4 },
];

export const INTERVALS = [5, 15, 60]; // minutes between two sends of a counter, the scenarios of the demo
export const BINS = Math.ceil((EVENT.end - EVENT.open) / BIN);
export const binOf = (t) => Math.floor((t - EVENT.open) / BIN);
export const binEnd = (b) => EVENT.open + (b + 1) * BIN;

// mulberry32: small, fast and the same in every browser.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const normal = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

function poisson(r, mean) {
  const limit = Math.exp(-mean);
  let k = 0;
  for (let p = r(); p > limit; p *= r()) k++;
  return k;
}

// People arriving per minute at a clock time in hours: a queue at the opening, a busy late morning, a dip at lunch and
// the afternoon peak. No one enters in the last quarter of an hour.
export function arrivalRate(h) {
  if (h < 10 || h >= 19.75) return 0;
  const g = (mu, s) => Math.exp(-(((h - mu) / s) ** 2));
  return 4 + 16 * g(10.1, 0.25) + 12 * g(11.6, 1.0) + 16.5 * g(15.8, 1.3) - 3 * g(13.4, 0.5) - 3.5 * g(19.5, 0.45);
}

function pick(r, items, weight) {
  let x = r() * items.reduce((s, i) => s + weight(i), 0);
  for (const item of items) if ((x -= weight(item)) < 0) return item;
  return items[items.length - 1];
}

// One day of passages per door, sorted by time: { t, dir: 'in' | 'out', bike, speed }. A counter misses a few
// passages, slightly more on the way out, so the count drifts a little and the closing check has something to find.
export function makeDay({ seed = 20261214, amp = 1, outages = true } = {}) {
  const r = rng(seed);
  const passages = Object.fromEntries(DOORS.map((d) => [d.id, []]));
  const add = (door, p) => passages[door.id].push(p);
  const bikeDoor = DOORS.find((d) => d.bikes > 0);
  let visitors = 0;
  for (let t0 = EVENT.open; t0 < EVENT.close; t0 += MIN) {
    const n = poisson(r, amp * arrivalRate(t0 / 3600));
    for (let i = 0; i < n; i++) {
      visitors++;
      const tin = t0 + Math.floor(r() * MIN);
      const door = pick(r, DOORS, (d) => d.share);
      const bike = r() < door.bikes;
      const dwell = Math.min(300, Math.max(8, Math.exp(Math.log(80) + 0.5 * normal(r)))) * MIN;
      let tout = tin + Math.round(dwell);
      if (tout > EVENT.close) tout = EVENT.close + Math.floor(r() * 12 * MIN);
      const exitDoor = bike ? bikeDoor : r() < 0.75 ? door : pick(r, DOORS, (d) => d.share * (1 - d.bikes));
      const speed = bike ? Math.round(Math.min(26, Math.max(6, 13 + 3 * normal(r)))) : null;
      const speedOut = bike ? Math.round(Math.min(26, Math.max(6, 14 + 3 * normal(r)))) : null;
      if (r() < 0.996) add(door, { t: tin, dir: 'in', bike, speed });
      if (r() < 0.99) add(exitDoor, { t: tout, dir: 'out', bike, speed: speedOut });
    }
  }
  for (const list of Object.values(passages)) list.sort((a, b) => a.t - b.t);
  return { passages, visitors, outages };
}

// When each counter sends: every `interval` minutes at its own offset, all day long, except during an outage. A send
// carries every passage up to its own time.
export function sendTimes(door, interval, outages = true) {
  const times = [];
  const step = interval * MIN;
  const first = Math.ceil((EVENT.open - door.offset * MIN) / step) * step + door.offset * MIN;
  for (let t = first; t <= EVENT.end; t += step) {
    if (outages && door.outage && t >= door.outage[0] && t <= door.outage[1]) continue;
    times.push(t);
  }
  return times;
}

// The same Saturday a week before, for comparisons: entries and occupancy per 15 minutes, complete.
export function lastWeek() {
  const day = makeDay({ seed: 20261207, amp: 0.89, outages: false });
  const entries = new Array(BINS).fill(0);
  const exits = new Array(BINS).fill(0);
  for (const list of Object.values(day.passages)) {
    for (const p of list) {
      const b = binOf(p.t);
      if (b < 0 || b >= BINS) continue;
      if (p.dir === 'in') entries[b]++; else exits[b]++;
    }
  }
  const occupancy = [];
  let inside = 0;
  for (let b = 0; b < BINS; b++) occupancy.push((inside += entries[b] - exits[b]));
  const cumulative = [];
  entries.reduce((s, n) => (cumulative.push(s + n), s + n), 0);
  // Entries before a clock time, read from the bins (the API gives last week in 15-minute steps too).
  const entriesBefore = (t) => {
    const b = binOf(t);
    if (b <= 0) return 0;
    return cumulative[Math.min(b, BINS) - 1];
  };
  return { entries, exits, occupancy, entriesBefore };
}

// What the server knows at a moment of the day, built only from the sends that have arrived.
export class Monitor {
  constructor({ interval = 15, day = makeDay(), week = lastWeek() } = {}) {
    this.interval = interval;
    this.day = day;
    this.week = week;
    this.now = EVENT.open - 30 * MIN;
    this.staleAfter = (interval + 30) * MIN;
    this.doors = DOORS.map((door) => ({
      door,
      list: day.passages[door.id],
      next: 0,
      sends: sendTimes(door, interval, day.outages),
      sent: 0,
      last: null, // time up to which this counter's data has arrived
      stale: false,
      in: 0, out: 0, bikesIn: 0, bikesOut: 0,
      binIn: new Array(BINS).fill(0),
      binOut: new Array(BINS).fill(0),
      binBikes: new Array(BINS).fill(0),
      pulse: 0, // how many sends have arrived, so the page can flash the door
    }));
    this.feed = []; // latest individual passages that arrived, newest first
    this.arrivals = []; // latest sends that arrived, newest first
    this.alerts = []; // newest first
    this.seq = 0; // grows with every arrival, for the page to know what is new
    this.flags = { warn: false, crit: false, bikes: false, comparedSign: 0, closed: false, opened: false };
    this.checked = this.now;
  }

  // Replays the day up to `t`, in order: sends that arrive, then the checks of each minute.
  advanceTo(t) {
    const target = Math.min(t, EVENT.end);
    while (true) {
      const next = this.nextArrival();
      const minute = this.checked + MIN;
      const step = Math.min(next?.at ?? Infinity, minute);
      if (step > target) break;
      this.now = step;
      if (next && next.at === step) this.receive(next.state);
      else { this.checked = minute; this.check(); }
    }
    this.now = target;
  }

  nextArrival() {
    let best = null;
    for (const state of this.doors) {
      const send = state.sends[state.sent];
      if (send === undefined) continue;
      const arrival = send + EVENT.latency;
      if (!best || arrival < best.at) best = { at: arrival, state };
    }
    return best;
  }

  receive(state) {
    const until = state.sends[state.sent++];
    const fresh = [];
    let count = 0;
    while (state.next < state.list.length && state.list[state.next].t <= until) {
      const p = state.list[state.next++];
      const b = binOf(p.t);
      if (p.dir === 'in') { state.in++; if (p.bike) state.bikesIn++; } else { state.out++; if (p.bike) state.bikesOut++; }
      if (b >= 0 && b < BINS) {
        if (p.dir === 'in') { state.binIn[b]++; if (p.bike) state.binBikes[b]++; } else state.binOut[b]++;
      }
      if (state.door.timestamped) fresh.push({ ...p, door: state.door });
      count++;
    }
    const was = state.last;
    state.last = until;
    state.pulse++;
    this.seq++;
    if (state.stale) {
      state.stale = false;
      this.alert('info', tx`${state.door.name} voltou a enviar. Chegaram os dados em falta, das ${hm(was)} às ${hm(until)}.`, { door: state.door.id });
      const open = this.alerts.find((a) => a.door === state.door.id && a.active);
      if (open) open.active = false;
    }
    if (fresh.length) {
      for (const p of fresh) p.seq = this.seq;
      this.feed = [...fresh.reverse(), ...this.feed].sort((a, b) => b.t - a.t).slice(0, 40);
    }
    this.arrivals.unshift({ at: this.now, door: state.door, from: was, until, count, seq: this.seq });
    this.arrivals.length = Math.min(this.arrivals.length, 8);
  }

  alert(level, text, extra = {}) {
    this.alerts.unshift({ t: this.now, level, text, seq: ++this.seq, ...extra });
  }

  check() {
    const t = this.now;
    const f = this.flags;
    if (!f.opened && t >= EVENT.open) {
      f.opened = true;
      this.alert('info', tx`Abertura: contagem posta a zero.`);
    }
    for (const state of this.doors) {
      if (state.stale || state.last === null || t < EVENT.open) continue;
      if (t - state.last > this.staleAfter) {
        state.stale = true;
        this.alert('crit', tx`${state.door.name} sem dados desde as ${hm(state.last)}. A lotação pode não estar certa.`, { door: state.door.id, active: true });
      }
    }
    const inside = this.occupancy();
    const { capacity, warn, crit } = EVENT;
    if (!f.warn && inside >= warn * capacity) {
      f.warn = true;
      this.alert('warn', tx`Lotação passou os ${pct(warn)} (${num(inside)} pessoas).`);
    } else if (f.warn && inside < (warn - 0.05) * capacity) f.warn = false;
    if (!f.crit && inside >= crit * capacity) {
      f.crit = true;
      this.alert('crit', tx`Lotação passou os ${pct(crit)} (${num(inside)} pessoas). Considerar limitar entradas.`);
    } else if (f.crit && inside < (crit - 0.05) * capacity) f.crit = false;
    const parked = this.bikesParked();
    if (!f.bikes && parked >= 0.9 * EVENT.bikeSpaces) {
      f.bikes = true;
      this.alert('warn', tx`Estacionamento de bicicletas quase cheio: ${num(parked)} de ${num(EVENT.bikeSpaces)} lugares.`);
    } else if (f.bikes && parked < 0.8 * EVENT.bikeSpaces) f.bikes = false;
    // On the hour: entries so far against last Saturday at the same time, said again only when the sign changes.
    if (t % 3600 === 0 && t > EVENT.open && t <= EVENT.close) {
      const c = this.comparison();
      const sign = c && Math.abs(c.pct) >= 0.1 ? Math.sign(c.pct) : 0;
      if (sign && sign !== f.comparedSign) {
        const p = pct(Math.abs(c.pct));
        this.alert('info', sign > 0 ? tx`Entradas ${p} acima de sábado passado à mesma hora.` : tx`Entradas ${p} abaixo de sábado passado à mesma hora.`);
      }
      if (sign) f.comparedSign = sign;
    }
    // After closing, once every counter has sent past it: whoever is still counted inside is the drift of the day.
    if (!f.closed && t >= EVENT.close + 30 * MIN && this.doors.every((s) => s.last !== null && s.last >= EVENT.close + 15 * MIN)) {
      f.closed = true;
      const left = inside;
      const share = left / Math.max(1, this.entries());
      this.alert(share <= 0.02 ? 'info' : 'warn', tx`Fecho: ficaram ${num(left)} pessoas por explicar (${pct(share, 1)} das entradas). ${share <= 0.02 ? tx`Dentro do normal.` : tx`Acima de 2%: verificar os contadores.`}`);
    }
  }

  entries() { return this.doors.reduce((s, d) => s + d.in, 0); }
  exits() { return this.doors.reduce((s, d) => s + d.out, 0); }
  occupancy() { return this.entries() - this.exits(); }
  bikesIn() { return this.doors.reduce((s, d) => s + d.bikesIn, 0); }
  bikesParked() { return Math.max(0, this.doors.reduce((s, d) => s + d.bikesIn - d.bikesOut, 0)); }
  staleDoors() { return this.doors.filter((d) => d.stale); }

  // Up to when the data is whole: across every counter, and across the counters that still send.
  cutoffs() {
    const lasts = (states) => states.map((s) => s.last ?? EVENT.open);
    const sending = this.doors.filter((s) => !s.stale);
    const all = Math.max(EVENT.open, Math.min(...lasts(this.doors)));
    const live = Math.max(EVENT.open, Math.min(...lasts(sending.length ? sending : this.doors)));
    const newest = Math.max(...lasts(this.doors));
    return { all, live, newest };
  }

  // Occupancy at the end of each 15 minutes, from the opening up to where the sending counters are whole. A point
  // past the last data of a silent counter is `partial`: it lacks that counter and will change when it sends.
  curve() {
    const { all, live } = this.cutoffs();
    const points = [{ t: EVENT.open, occ: 0, partial: false }];
    let inside = 0;
    for (let b = 0; b < BINS && binEnd(b) <= live; b++) {
      inside += this.doors.reduce((s, d) => s + d.binIn[b] - d.binOut[b], 0);
      points.push({ t: binEnd(b), occ: inside, partial: binEnd(b) > all, entries: this.sum('binIn', b), exits: this.sum('binOut', b) });
    }
    return points;
  }

  sum(key, b) { return this.doors.reduce((s, d) => s + d[key][b], 0); }

  // The highest occupancy so far: at the end of each 15 minutes, or right now if that is higher.
  peak() {
    const current = { t: Math.min(this.now, this.cutoffs().newest), occ: this.occupancy() };
    return [...this.curve(), current].reduce((best, p) => (p.occ > best.occ ? p : best), { t: EVENT.open, occ: 0 });
  }

  // Entries in the last whole 15 minutes, and in the 15 minutes before.
  pace() {
    const points = this.curve().slice(1);
    const last = points[points.length - 1];
    const before = points[points.length - 2];
    return last ? { t: last.t, entries: last.entries, before: before?.entries ?? null, partial: last.partial } : null;
  }

  // Entries up to where the data is whole, against last Saturday up to the same time.
  comparison() {
    const { live } = this.cutoffs();
    const b = binOf(live);
    if (b <= 0) return null;
    let now = 0;
    for (let i = 0; i < b; i++) now += this.sum('binIn', i);
    const then = this.week.entriesBefore(live);
    return then ? { now, then, pct: now / then - 1, t: live } : null;
  }

  bikePeak() {
    let best = { b: -1, n: 0 };
    for (let b = 0; b < BINS; b++) {
      const n = this.sum('binBikes', b);
      if (n > best.n && binEnd(b) <= this.cutoffs().all) best = { b, n };
    }
    return best.b < 0 ? null : { t: EVENT.open + best.b * BIN, n: best.n };
  }
}

// Formats shared with the page, in its language (pt-PT: "1 284", "16:57", "64%"; en-GB: "1,284", "16:57", "64%").
const grouped = new Intl.NumberFormat(LOCALE, { useGrouping: 'always', maximumFractionDigits: 0 });
export const num = (n) => grouped.format(n);
export const pct = (x, digits = 0) => `${new Intl.NumberFormat(LOCALE, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(x * 100)}%`;
const two = (n) => String(n).padStart(2, '0');
export const hm = (t) => (t === null || t === undefined ? '--:--' : `${two(Math.floor(t / 3600) % 24)}:${two(Math.floor(t / 60) % 60)}`);
export const hms = (t) => `${hm(t)}:${two(Math.floor(t) % 60)}`;

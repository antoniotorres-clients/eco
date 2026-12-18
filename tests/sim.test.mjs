// The fictional day must hold together: what the page shows is only what has arrived, the numbers add up, and the
// story the demo tells (alerts, the silent door, the closing check) happens at the expected moments.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Monitor, makeDay, lastWeek, sendTimes, EVENT, DOORS, at, hm } from '../site/js/sim.js';

const day = makeDay();
const week = lastWeek();
const monitorAt = (t, interval = 15) => {
  const m = new Monitor({ interval, day, week });
  m.advanceTo(t);
  return m;
};

test('the same seed gives the same day', () => {
  const again = makeDay();
  for (const d of DOORS) assert.equal(again.passages[d.id].length, day.passages[d.id].length);
  assert.deepEqual(again.passages.norte.slice(0, 5), day.passages.norte.slice(0, 5));
});

test('totals add up across doors, modes and bins', () => {
  const m = monitorAt(at(17, 30));
  const doorsIn = m.doors.reduce((s, d) => s + d.in, 0);
  assert.equal(m.entries(), doorsIn);
  const binsIn = m.doors.reduce((s, d) => s + d.binIn.reduce((a, b) => a + b, 0), 0);
  assert.equal(binsIn, m.entries());
  assert.ok(m.bikesIn() > 0 && m.bikesIn() < m.entries());
  assert.equal(m.occupancy(), m.entries() - m.exits());
});

test('only data that has arrived is counted', () => {
  const m = monitorAt(at(16, 30));
  for (const st of m.doors) {
    const sent = st.list.filter((p) => p.t <= st.last).length;
    assert.equal(st.in + st.out, sent, st.door.id);
    assert.ok(st.last <= m.now - EVENT.latency);
  }
});

test('occupancy never goes below zero and ends close to zero', () => {
  const m = monitorAt(EVENT.end);
  for (const p of m.curve()) assert.ok(p.occ >= 0, `${hm(p.t)}: ${p.occ}`);
  const left = m.occupancy();
  assert.ok(left > 0 && left / m.entries() < 0.02, `left ${left}`);
});

test('Porta Sul goes silent at 16:09 and sends the missing data later', () => {
  const sul = DOORS.find((d) => d.id === 'sul');
  const during = monitorAt(at(17, 0));
  const st = during.doors.find((d) => d.door.id === 'sul');
  assert.equal(st.last, at(16, 9));
  assert.ok(st.stale);
  assert.ok(during.alerts.some((a) => a.level === 'crit' && a.active && a.door === 'sul'));
  const after = monitorAt(at(17, 30));
  assert.ok(!after.doors.find((d) => d.door.id === 'sul').stale);
  assert.ok(after.alerts.some((a) => a.door === 'sul' && a.level === 'info'));
  assert.ok(sendTimes(sul, 15).every((t) => t < sul.outage[0] || t > sul.outage[1]));
});

test('the day tells its story: opening, 70%, bicycles, closing check', () => {
  const m = monitorAt(EVENT.end);
  const texts = m.alerts.map((a) => a.text);
  assert.ok(texts.some((t) => t.startsWith('Abertura')));
  assert.ok(texts.some((t) => t.startsWith('Lotação passou os 70%')));
  assert.ok(!texts.some((t) => t.startsWith('Lotação passou os 90%')), 'the demo day stays under 90%');
  assert.ok(texts.some((t) => t.startsWith('Estacionamento de bicicletas')));
  assert.ok(texts.some((t) => t.startsWith('Fecho')));
});

test('a slower send interval knows less at the same moment', () => {
  const fast = monitorAt(at(16, 0), 5);
  const slow = monitorAt(at(16, 0), 60);
  assert.ok(fast.cutoffs().live > slow.cutoffs().live);
  assert.ok(fast.curve().length > slow.curve().length);
});

test('the peak is never below the current occupancy', () => {
  for (const t of [at(12), at(16, 57), at(18)]) {
    const m = monitorAt(t);
    assert.ok(m.peak().occ >= m.occupancy());
  }
});

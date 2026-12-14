import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atLocalTime, dayBounds, displayTime, localFields, recentBounds } from '../src/utils/datetime.js';
import { groupValue, groups, validate } from '../src/utils/validation.js';
import { createDemoStore } from '../src/services/demo.js';
import { createSessionStorage } from '../src/services/session-storage.js';

const form = { date: '2026-12-13', time: '22:30' };

function fakeStorage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}

test('session storage preserves an existing remembered login and clears it on sign out', () => {
  const key = 'sb-test-auth-token';
  const token = { access_token: 'remembered-token' };
  const tab = { localStorage: fakeStorage(), sessionStorage: fakeStorage() };
  tab.localStorage.setItem(key, JSON.stringify(token));
  const sessions = createSessionStorage(key, tab);
  assert.equal(sessions.ownsEvent(token), true);
  sessions.storage.removeItem(key);
  assert.equal(tab.localStorage.getItem(key), null);
  assert.equal(sessions.ownsEvent(null), true);
});

test('tab-only sign-in survives refresh, rejects other tabs and stays out of local storage', () => {
  const key = 'sb-test-auth-token';
  const token = { access_token: 'tab-token' };
  const tab = { localStorage: fakeStorage(), sessionStorage: fakeStorage() };
  const sessions = createSessionStorage(key, tab);
  const restore = sessions.choose(false);
  assert.equal(sessions.storage.getItem(key), null);
  restore();
  sessions.choose(false);
  sessions.storage.setItem(key, JSON.stringify(token));
  assert.equal(tab.localStorage.getItem(key), null);
  const reloaded = createSessionStorage(key, tab);
  const newTab = createSessionStorage(key, { ...tab, sessionStorage: fakeStorage() });
  assert.equal(reloaded.ownsEvent(token), true);
  assert.equal(reloaded.ownsEvent(null), false);
  assert.equal(newTab.ownsEvent(token), false);
  reloaded.storage.removeItem(key);
  assert.equal(tab.sessionStorage.getItem(key), null);
});

test('switching auth storage replaces stale sessions in either direction', () => {
  const key = 'sb-test-auth-token';
  for (const remember of [true, false]) {
    const tab = { localStorage: fakeStorage(), sessionStorage: fakeStorage() };
    const old = remember ? tab.sessionStorage : tab.localStorage;
    old.setItem(key, JSON.stringify({ access_token: 'old-token' }));
    const sessions = createSessionStorage(key, tab);
    sessions.choose(remember)(false);
    assert.notEqual(old.getItem(key), null);
    const finish = sessions.choose(remember);
    sessions.storage.setItem(key, JSON.stringify({ access_token: 'new-token' }));
    finish(true);
    assert.equal(old.getItem(key), null);
    assert.equal(createSessionStorage(key, tab).ownsEvent({ access_token: 'new-token' }), true);
    sessions.clear();
    assert.equal(createSessionStorage(key, tab).storage.getItem(key), null);
  }
});

test('Manila date rolls over at 16:00 UTC', () => {
  assert.deepEqual(localFields('2026-12-13T16:05:00Z'), { date: '2026-12-14', time: '00:05' });
  assert.equal(atLocalTime('2026-12-14', '00:05'), '2026-12-13T16:05:00.000Z');
  assert.equal(displayTime('2026-12-13T02:30:00Z'), '10:30 AM');
});

test('validates dates and times before conversion', () => {
  for (const value of ['2025-02-29', '2026-04-31', '', '0000-01-01']) assert.equal(atLocalTime(value, '08:00'), null);
  for (const value of ['24:00', '10:60', '5:00', '']) assert.equal(atLocalTime('2026-12-13', value), null);
  assert.ok(atLocalTime('2028-02-29', '00:00'));
});

test('date filters use local midnight and exclusive upper bounds', () => {
  assert.deepEqual(dayBounds('2026-12-13'), { from: '2026-12-12T16:00:00.000Z', to: '2026-12-13T16:00:00.000Z' });
  assert.deepEqual(recentBounds(7, new Date('2026-12-13T16:05:00Z')),
    { from: '2026-12-07T16:00:00.000Z', to: '2026-12-14T16:00:00.000Z' });
  assert.deepEqual(dayBounds(''), {});
});

test('requires a date, a time and one reading', () => {
  assert.ok(validate({}).errors.date);
  assert.ok(validate({ date: form.date }).errors.time);
  assert.ok(validate(form).errors.form);
});

test('accepts decimal measurements and preserves blank or zero readings', () => {
  const { record, errors } = validate({ ...form, temperature: '37,4', oxygen_saturation: '98.25', pulse_rate: '0' });
  assert.deepEqual(errors, {});
  assert.equal(record.temperature, 37.4);
  assert.equal(record.oxygen_saturation, 98.25);
  assert.equal(record.pulse_rate, 0);
  assert.equal(record.blood_glucose, null);
  assert.equal(groupValue(record, groups[2]), '0 bpm');
  assert.equal(groupValue(record, groups[5]), '—');
});

test('requires paired blood pressure and preserves unusual positive readings', () => {
  assert.ok(validate({ ...form, systolic: '180' }).errors.diastolic);
  assert.ok(validate({ ...form, diastolic: '100' }).errors.systolic);
  const { record, errors } = validate({ ...form, systolic: '180', diastolic: '100' });
  assert.deepEqual(errors, {});
  assert.equal(groupValue(record, groups[0]), '180/100 mmHg');
});

test('rejects out-of-bounds and malformed measurements without truncation', () => {
  const examples = { oxygen_saturation: '100.01', pulse_rate: '1e3', temperature: '36.52',
    respiratory_rate: '-1', blood_glucose: '100000', systolic: '0', diastolic: '80.5' };
  const { errors } = validate({ ...form, ...examples });
  assert.deepEqual(Object.keys(errors).sort(), Object.keys(examples).sort());
});

test('demo supports isolated in-memory CRUD, filtering, paging and sorted trends', async () => {
  const store = createDemoStore();
  const old = await store.list();
  assert.equal(old.rows.length, 15);
  assert.equal(old.total, 18);
  assert.equal((await store.list({}, 15)).rows.length, 3);
  const { record } = validate({ ...form, date: '2099-05-10', blood_glucose: '95.25' });
  await store.save('test', record);
  await store.save('test', record);
  assert.equal((await store.list()).total, 19);
  assert.equal((await store.list()).rows[0].id, 'test');
  await store.update('test', { ...record, blood_glucose: 99.2 });
  const filtered = await store.trend(dayBounds('2099-05-10'));
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].blood_glucose, 99.2);
  const trend = await store.trend();
  assert.equal(trend.at(-1).id, 'test');
  assert.ok(trend.every((row, i) => !i || row.recorded_at >= trend[i - 1].recorded_at));
  assert.equal((await createDemoStore().list()).total, 18);
  await store.remove('test');
  assert.equal((await store.list()).total, 18);
});

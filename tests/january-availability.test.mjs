import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { availabilityState, ageOnDate, eligibleForClass, programmeMatches, MAX_SNAPSHOT_AGE_MS } from '../january-availability.mjs';
const now = Date.parse('2026-12-11T16:00:00Z');
const checkedAt = '2026-12-11T15:00:00Z';

test('unknown availability cannot become a scarcity claim', () => {
  for (const remaining of [null, undefined, '3', -1, 1.5]) assert.equal(availabilityState({ remaining, checkedAt }, now).kind, 'unknown');
  assert.equal(availabilityState({ remaining: 3 }, now).kind, 'unknown');
});
test('owner-confirmed remaining counts are shown exactly', () => {
  assert.equal(availabilityState({ remaining: 1, checkedAt }, now).label, '1 place left');
  assert.equal(availabilityState({ remaining: 3, checkedAt }, now).kind, 'last');
  assert.equal(availabilityState({ remaining: 7, checkedAt }, now).label, '7 places left');
  assert.equal(availabilityState({ remaining: 7, checkedAt }, now).kind, 'available');
});
test('zero means full and offers waiting-list enquiries', () => {
  const result = availabilityState({ remaining: 0, checkedAt }, now);
  assert.equal(result.kind, 'full'); assert.equal(result.cta, 'Join the waiting list');
});
test('stale, future, malformed and impossible capacity snapshots are not displayed', () => {
  for (const item of [
    { remaining: 2, checkedAt: new Date(now - MAX_SNAPSHOT_AGE_MS - 1).toISOString() },
    { remaining: 2, checkedAt: new Date(now + 1).toISOString() },
    { remaining: 2, checkedAt: 'not a date' },
    { remaining: 9, checkedAt, capacity: 8 }
  ]) assert.equal(availabilityState(item, now).kind, 'unknown');
});
test('age is calculated at January intake, including birthdays and invalid dates', () => {
  assert.equal(ageOnDate('2020-01-01'), 7); assert.equal(ageOnDate('2020-01-02'), 6);
  assert.equal(ageOnDate('2020-12-31'), 6); assert.equal(ageOnDate('2024-02-30'), null);
  assert.equal(ageOnDate('2028-01-01'), null); assert.equal(ageOnDate(''), null);
});
test('a five-year-old requires Family rather than independent Junior Taekwondo', () => {
  const family = { programme: 'family', minAge: 5, maxAge: null };
  assert.equal(eligibleForClass(family, 'family', '2021-06-01'), true);
  assert.equal(eligibleForClass(family, 'junior', '2021-06-01'), false);
  assert.equal(eligibleForClass(family, 'junior', '2020-06-01'), true);
});
test('Ninja age groups and Spectrum are separate class choices', () => {
  const basic = { programme: 'ninja', minAge: 5, maxAge: 6 };
  const spectrum = { programme: 'spectrum', minAge: 7, maxAge: 14 };
  assert.equal(eligibleForClass(basic, 'ninja', '2020-01-01'), false);
  assert.equal(eligibleForClass(basic, 'ninja', '2021-01-01'), true);
  assert.equal(eligibleForClass(spectrum, 'spectrum', '2015-01-01'), true);
  assert.equal(eligibleForClass(spectrum, 'ninja', '2015-01-01'), false);
  assert.equal(programmeMatches(spectrum, 'all'), true);
});
test('all 13 current beginner classes have matching static cards and no invented counts', async () => {
  const config = JSON.parse(await readFile(new URL('../january-classes.json', import.meta.url), 'utf8'));
  const html = await readFile(new URL('../january-intake.html', import.meta.url), 'utf8');
  assert.equal(config.classes.length, 13);
  assert.equal(new Set(config.classes.map(item => item.id)).size, 13);
  for (const item of config.classes) {
    assert.ok(html.includes(`data-class-id="${item.id}"`));
    assert.equal(item.remaining, null); assert.equal(item.checkedAt, null);
  }
  assert.equal(config.classes.filter(item => item.programme === 'spectrum').length, 1);
  assert.ok(!html.includes('October')); assert.ok(!html.includes('fearless'));
});

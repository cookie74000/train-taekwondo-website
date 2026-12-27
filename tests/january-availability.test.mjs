import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { availabilityState, ageOnDate, eligibleForClass, programmeMatches, MAX_SNAPSHOT_AGE_MS, isWaitingList, intakeDatesFor, referenceDateFor, formatIntakeDate } from '../january-availability.mjs';
const now = Date.parse('2026-12-23T16:30:00Z');
const checkedAt = '2026-12-23T16:15:00Z';
const config = JSON.parse(await readFile(new URL('../january-classes.json', import.meta.url), 'utf8'));
const html = await readFile(new URL('../january-intake.html', import.meta.url), 'utf8');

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
  assert.equal(isWaitingList({ remaining: 0, checkedAt }, now), true);
});
test('expired, future, malformed and impossible capacity snapshots are not displayed', () => {
  for (const item of [
    { remaining: 2, checkedAt: new Date(now - MAX_SNAPSHOT_AGE_MS - 1).toISOString() },
    { remaining: 2, checkedAt: new Date(now + 1).toISOString() },
    { remaining: 2, checkedAt: 'not a date' },
    { remaining: 9, checkedAt, capacity: 8 },
    { remaining: 2, checkedAt, expiresAt: 'broken' },
    { remaining: 2, checkedAt, expiresAt: '2026-12-20T23:59:59Z' }
  ]) assert.equal(availabilityState(item, now).kind, 'unknown');
});
test('explicit January snapshots remain dated and visible through the final town intake only', () => {
  for (const item of config.classes.filter(item => !item.upcoming)) {
    assert.notEqual(availabilityState(item, Date.parse('2027-01-05T09:00:00Z')).kind, 'unknown');
    assert.notEqual(availabilityState(item, Date.parse(item.expiresAt)).kind, 'unknown');
    assert.equal(availabilityState(item, Date.parse(item.expiresAt) + 1).kind, 'unknown');
  }
});
test('age is calculated at a selected intake, including birthdays and invalid dates', () => {
  assert.equal(ageOnDate('2020-01-01'), 7); assert.equal(ageOnDate('2020-01-02'), 6);
  assert.equal(ageOnDate('2020-12-31'), 6); assert.equal(ageOnDate('2024-02-30'), null);
  assert.equal(ageOnDate('2028-01-01'), null); assert.equal(ageOnDate(''), null);
  assert.equal(ageOnDate('2022-01-10', '2027-01-05'), 4);
  assert.equal(ageOnDate('2022-01-10', '2027-01-12'), 5);
});
test('a five-year-old requires Family rather than independent Junior Taekwondo', () => {
  const family = { programme: 'family', minAge: 5, maxAge: null };
  assert.equal(eligibleForClass(family, 'family', '2021-06-01'), true);
  assert.equal(eligibleForClass(family, 'junior', '2021-06-01'), false);
  assert.equal(eligibleForClass(family, 'junior', '2020-06-01'), true);
});
test('Ninja age groups and Spectrum are separate choices', () => {
  const basic = { programme: 'ninja', minAge: 5, maxAge: 7 };
  const spectrum = { programme: 'spectrum', minAge: 7, maxAge: 14 };
  assert.equal(eligibleForClass(basic, 'ninja', '2019-01-01'), false);
  assert.equal(eligibleForClass(basic, 'ninja', '2020-01-01'), true);
  assert.equal(eligibleForClass(spectrum, 'spectrum', '2015-01-01'), true);
  assert.equal(eligibleForClass(spectrum, 'ninja', '2015-01-01'), false);
  assert.equal(programmeMatches(spectrum, 'all'), true);
});
test('the 12 January cards have every exact owner-confirmed count and no invented capacities', () => {
  const counts = {
    'ninja-york': 5, 'family-york': 7, 'ninja-beverley': 5, 'family-beverley': 6,
    'ninja-pocklington-early': 3, 'ninja-pocklington-basic': 0, 'spectrum-pocklington': 3,
    'ninja-stamford-early': 4, 'ninja-stamford-basic': 3, 'family-stamford': 0,
    'ninja-market-weighton': 4, 'family-market-weighton': 6
  };
  const january = config.classes.filter(item => !item.upcoming);
  assert.equal(january.length, 12);
  assert.equal(new Set(config.classes.map(item => item.id)).size, 13);
  for (const item of january) {
    assert.equal(item.remaining, counts[item.id], item.id);
    assert.equal(item.checkedAt, checkedAt);
    assert.equal(item.capacity, item.programme === 'spectrum' ? 8 : null);
    assert.ok(html.includes(`data-class-id="${item.id}"`));
    const card = html.match(new RegExp(`<article[^>]*data-class-id="${item.id}"[\\s\\S]*?</article>`))[0];
    assert.ok(card.includes(availabilityState(item, now).label));
    assert.ok(card.includes(item.time));
  }
  assert.equal(config.classes.filter(item => item.town === 'York' && item.programme === 'ninja').length, 1);
  const york = january.find(item => item.id === 'ninja-york');
  assert.equal(york.minAge, 3); assert.equal(york.maxAge, 7); assert.equal(york.time, '5:00–5:30pm');
  assert.equal(january.find(item => item.id === 'ninja-market-weighton').time, '9:00am');
  assert.ok(!html.includes('October')); assert.ok(!html.includes('fearless'));
});
test('every town has its three correct dates on the correct weekday', () => {
  const towns = {
    York: [5, 12, 19], Beverley: [6, 13, 20], Pocklington: [7, 14, 21],
    'Stamford Bridge': [8, 15, 22], 'Market Weighton': [9, 16, 23]
  };
  for (const item of config.classes.filter(item => !item.upcoming)) {
    assert.deepEqual(item.intakeDates, towns[item.town].map(day => `2027-01-${String(day).padStart(2, '0')}`));
    for (const date of item.intakeDates) assert.ok(formatIntakeDate(date).startsWith(item.day));
    assert.deepEqual(intakeDatesFor(item, now), item.remaining === 0 ? [] : item.intakeDates);
  }
  const york = config.classes.find(item => item.id === 'ninja-york');
  assert.deepEqual(intakeDatesFor(york, Date.parse('2027-01-06T09:00:00Z')), ['2027-01-12', '2027-01-19']);
  assert.equal(referenceDateFor(york, '2027-01-12'), '2027-01-12');
});
test('March is a separate waiting list, with no invented January date, venue or capacity', () => {
  const march = config.classes.find(item => item.upcoming);
  assert.equal(march.id, 'family-pocklington-march');
  assert.equal(march.day, 'Thursday'); assert.equal(march.time, '6:00–7:00pm');
  assert.equal(march.venue, 'Venue to be confirmed');
  assert.equal(march.remaining, null); assert.equal(march.capacity, null);
  assert.equal(availabilityState(march, now).kind, 'upcoming');
  assert.equal(isWaitingList(march, now), true);
  assert.deepEqual(intakeDatesFor(march, now), []);
  assert.equal(referenceDateFor(march), '2027-03-01');
  assert.ok(html.includes('Not a January intake.'));
});
test('HeyGen welcome player is above classes and uses the supplied video asset', () => {
  const playerStart = html.indexOf('id="january-welcome-video"');
  const classesStart = html.indexOf('id="classes"');
  assert.ok(playerStart >= 0 && playerStart < classesStart);
  const player = html.match(/<video\b[^>]*id="january-welcome-video"[^>]*>[\s\S]*?<\/video>/)[0];
  assert.ok(/\bcontrols(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/.test(player));
  assert.ok(/\bplaysinline(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/.test(player));
  assert.match(player, /\bpreload="metadata"/);
  assert.match(player, /\bposter="images\/january-2027-welcome-poster\.jpg"/);
  assert.doesNotMatch(player, /\bautoplay(?:\s*=|\s|>)/);
  assert.match(player, /<source\b[^>]*src="videos\/january-2027-welcome\.mp4"[^>]*type="video\/mp4"[^>]*>/);
  assert.doesNotMatch(player, /Video coming soon/);
});

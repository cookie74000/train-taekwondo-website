export const MAX_SNAPSHOT_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function availabilityState(item, now = Date.now()) {
  const timestamp = Date.parse(item.checkedAt || '');
  if (!Number.isInteger(item.remaining) || item.remaining < 0 ||
      !Number.isFinite(timestamp) || timestamp > now || now - timestamp > MAX_SNAPSHOT_AGE_MS ||
      (Number.isInteger(item.capacity) && item.remaining > item.capacity)) {
    return { kind: 'unknown', label: 'Check availability', cta: 'Enquire about this class', remaining: null };
  }
  if (item.remaining === 0) return { kind: 'full', label: 'Full · waiting list', cta: 'Join the waiting list', remaining: 0 };
  const label = `${item.remaining} ${item.remaining === 1 ? 'place' : 'places'} left`;
  return { kind: item.remaining <= 3 ? 'last' : 'available', label, cta: 'Request a free taster', remaining: item.remaining };
}

export function ageOnDate(dob, reference = '2027-01-01') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || '')) return null;
  const date = new Date(`${dob}T12:00:00Z`);
  const target = new Date(`${reference}T12:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dob || date > target) return null;
  let age = target.getUTCFullYear() - date.getUTCFullYear();
  if (target.getUTCMonth() < date.getUTCMonth() ||
      (target.getUTCMonth() === date.getUTCMonth() && target.getUTCDate() < date.getUTCDate())) age--;
  return age;
}

export function programmeMatches(item, programme) {
  return programme === 'all' || item.programme === programme || (programme === 'junior' && item.programme === 'family');
}

export function eligibleForClass(item, programme, dob, reference) {
  if (!programmeMatches(item, programme)) return false;
  const age = ageOnDate(dob, reference);
  if (age === null) return false;
  const minAge = programme === 'junior' ? 6 : item.minAge;
  return age >= minAge && (!item.maxAge || age <= item.maxAge);
}

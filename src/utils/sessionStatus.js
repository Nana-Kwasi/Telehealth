/**
 * A therapy session that is booked and still to happen. The therapist's side writes
 * "confirmed" as well as "scheduled", and a call that has been opened is "in_progress";
 * screens that looked for "scheduled" alone hid the session and its Join button.
 */
export function isBookedSession(status) {
  return ['scheduled', 'confirmed', 'accepted', 'in_progress', 'in-progress'].includes(String(status || '').toLowerCase());
}

const startOf = (s) => (s?.scheduledTime?.toDate ? s.scheduledTime.toDate() : new Date(s?.scheduledTime || 0)).getTime();

/** Coming sessions soonest first, then the ones that have passed, latest first. */
export function nextUpFirst(a, b) {
  const now = Date.now() - 2 * 60 * 60 * 1000; // a session under way still counts as coming
  const [ta, tb] = [startOf(a), startOf(b)];
  if ((ta >= now) !== (tb >= now)) return ta >= now ? -1 : 1;
  return ta >= now ? ta - tb : tb - ta;
}

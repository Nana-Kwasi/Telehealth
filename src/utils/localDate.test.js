import { localYmd, stepMonth } from './localDate';

test('uses the local calendar date', () => {
  expect(localYmd(new Date(2026, 11, 30, 0, 30))).toBe('2026-12-30');
  expect(localYmd(new Date(2026, 11, 30, 23, 30))).toBe('2026-12-30');
  expect(localYmd({ toDate: () => new Date(2026, 0, 5) })).toBe('2026-01-05');
  expect(localYmd(null)).toBe('');
  expect(localYmd('not a date')).toBe('');
});

test('stepping from the 31st lands on the next month', () => {
  expect(localYmd(stepMonth(new Date(2027, 0, 31), 1))).toBe('2027-02-01');
  expect(localYmd(stepMonth(new Date(2027, 2, 31), -1))).toBe('2027-02-01');
});

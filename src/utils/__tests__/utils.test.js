import { webcrypto } from 'crypto';
import { getJoinWindow } from '../sessionJoinWindow';
import { awaitingDoctorDecision, isRxDelivered, patientVisibleNotes } from '../pharmacyRxStatus';
import { resolveFileUrl } from '../fileUrl';
import { mediaUrlOf } from '../chatMedia';
import { generateTemporaryPassword } from '../temporaryPassword';

jest.mock('../../services/apiClient', () => ({ API_BASE: 'https://api.test' }));

beforeAll(() => {
  if (!window.crypto?.getRandomValues) Object.defineProperty(window, 'crypto', { value: webcrypto });
});

const at = (iso) => new Date(iso);

test('a session opens 15 minutes early and closes 30 minutes after it ends', () => {
  const session = { scheduledTime: '2026-01-10T10:00:00Z', durationMinutes: 60 };
  expect(getJoinWindow(session, at('2026-01-10T09:44:00Z')).state).toBe('early');
  expect(getJoinWindow(session, at('2026-01-10T09:45:00Z')).canJoin).toBe(true);
  expect(getJoinWindow(session, at('2026-01-10T11:30:00Z')).canJoin).toBe(true);
  expect(getJoinWindow(session, at('2026-01-10T11:31:00Z')).state).toBe('ended');
  expect(getJoinWindow({}).canJoin).toBe(false);
});

test('a medicine waits for the doctor until its note is approved, and patients see only approved notes', () => {
  const pending = { pharmacyNotes: [{ requiresDoctorApproval: true, text: 'a' }] };
  const approved = { pharmacyNotes: [{ requiresDoctorApproval: true, approvalStatus: 'approved', text: 'a' }] };
  expect(awaitingDoctorDecision(pending)).toBe(true);
  expect(patientVisibleNotes(pending)).toHaveLength(0);
  expect(awaitingDoctorDecision(approved)).toBe(false);
  expect(patientVisibleNotes(approved)).toHaveLength(1);
  expect(isRxDelivered({ pharmacyStatus: 'delivered' })).toBe(true);
});

test('file links keep their expiring token and point at the current API', () => {
  const path = '/api/v1/files/0b1f/raw?token=1798000000.abc-_1';
  expect(resolveFileUrl(path)).toBe(`https://api.test${path}`);
  expect(mediaUrlOf({ mediaUrl: `http://172.20.10.4:8085${path}` })).toBe(`https://api.test${path}`);
  expect(resolveFileUrl('https://example.com/a.png')).toBe('https://example.com/a.png');
});

test('temporary passwords have the asked length and differ', () => {
  const made = new Set(Array.from({ length: 50 }, () => generateTemporaryPassword(14)));
  expect(made.size).toBe(50);
  made.forEach((p) => expect(p).toMatch(/^[A-HJ-NP-Za-hjkmnp-z2-9!@#$]{14}$/));
});

// ─── Live Location ───────────────────────────────────────────────────────────
// Keeps the signed-in person's location current while the site is open, with
// nothing for them to press. The place is shown on every dashboard at once (see
// utils/locationBus) and saved to their account, so their next device has it too.
//
// A pharmacy, lab or scan centre is a building: its address never follows the
// device of whoever is signed in. Only its Settings screen changes it.
//
// Every save is best-effort: a refused permission or a failed request never
// throws into the caller and never wipes the last known location.

import { api, getStoredUserId, getStoredRole, getStoredProfile, hasActiveSession } from './apiClient';
import { describePlace, haversineKm } from '../utils/homeCareGeo';
import { coordinate } from '../utils/coordinate';
import { publishLocationUpdate } from '../utils/locationBus';

/** Smaller moves than this are GPS drift or a walk round the building. */
const MOVED_KM = 0.25;
/** A typed address is kept until its owner really goes somewhere else. */
const MOVED_FROM_TYPED_KM = 1;
const MIN_SAVE_GAP_MS = 30_000;

let watchId = null;
let following = false;
let busy = false;
let lastSavedAt = 0;
let lastFix = null; // where the device was last seen, whether or not it was saved

export function isCentreAccount(profile = getStoredProfile()) {
  return Boolean(profile?.organizationId)
    || ['pharmacy', 'branch_user', 'lab', 'lab_branch', 'scan', 'scan_branch'].includes(String(getStoredRole() || '').toLowerCase());
}

const currentPlace = () => {
  const p = getStoredProfile() || {};
  const a = p.currentLocation, b = p.metadata?.currentLocation;
  if (!a || !b) return a || b || null;
  return String(a.updatedAt || '') >= String(b.updatedAt || '') ? a : b;
};

/** Is this fix somewhere new, compared with the place already shown? */
export function hasMoved(fix, place) {
  if (!place) return true;
  const typed = Boolean(place.manual);
  const lat = coordinate(typed ? place.deviceLatitude ?? place.latitude : place.latitude);
  const lng = coordinate(typed ? place.deviceLongitude ?? place.longitude : place.longitude);
  if (lat == null || lng == null) return true;
  // Older saves kept one line of text and no town; fill those in once.
  if (!typed && !place.city && !place.area) return true;
  const km = haversineKm(lat, lng, fix.latitude, fix.longitude);
  // A laptop placed by its network can be off by kilometres: only a move bigger
  // than that doubt counts.
  return km > Math.max(typed ? MOVED_FROM_TYPED_KM : MOVED_KM, (fix.accuracy || 0) / 1000);
}

async function saveRoleRecord(uid, role, place) {
  const address = place.address || null;
  const point = { latitude: place.latitude, longitude: place.longitude };
  // A doctor's record is public and holds the work address, so it never follows their device.
  if (role === 'homecare_nurse' || role === 'home_care_nurse') {
    await api(`/api/v1/homecare/nurses/${uid}/location`, { method: 'PATCH', body: point });
  } else if (role === 'client' || role === 'patient') {
    await api(`/api/v1/patients/${uid}`, { method: 'PATCH', body: { ...(address ? { location: address } : {}), ...point } });
  }
}

let retry = null;
/** A move seen too soon after the last save is looked at again, not forgotten: no further fix may come. */
function lookAgain(run) {
  clearTimeout(retry);
  retry = setTimeout(run, Math.max(1000, MIN_SAVE_GAP_MS - (Date.now() - lastSavedAt) + 500));
}

async function onFix(pos, { force = false } = {}) {
  const fix = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy };
  lastFix = fix;
  if (!hasActiveSession() || isCentreAccount()) return null;
  if (!force && !hasMoved(fix, currentPlace())) return null;
  if (busy || (!force && Date.now() - lastSavedAt < MIN_SAVE_GAP_MS)) {
    lookAgain(() => { if (following && lastFix === fix) onFix(pos).catch(() => {}); });
    return null;
  }
  busy = true;
  lastSavedAt = Date.now();
  try {
    const uid = getStoredUserId();
    const found = await describePlace(fix.latitude, fix.longitude);
    // Signed out, or someone else signed in, while the address was looked up.
    if (getStoredUserId() !== uid || !hasActiveSession()) return null;
    const place = {
      latitude: fix.latitude, longitude: fix.longitude,
      address: found?.address || '', country: found?.country || '', city: found?.city || '',
      area: found?.area || '', region: found?.region || '', street: found?.street || '',
      updatedAt: new Date().toISOString(),
    };
    publishLocationUpdate(place);
    await api('/api/v1/auth/me/location', { method: 'PATCH', body: place }).catch(() => {});
    await saveRoleRecord(uid, String(getStoredRole() || '').toLowerCase(), place).catch(() => {});
    return place;
  } finally { busy = false; }
}

/**
 * Look once, now. Resolves to { place } or { reason: 'blocked' | 'unavailable' }
 * so a button can say why nothing changed.
 */
export function refreshCurrentLocation() {
  return new Promise((resolve) => {
    if (!navigator?.geolocation) { resolve({ reason: 'unavailable' }); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => onFix(pos, { force: true }).then((place) => resolve(place ? { place } : { reason: 'unavailable' }), () => resolve({ reason: 'unavailable' })),
      (err) => resolve({ reason: err?.code === 1 ? 'blocked' : 'unavailable' }),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
    );
  });
}

function watch() {
  if (watchId != null || !following || document.hidden) return;
  watchId = navigator.geolocation.watchPosition(
    (pos) => { onFix(pos).catch(() => {}); },
    () => { /* refused or no signal: keep showing the last known place */ },
    { enableHighAccuracy: false, maximumAge: 15_000, timeout: 60_000 },
  );
}

function unwatch() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
}

const onVisibility = () => (document.hidden ? unwatch() : watch());

/** Follow the signed-in person until the returned function is called. Rests while the tab is hidden. */
export function followLocation() {
  if (!navigator?.geolocation || isCentreAccount()) return () => {};
  following = true;
  lastSavedAt = 0;
  document.addEventListener('visibilitychange', onVisibility);
  watch();
  return () => {
    following = false;
    clearTimeout(retry);
    lastFix = null;
    document.removeEventListener('visibilitychange', onVisibility);
    unwatch();
  };
}

const PARTS = ['country', 'city', 'area', 'region', 'street', 'ghanaDigitalAddress', 'latitude', 'longitude'];
const same = (a, b) => PARTS.every((k) => String(a?.[k] ?? '').trim() === String(b?.[k] ?? '').trim());

/**
 * Call after a settings screen saves an address, with what was on file before.
 * Dashboards show it straight away. An unchanged address is left alone: saving a
 * new phone number must not move the person back to an old town.
 */
export function announceTypedLocation(next, before) {
  if (before && same(next, before)) return;
  const place = { ...Object.fromEntries(PARTS.map((k) => [k, next?.[k] ?? ''])), address: '', updatedAt: new Date().toISOString() };
  const latitude = coordinate(next?.latitude);
  const longitude = coordinate(next?.longitude);
  if (isCentreAccount()) { publishLocationUpdate({ ...place, address: next?.address || '', latitude, longitude }); return; }
  const device = lastFix ? { deviceLatitude: lastFix.latitude, deviceLongitude: lastFix.longitude } : {};
  publishLocationUpdate({ ...place, latitude, longitude, ...device, manual: true });
  api('/api/v1/auth/me/location', { method: 'PATCH', body: { ...place, latitude, longitude, ...device, manual: true } }).catch(() => {});
}

import { coordinate } from '../../utils/coordinate';
import React, { useState } from 'react';
import * as HI from '@healthicons/react';
import { EmptyLine } from './EmptyState';
import { useLiveProfile } from '../../utils/locationBus';
import { isCentreAccount, refreshCurrentLocation } from '../../services/liveLocation';

export function formatDashboardLocationLine(profile = {}) {
  const loc = pickLocation(profile);
  const composed = [loc.area || loc.street, loc.city].filter(Boolean).join(', ');
  const tail = [loc.region, loc.country].filter(Boolean).join(', ');
  const primary = [composed, tail].filter(Boolean).join(' · ');
  if (primary) return primary;
  if (loc.ghanaDigitalAddress) return loc.ghanaDigitalAddress;
  const raw = String(loc.address || '').trim();
  if (raw && !/^[A-Z]{2}-\d{3}-\d{4}$/i.test(raw)) return raw;
  if (Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude)) {
    return `${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`;
  }
  return '';
}

// Exported so anything else that needs the patient's coordinates (the weather
// card) resolves them from exactly the same precedence rules as the card does.
/**
 * Last comma-separated segment of a free-text address, when it looks like a
 * country name. Reverse-geocoded addresses arrive as one string ("Pobiman, Ga
 * West Municipal District, Greater Accra Region, Ghana") with no structured
 * fields, which left the card titled "Location" under a blank white flag while
 * the country was sitting right there in the text.
 */
function countryFromAddress(address = '') {
  const parts = String(address || '').split(',').map((t) => t.trim()).filter(Boolean);
  const tail = parts[parts.length - 1] || '';
  // Guard against picking up a postcode, a plus code or a street number.
  if (!/^[A-Za-z][A-Za-z .'-]{2,}$/.test(tail)) return '';
  return tail;
}

/**
 * Where the person is now, when that is known. It wins over the address on file,
 * which used to hide it: someone in Kumasi kept seeing their saved Accra. A
 * centre (organizationId) is always at its own address.
 */
function livePlace(src) {
  if (src.organizationId) return null;
  const places = [src.currentLocation, src.metadata?.currentLocation].filter(Boolean)
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const c = places.find((p) => p.city || p.area || p.country || p.address);
  if (!c) return null;
  return {
    country: c.country || countryFromAddress(c.address) || '',
    city: c.city || '', area: c.area || '', region: c.region || '', street: c.street || '',
    address: String(c.address || '').trim(),
    ghanaDigitalAddress: c.ghanaDigitalAddress || '',
    latitude: coordinate(c.latitude),
    longitude: coordinate(c.longitude),
    live: !c.manual,
  };
}

export function pickLocation(profile = {}) {
  const src = profile || {};
  const live = livePlace(src);
  if (live) return live;
  const locationMeta = src.locationMeta || {};
  // `location` may be a structured object OR a plain address string (the doctor /
  // staff profiles store it as a string). Live coords captured on app open land in
  // `currentLocation` (or `metadata.currentLocation`).
  const location = (src.location && typeof src.location === 'object') ? src.location : {};
  const locationStr = (typeof src.location === 'string') ? src.location.trim() : '';
  const current = src.currentLocation || src.metadata?.currentLocation || {};
  const country = src.country || locationMeta.country || location.country
    || countryFromAddress(src.address || location.address || src.formattedAddress || locationStr)
    || '';
  const city = src.city || locationMeta.city || location.city || '';
  const area = src.area || locationMeta.area || location.area || '';
  const region = src.region || locationMeta.region || location.region || '';
  const street = src.street || locationMeta.street || location.street || '';
  const rawAddress = String(
    src.address || location.address || src.formattedAddress || current.address || locationStr || '',
  ).trim();
  const codeMatch = rawAddress.match(/\b[A-Z]{2}-\d{3}-\d{4}\b/i);
  const ghanaDigitalAddress = src.ghanaDigitalAddress || locationMeta.ghanaDigitalAddress || location.ghanaDigitalAddress || (codeMatch ? codeMatch[0].toUpperCase() : '');
  const latitude = coordinate(src.latitude ?? locationMeta.latitude ?? location.latitude ?? current.latitude) ?? NaN;
  const longitude = coordinate(src.longitude ?? locationMeta.longitude ?? location.longitude ?? current.longitude) ?? NaN;
  return {
    country,
    city,
    area,
    region,
    street,
    address: rawAddress,
    ghanaDigitalAddress,
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
  };
}

function normalizeCountryCode(country = '') {
  const raw = String(country || '').trim();
  if (!raw) return '';
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase();
  const table = {
    ghana: 'GH',
    nigeria: 'NG',
    kenya: 'KE',
    uganda: 'UG',
    rwanda: 'RW',
    tanzania: 'TZ',
    southafrica: 'ZA',
    southafrican: 'ZA',
    unitedstates: 'US',
    usa: 'US',
    us: 'US',
    unitedkingdom: 'GB',
    uk: 'GB',
    britain: 'GB',
    canada: 'CA',
    india: 'IN',
    australia: 'AU',
    germany: 'DE',
    france: 'FR',
    italy: 'IT',
    spain: 'ES',
  };
  const key = raw.toLowerCase().replace(/[^a-z]/g, '');
  return table[key] || '';
}

/** "GH" reads as Ghana; a name is shown as it is. */
export function countryName(country = '') {
  const raw = String(country || '').trim();
  if (!/^[A-Za-z]{2}$/.test(raw)) return raw;
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(raw.toUpperCase()) || raw; } catch { return raw; }
}

export function flagFromCountry(country = '') {
  const cc = normalizeCountryCode(country);
  if (!cc) return '🏳️';
  const points = [...cc].map((c) => 127397 + c.charCodeAt(0));
  return String.fromCodePoint(...points);
}

export default function LocationSummaryCard({ profile, title = 'Your Saved Location', onEdit, compact = false }) {
  const loc = pickLocation(useLiveProfile(profile));
  const centre = isCentreAccount();
  const [looking, setLooking] = useState(false);
  const [note, setNote] = useState('');
  const lookNow = async () => {
    setLooking(true); setNote('');
    const { reason } = await refreshCurrentLocation();
    setLooking(false);
    setNote(reason === 'blocked' ? 'Location is turned off for this site. Allow it in your browser, then try again.'
      : reason ? 'Your location could not be found just now. Please try again.' : '');
  };
  const composedAddress = [loc.area || loc.street, loc.city].filter(Boolean).join(', ');
  const rawFormatted = (loc.address || '').trim();
  const isDigitalCodeOnly = /^[A-Z]{2}-\d{3}-\d{4}$/i.test(rawFormatted);
  const formattedAddress = composedAddress || (rawFormatted && !isDigitalCodeOnly ? rawFormatted : '');
  const hasStructured = Boolean(loc.country || loc.city || loc.area || loc.region || loc.street);
  const hasLocation = Boolean(formattedAddress) || hasStructured || Boolean(loc.ghanaDigitalAddress) || (Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude));
  // The white-flag fallback renders as an empty box in most fonts. When the
  // country is unknown a pin says "location" far better than a blank flag.
  const flag = loc.country ? flagFromCountry(loc.country) : '📍';

  return (
    <section
      className={compact ? 'nh-loc-card nh-loc-card--compact' : 'nh-loc-card'}
      style={{
        border: '1px solid #e2e8f0',
        borderRadius: 14,
        background: 'linear-gradient(135deg,#f8fafc,var(--tc-soft, #eff6ff))',
        padding: compact ? '0.85rem 0.95rem' : '0.9rem 1rem',
        marginBottom: compact ? 0 : '1rem',
        // In the dashboard strip the card is one of three side by side, so it
        // fills the row height instead of floating at its natural height.
        height: compact ? '100%' : undefined,
        display: compact ? 'flex' : undefined,
        flexDirection: compact ? 'column' : undefined,
        boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              fontSize: '1.05rem',
              lineHeight: 1,
              flexShrink: 0,
            }}
          >
            {flag}
          </span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {countryName(loc.country) || 'Location'}
          </span>
        </h3>
        <span style={{
          padding: '0.2rem 0.55rem',
          borderRadius: 999,
          fontSize: '0.68rem',
          fontWeight: 800,
          whiteSpace: 'nowrap',
          background: hasLocation ? '#dcfce7' : '#fee2e2',
          color: hasLocation ? '#166534' : '#991b1b',
        }}>
          {hasLocation ? (loc.live ? 'Live' : 'Saved') : 'Missing'}
        </span>
      </div>
      {hasLocation ? (
        <div style={{ marginTop: 8, display: 'grid', gap: 4, flex: compact ? 1 : undefined }}>
          {!!formattedAddress && (
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#334155', fontWeight: 700, lineHeight: 1.35 }}>
              {formattedAddress}
            </p>
          )}
          {!formattedAddress && loc.ghanaDigitalAddress ? (
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
              Address name not set yet. Update location details to show format like "East Legon, Accra, Ghana".
            </p>
          ) : null}
          {loc.ghanaDigitalAddress ? (
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#0f766e' }}>Ghana Digital Address: {loc.ghanaDigitalAddress}</p>
          ) : null}
        </div>
      ) : (
        <p style={{ margin: '0.5rem 0 0', fontSize: '0.78rem', color: '#64748b', flex: compact ? 1 : undefined }}>
          <EmptyLine icon={HI.PrescriptionDocument} tone="violet">{centre ? 'No address on record yet. Add it in Settings so patients can find you.' : 'Allow location in your browser and your place appears here by itself.'}</EmptyLine>
        </p>
      )}
      {note ? <p role="status" style={{ margin: '8px 0 0', fontSize: '0.76rem', color: '#92400e' }}>{note}</p> : null}
      {centre ? (onEdit ? (
        <div style={{ marginTop: 8 }}><button type="button" onClick={onEdit} style={cardButton}>Edit address</button></div>
      ) : null) : (
        <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={lookNow} disabled={looking} style={cardButton}>{looking ? 'Finding you…' : 'Refresh'}</button>
          {onEdit ? <button type="button" onClick={onEdit} style={{ ...cardButton, border: 0, background: 'none', color: '#475569' }}>Edit address</button> : null}
        </div>
      )}
    </section>
  );
}

const cardButton = {
  border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', borderRadius: 8,
  padding: '0.35rem 0.6rem', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer',
};

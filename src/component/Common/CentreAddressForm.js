import React, { useState } from 'react';
import { api } from '../../services/apiClient';
import useAddressAutofill from '../../hooks/useAddressAutofill';
import { announceTypedLocation } from '../../services/liveLocation';
import { useLiveProfile } from '../../utils/locationBus';
import { coordinate } from '../../utils/coordinate';

const FIELDS = [['area', 'Area'], ['street', 'Street'], ['city', 'City or town'], ['region', 'Region'], ['country', 'Country'], ['ghanaDigitalAddress', 'Ghana digital address']];
const box = { width: '100%', boxSizing: 'border-box', padding: '0.5rem 0.6rem', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '0.86rem' };

/** Where patients find this centre. Used for its dashboards and for "nearest". */
export default function CentreAddressForm({ profile, collection, id }) {
  const live = useLiveProfile(profile) || {};
  const { detectAddress, loading: finding, message } = useAddressAutofill();
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(FIELDS.map(([k]) => [k, live[k] || ''])), latitude: coordinate(live.latitude), longitude: coordinate(live.longitude),
  }));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (!form.city.trim() && !form.area.trim()) { setNote('Enter at least the area or the city.'); return; }
    setSaving(true); setNote('');
    try {
      await api(`/api/v1/entity-operations/${collection}/${id}/location`, { method: 'PATCH', body: form });
      announceTypedLocation(form);
      setNote('Address saved. Your dashboard shows it now.');
    } catch (err) { setNote(err?.message || 'The address could not be saved. Please try again.'); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} style={{ display: 'grid', gap: 10 }}>
      <button type="button" className="doctor-btn doctor-btn-sm doctor-btn-outline" style={{ justifySelf: 'start' }} disabled={finding}
        onClick={() => detectAddress((p) => setForm((f) => ({ ...f, area: p.area, street: p.street, city: p.city, region: p.region, country: p.countryCode || p.country, latitude: p.latitude, longitude: p.longitude })))}>
        {finding ? 'Finding…' : 'Use where I am now'}
      </button>
      {message ? <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>{message}</p> : null}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
        {FIELDS.map(([k, label]) => (
          <label key={k} style={{ display: 'grid', gap: 4, fontSize: '0.78rem', fontWeight: 600, color: '#374151' }}>{label}
            <input style={box} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
          </label>
        ))}
      </div>
      <button type="submit" className="doctor-btn doctor-btn-sm doctor-btn-primary" style={{ justifySelf: 'start' }} disabled={saving}>{saving ? 'Saving…' : 'Save address'}</button>
      {note ? <p role="status" style={{ margin: 0, fontSize: '0.8rem', color: '#0369a1' }}>{note}</p> : null}
    </form>
  );
}

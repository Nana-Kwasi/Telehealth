import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, hasActiveSession } from '../../services/apiClient';
import { dayText, daysLeftText, followUpState } from '../../utils/followUpTime';
import './FollowUpTime.css';

/** The follow-up period between me and this person. Null until loaded, or when nothing is limited. */
export function useFollowUp(otherId) {
  const [period, setPeriod] = useState(null);
  const reload = useCallback(() => {
    if (!otherId) { setPeriod(null); return; }
    api(`/api/v1/care-periods/with/${otherId}`).then(setPeriod).catch(() => {});
  }, [otherId]);
  useEffect(() => {
    setPeriod(null);
    reload();
    const t = setInterval(reload, 60000);
    return () => clearInterval(t);
  }, [reload]);
  return { period, setPeriod, reload, closed: followUpState(period) === 'closed' };
}

/** The line under a chat's header: how long is left and what to do about it. */
export function FollowUpBar({ period, setPeriod, clinician = false, bookPath }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  const [when, setWhen] = useState('');
  const [days, setDays] = useState('');
  const state = followUpState(period);
  if (!state) return null;

  const therapy = period.kind === 'therapy';
  const post = async (path, body) => {
    setBusy(true); setError('');
    try {
      setPeriod(await api(`/api/v1/care-periods/${path}`, { method: 'POST', body: body || {} }));
      setPicking(false); setWhen(''); setDays('');
    } catch (e) { setError(e?.message || 'That did not work. Please try again.'); }
    finally { setBusy(false); }
  };

  if (clinician) {
    const held = { safety: 'A safety concern has not been followed up, so the chat is still open.', results: 'Test results are not finished, so the chat is still open.' }[period.holdReason];
    return (
      <div className={`fu-bar ${state === 'closed' ? 'fu-bar--closed' : state === 'ending' || state === 'kept' ? 'fu-bar--ending' : ''}`} role="status">
        <p>
          {state === 'closed' && <><strong>Follow-up time ended.</strong> The chat closed after {dayText(period.lastDay)}. Give more time to write again.</>}
          {state === 'visit' && <>A visit is booked, so this chat stays open.</>}
          {state === 'kept' && (held || 'This chat is still open.')}
          {(state === 'open' || state === 'ending') && <><strong>{daysLeftText(period.daysLeft)}</strong> of follow-up. Last day: {dayText(period.lastDay)}.</>}
        </p>
        <div className="fu-actions">
          <select aria-label="Give more time for free" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="">Give more time (free)</option>
            {(therapy ? [14, 30, 60, 90] : [3, 7, 14, 30]).map((d) => <option key={d} value={d}>{d} more days</option>)}
          </select>
          {days && <button type="button" className="fu-btn fu-btn--main" disabled={busy} onClick={() => post(`${period.patientId}/extend`, { days: Number(days) })}>{busy ? 'Saving…' : 'Confirm'}</button>}
        </div>
        {error && <span className="fu-err" role="alert">{error}</span>}
      </div>
    );
  }

  const name = period.clinicianName;
  const free = period.freeVisitsLeft || 0;
  return (
    <div className={`fu-bar ${state === 'closed' ? 'fu-bar--closed' : state === 'ending' ? 'fu-bar--ending' : ''}`} role="status">
      <p>
        {state === 'closed' && <><strong>Your time with {name} has ended.</strong> You can still read this chat, and your records and prescriptions are in your account. Book again to keep talking. In an emergency, call 112 or go to the nearest hospital.</>}
        {state === 'visit' && <>Your next visit is booked, so this chat stays open.</>}
        {state === 'kept' && <>{name} is keeping this chat open for now.</>}
        {(state === 'open' || state === 'ending') && <><strong>{daysLeftText(period.daysLeft)}</strong> to message {name}. Last day: {dayText(period.lastDay)}.{free > 0 ? ` ${free} free follow-up visit${free === 1 ? '' : 's'} left.` : ''}</>}
      </p>
      {state !== 'visit' && (
        <div className="fu-actions">
          {free > 0 && !picking && <button type="button" className="fu-btn" onClick={() => setPicking(true)}>Use free visit</button>}
          <button type="button" className="fu-btn fu-btn--main" onClick={() => navigate(bookPath)}>Book again</button>
          {state === 'ending' && !period.declined && <button type="button" className="fu-btn" disabled={busy} onClick={() => post(`${period.clinicianId}/decline`)}>No thanks</button>}
        </div>
      )}
      {picking && (
        <form className="fu-form" onSubmit={(e) => { e.preventDefault(); post(`${period.clinicianId}/free-visit`, { scheduledAt: when }); }}>
          <label htmlFor="fu-when">Day and time</label>
          <input id="fu-when" type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} max={`${period.lastDay}T23:59`} />
          <button type="submit" className="fu-btn fu-btn--main" disabled={busy || !when}>{busy ? 'Booking…' : 'Book free visit'}</button>
          <button type="button" className="fu-btn" onClick={() => { setPicking(false); setError(''); }}>Cancel</button>
        </form>
      )}
      {error && <span className="fu-err" role="alert">{error}</span>}
    </div>
  );
}

/** "Includes 7 days of chat and 1 free follow-up visit", shown before paying. */
export function FollowUpOffer({ clinicianId, showPrice = true }) {
  const [offer, setOffer] = useState(null);
  const [price, setPrice] = useState(null);
  useEffect(() => {
    setPrice(null);
    if (!clinicianId) { setOffer(null); return undefined; }
    let live = true;
    if (hasActiveSession()) api(`/api/v1/payments/price/${clinicianId}`).then((r) => { if (live) setPrice(r); }).catch(() => {});
    api(`/api/v1/care-periods/offer/${clinicianId}`, { authenticated: false })
      .then((r) => { if (live) setOffer(r); }).catch(() => { if (live) setOffer(null); });
    return () => { live = false; };
  }, [clinicianId]);
  return (
    <>
      {showPrice && price?.discounted && <p className="fu-offer"><strong>{price.offer}: you pay GHS {Number(price.due).toFixed(2)}</strong> instead of GHS {Number(price.fee).toFixed(2)}.</p>}
      {offer?.enabled && <p className="fu-offer">{offer.text}</p>}
    </>
  );
}

/** Practice > Policies: how long clients can message me, and free visits. */
export function FollowUpSettings({ value, onSaved, onError }) {
  if (!value?.enabled) return null;
  const save = (patch) => {
    const next = { days: value.days ?? null, visits: value.visits ?? null, ...patch };
    api('/api/v1/practice/settings/follow-up', { method: 'PUT', body: next }).then(onSaved).catch((e) => onError(e?.message || 'Could not save.'));
  };
  const num = (v) => (v === '' ? null : Number(v));
  return (
    <>
      <label className="pr-label">After a visit, clients can message me for
        <select style={{ marginLeft: 8 }} value={value.days ?? ''} onChange={(e) => save({ days: num(e.target.value) })}>
          <option value="">NessaHub default ({value.defaultDays} days)</option>
          {value.dayOptions.map((d) => <option key={d} value={d}>{d} days</option>)}
        </select>
      </label>
      <label className="pr-label">Free follow-up visits included
        <select style={{ marginLeft: 8 }} value={value.visits ?? ''} onChange={(e) => save({ visits: num(e.target.value) })}>
          <option value="">NessaHub default ({value.defaultVisits})</option>
          {Array.from({ length: value.maxVisits + 1 }, (_, i) => <option key={i} value={i}>{i}</option>)}
        </select>
      </label>
      <p className="ms-muted pr-hint">Clients see this before they pay and are reminded before it ends. After the last day the chat closes until they book again, or you give them more time for free. Changes apply to new bookings.</p>
    </>
  );
}

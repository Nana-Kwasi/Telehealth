import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { api, getStoredProfile, storeSession } from '../../services/apiClient';
import { refreshSession, clearIntakeAnswers } from '../Auth/authService';
import { payForBooking } from '../../services/paystack';
import '../../styles/zencare.css';
import '../MedPsych/MedPsych.css';

/**
 * Converting a limited account (Second Opinion or Psychology & Counseling)
 * into full membership.
 *
 * Three decisions, in the order they actually matter:
 *
 *   1. WHICH SERVICE — psychiatry (a prescriber) or counselling. These are
 *      different clinicians doing different work, so it is asked outright
 *      rather than inferred from whoever reviewed the original case.
 *   2. WHO — keep the specialist who handled the consultation, or pick someone
 *      else. Most people want to continue with the person who already knows
 *      their case; assuming either way would be wrong.
 *   3. PAY — the account only converts once the payment is confirmed, the same
 *      rule the rest of the platform follows.
 *
 * The membership questionnaire is asked AFTER this, since it differs by track.
 */

const TRACKS = [
  {
    key: 'counselling',
    title: 'Psychology & Counseling',
    body: 'Talking therapy with a psychologist or counsellor. No medication.',
  },
  {
    key: 'psychiatry',
    title: 'Psychiatry',
    body: 'Care with a psychiatrist, who can review and prescribe medication.',
  },
];

export default function BecomeMember({ profile }) {
  const navigate = useNavigate();
  const [track, setTrack] = useState('');
  const [keepTherapist, setKeepTherapist] = useState(true);
  const [currentTherapist, setCurrentTherapist] = useState(null);
  const [therapists, setTherapists] = useState([]);
  const [chosenId, setChosenId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const clientId = profile?.id || profile?.uid;

  useEffect(() => {
    if (!clientId) return;
    (async () => {
      // Who handled the consultation — offered as "keep this person".
      const assignments = await api(
        `/api/v1/therapy-management/assignments?clientId=${clientId}`,
      ).catch(() => []);
      const first = Array.isArray(assignments)
        ? assignments.find((a) => String(a.status || 'active').toLowerCase() === 'active') || assignments[0] : null;
      const all = await api('/api/v1/therapists', { authenticated: false }).catch(() => []);
      const list = (Array.isArray(all) ? all : []).map((t) => ({
        id: t.id || t.uid, name: t.name || t.fullName || 'Therapist', focus: t.specialization || t.specialty || '',
      }));
      const mine = first?.therapistId;
      setCurrentTherapist(first ? { ...first, therapistName: first.therapistName || list.find((t) => t.id === mine)?.name } : null);
      setTherapists(list.filter((t) => t.id !== mine));
    })();
  }, [clientId]);

  const submit = async () => {
    setError('');
    if (!track) { setError('Choose which kind of care you would like.'); return; }
    if (!keepTherapist && !chosenId) { setError('Choose who you would like to see.'); return; }
    setBusy(true);
    try {
      const paid = await payForBooking({
        email: profile?.email,
        amount: Number(profile?.membershipFee ?? 0),
        purpose: 'membership',
        metadata: { clientId, careTrack: track },
      });

      if (!paid.ok) { setError(paid.reason || 'Payment was not completed.'); setBusy(false); return; }

      await api(`/api/v1/medpsych/${clientId}/upgrade`, {
        method: 'POST',
        body: {
          paymentReference: paid.reference,
          amountPaid: paid.amount,
          currency: paid.currency,
          careTrack: track,
          // null means "keep whoever handled my case".
          therapistId: keepTherapist ? null : chosenId,
        },
      });

      // The questionnaire comes after conversion: it is what builds the
      // programme, and it differs by track.
      storeSession({ profile: { ...(getStoredProfile() || {}), membershipTier: 'member' } });
      refreshSession();
      clearIntakeAnswers(); // start with this person's own answers
      navigate('/questionnaire?after=member');
    } catch (e) {
      setError(e?.message || 'We could not complete the upgrade.');
      setBusy(false);
    }
  };

  return (
    <div className="zc zc-container so-page">
      <h1 className="zc-display">Continue your care with us</h1>
      <p className="zc-body">
        Membership turns a one-off review into ongoing therapy — with a
        programme, session notes and progress you can follow.
      </p>

      <div className="zc-card">
        <h2 className="zc-eyebrow">Which kind of care?</h2>
        <div className="mp-slot-grid mp-slot-grid--labels">
          {TRACKS.map((t) => (
            <button
              type="button"
              key={t.key}
              className={`mp-slot${track === t.key ? ' mp-slot--on' : ''}`}
              onClick={() => setTrack(t.key)}
              aria-pressed={track === t.key}
            >
              {track === t.key ? <Check size={14} /> : null} {t.title}
            </button>
          ))}
        </div>
        <p className="zc-meta">{TRACKS.find((t) => t.key === track)?.body || 'These are different services — choose the one you want.'}</p>
      </div>

      <div className="zc-card">
        <h2 className="zc-eyebrow">Who would you like to see?</h2>
        <div className="mp-slot-grid mp-slot-grid--labels">
          <button
            type="button"
            className={`mp-slot${keepTherapist ? ' mp-slot--on' : ''}`}
            onClick={() => setKeepTherapist(true)}
            aria-pressed={keepTherapist}
          >
            Stay with {currentTherapist?.therapistName || 'my specialist'}
          </button>
          <button
            type="button"
            className={`mp-slot${!keepTherapist ? ' mp-slot--on' : ''}`}
            onClick={() => setKeepTherapist(false)}
            aria-pressed={!keepTherapist}
          >
            Choose someone new
          </button>
        </div>
        {!keepTherapist ? (
          <div className="mp-slot-grid mp-slot-grid--labels" style={{ marginTop: '0.75rem' }}>
            {therapists.length ? therapists.map((t) => (
              <button
                type="button"
                key={t.id}
                className={`mp-slot${chosenId === t.id ? ' mp-slot--on' : ''}`}
                onClick={() => setChosenId(t.id)}
                aria-pressed={chosenId === t.id}
              >
                {t.name}{t.focus ? ` · ${t.focus}` : ''}
              </button>
            )) : <p className="zc-meta">No other therapists are available right now.</p>}
          </div>
        ) : null}
      </div>

      {error ? <p className="mp-error">{error}</p> : null}

      <button
        type="button"
        className="zc-btn zc-btn--primary zc-btn--block"
        onClick={submit}
        disabled={busy}
      >
        {busy ? 'Completing…' : <>Continue <ArrowRight size={16} /></>}
      </button>
    </div>
  );
}

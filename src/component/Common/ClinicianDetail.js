import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarPlus, CheckCircle, Clock, FlaskConical, Mail, MessageSquare, Phone, Pill as PillIcon, Star, Target, Users } from 'lucide-react';
import * as HI from '@healthicons/react';
import { api, getStoredUserId } from '../../services/apiClient';
import { resolveFileUrl } from '../../utils/fileUrl';
import { channelText, clinicianDetail, dayText, plural, timeText, visitState } from '../../utils/clinicianDetail';
import { Avatar, Blank, Card, Kpis } from './dashboard/HomeKit';
import { Facts } from './dashboard/CentreKit';
import ClinicianStatus from './ClinicianStatus';
import './ClinicianDetail.css';

const Stars = ({ value, onPick }) => (
  <span className="cd-stars" role={onPick ? 'radiogroup' : 'img'} aria-label={onPick ? 'Your rating' : `${value} out of 5`}>
    {[1, 2, 3, 4, 5].map((n) => (onPick
      ? <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={plural(n, 'star')} onClick={() => onPick(n)}><Star size={26} className={n <= value ? 'on' : ''} /></button>
      : <Star key={n} size={16} className={n <= Math.round(value) ? 'on' : ''} />))}
  </span>
);

/** Everything a patient or client can know about the doctor or therapist looking after them. */
export default function ClinicianDetail({ kind }) {
  const { clinicianId: id } = useParams();
  const navigate = useNavigate();
  const doctor = kind === 'doctor';
  const [profile, setProfile] = useState(null);
  const [care, setCare] = useState(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState('overview');

  const load = useCallback(async () => {
    setFailed(false);
    const [p, c] = await Promise.allSettled([api(`/api/v1/${doctor ? 'doctors' : 'therapists'}/${id}`), api(`/api/v1/care/my-clinician/${id}`)]);
    if (p.status === 'rejected') { setFailed(true); return; }
    setProfile(p.value);
    setCare(c.status === 'fulfilled' ? c.value : {});
  }, [id, doctor]);
  useEffect(() => { load(); }, [load]);

  const page = (children) => <div className={`hk-home cd ${doctor ? '' : 'is-therapy'}`}>
    <button type="button" className="cd-back" onClick={() => navigate('/dashboard')}><ArrowLeft size={17} /> Home</button>{children}</div>;
  if (failed) return page(<Card><Blank icon={HI.Stethoscope} tone="amber" text={`These details could not be loaded. Check your internet and try again.`} action={{ label: 'Try again', onClick: load }} /></Card>);
  if (!profile || !care) return page(<Card label="Loading"><div className="hk-skel" /><div className="hk-skel" /><div className="hk-skel" /></Card>);

  const d = clinicianDetail(kind, profile, care);
  const visit = doctor ? 'visit' : 'session';
  const book = () => (doctor ? navigate('/dashboard/appointments', { state: { book: true } }) : navigate('/dashboard/video'));
  const next = d.upcoming[0];
  const tabs = [['overview', 'Overview'], ['about', 'Background'], ['history', 'Our history'], ['times', 'Availability'], ['reviews', 'Ratings']];

  const visitRow = (v) => {
    const [label, tone] = visitState(v);
    return (
      <div key={v.id} className="hk-row">
        <span className={`hk-ico hk-${tone}`}><Clock size={17} /></span>
        <span className="hk-row-text"><span className="hk-row-title">{dayText(v.at)}, {timeText(v.at)}</span><span className="hk-row-sub">{channelText(v, doctor)}{v.minutes ? `, ${v.minutes} minutes` : ''}</span></span>
        <span className={`hk-pill is-${tone}`}>{label}</span>
      </div>
    );
  };
  const chips = (list) => <div className="cd-chips">{list.map((x) => <span key={x}>{x}</span>)}</div>;

  return page(<>
    <header className="cd-head">
      <Avatar name={d.name.replace(/^dr\.?\s+/i, '')} src={d.photo ? resolveFileUrl(d.photo) : null} />
      <div className="cd-id">
        <h1>{d.name}</h1>
        <p>{d.role}</p>
        <div className="cd-meta">
          {d.licence.some(([k]) => k === 'Licence number') ? <span><CheckCircle size={15} /> Licensed</span> : null}
          {d.reviews.average ? <span><Star size={15} className="on" /> {Number(d.reviews.average).toFixed(1)} from {plural(d.reviews.count, 'rating')}</span> : null}
          <ClinicianStatus status={d.status} size="lg" />
        </div>
      </div>
      <div className="cd-acts">
        <button type="button" className="hk-btn" onClick={book}><CalendarPlus size={17} /> Book a {visit}</button>
        <button type="button" className="hk-btn is-quiet" onClick={() => navigate('/dashboard/messages')}><MessageSquare size={17} /> Message</button>
      </div>
    </header>

    <nav className="cd-tabs" role="tablist" aria-label="Sections">
      {tabs.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
    </nav>

    {tab === 'overview' ? <>
      <Kpis label="At a glance" items={[
        ...(d.lookingAfter == null ? [] : [{ Icon: Users, tone: 'blue', label: doctor ? 'Patients now' : 'Clients now', note: 'people in their care', value: d.lookingAfter }]),
        { Icon: CheckCircle, tone: 'green', label: `Your ${visit}s`, note: d.since ? `first on ${dayText(d.since)}` : 'none yet', value: d.done },
        { Icon: Star, tone: 'amber', label: 'Rating', note: d.reviews.average ? plural(d.reviews.count, 'rating') : 'not enough ratings yet', value: d.reviews.average ? Number(d.reviews.average).toFixed(1) : '—' },
        { Icon: Clock, tone: 'violet', label: 'Experience', note: d.years ? 'in practice' : 'not added yet', value: d.years ? plural(d.years, 'year') : '—' },
      ]} />
      <div className="hk-cols">
        <div className="hk-col">
          <Card title={`About ${d.name}`}>{d.bio ? <p className="cd-bio">{d.bio}</p> : <Blank icon={HI.Stethoscope} tone="blue" text="No introduction has been added yet." />}</Card>
          {d.specialties.length ? <Card title="Helps with">{chips(d.specialties)}</Card> : null}
          <Card title={`Your last ${visit}s`} action={{ label: 'All history', onClick: () => setTab('history') }}>
            {d.past.length ? <div className="hk-rows">{d.past.slice(0, 3).map(visitRow)}</div> : <Blank icon={HI.Calendar} tone="blue" text={`Your ${visit}s together will be listed here.`} />}
          </Card>
        </div>
        <div className="hk-col">
          <Card title={`Next ${visit}`}>
            {next ? <div className="hk-rows">{visitRow(next)}</div> : <Blank icon={HI.Calendar} tone="violet" text="Nothing booked." action={{ label: `Book a ${visit}`, onClick: book }} />}
          </Card>
          <Card title="Good to know">{d.practice.length ? <Facts rows={d.practice} /> : <Blank icon={HI.Stethoscope} tone="blue" text="Practice details have not been added yet." />}</Card>
          {d.contact.phone || d.contact.email ? (
            <Card title="Contact">
              <div className="cd-contact">
                {d.contact.phone ? <a href={`tel:${d.contact.phone.replace(/[^+\d]/g, '')}`}><Phone size={17} /> {d.contact.phone}</a> : null}
                {d.contact.email ? <a href={`mailto:${d.contact.email}`}><Mail size={17} /> {d.contact.email}</a> : null}
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </> : null}

    {tab === 'about' ? (
      <div className="hk-cols">
        <div className="hk-col">
          {d.background.length ? d.background.map(([k, v]) => <Card key={k} title={k}><p className="cd-bio">{v}</p></Card>) : <Card title="Background"><Blank icon={HI.Stethoscope} tone="blue" text="Education and work history have not been added yet." /></Card>}
          {d.approaches.length ? <Card title="How they work">{chips(d.approaches)}</Card> : null}
        </div>
        <div className="hk-col">
          <Card title="Licence" sub="You can check this with the licensing body"><Facts rows={d.licence} /></Card>
          {d.languages.length ? <Card title="Languages">{chips(d.languages)}</Card> : null}
        </div>
      </div>
    ) : null}

    {tab === 'history' ? (
      <div className="hk-cols">
        <div className="hk-col">
          <Card title="Booked" sub={d.upcoming.length ? plural(d.upcoming.length, visit) : undefined}>{d.upcoming.length ? <div className="hk-rows">{d.upcoming.map(visitRow)}</div> : <Blank icon={HI.Calendar} tone="violet" text="Nothing booked." action={{ label: `Book a ${visit}`, onClick: book }} />}</Card>
          <Card title={`Past ${visit}s`}>{d.past.length ? <div className="hk-rows">{d.past.map(visitRow)}</div> : <Blank icon={HI.Calendar} tone="blue" text={`Your past ${visit}s will be listed here.`} />}</Card>
        </div>
        <div className="hk-col">
          {doctor ? null : (
            <Card title="Your goals">{(care.goals || []).length ? <div className="hk-rows">{care.goals.map((g) => (
              <div key={g.id} className="hk-row"><span className="hk-ico hk-green"><Target size={17} /></span><span className="hk-row-text"><span className="hk-row-title">{g.title}</span><span className="cd-bar"><i style={{ width: `${Math.min(100, Number(g.progress) || 0)}%` }} /></span></span><strong>{Number(g.progress) || 0}%</strong></div>
            ))}</div> : <Blank icon={HI.Heartbeat} tone="emerald" text="Goals your therapist sets with you appear here." />}</Card>
          )}
          {doctor || (care.prescriptions || []).length ? (
            <Card title="Medicines prescribed" action={doctor ? { onClick: () => navigate('/dashboard/prescriptions') } : undefined}>{(care.prescriptions || []).length ? <div className="hk-rows">{care.prescriptions.slice(0, 8).map((r) => (
              <div key={r.id} className="hk-row"><span className="hk-ico hk-violet"><PillIcon size={17} /></span><span className="hk-row-text"><span className="hk-row-title">{r.medication}</span><span className="hk-row-sub">{[r.dosage, dayText(r.at)].filter(Boolean).join(', ')}</span></span></div>
            ))}</div> : <Blank icon={HI.Medicines} tone="violet" text="Medicines this doctor prescribes for you appear here." />}</Card>
          ) : null}
          {doctor || (care.tests || []).length ? (
            <Card title="Tests and scans asked for">{(care.tests || []).length ? <div className="hk-rows">{care.tests.slice(0, 8).map((t) => (
              <div key={t.id} className="hk-row"><span className="hk-ico hk-teal"><FlaskConical size={17} /></span><span className="hk-row-text"><span className="hk-row-title">{t.name || (t.type === 'scan' ? 'Scan' : 'Lab test')}</span><span className="hk-row-sub">{dayText(t.at)}</span></span><span className={`hk-pill is-${/complete/i.test(t.status) ? 'green' : 'blue'}`}>{/complete/i.test(t.status) ? 'Done' : /reject|cancel/i.test(t.status) ? 'Cancelled' : 'In progress'}</span></div>
            ))}</div> : <Blank icon={HI.MicroscopeWithSpecimen} tone="blue" text="Tests this doctor asks for appear here." />}</Card>
          ) : null}
        </div>
      </div>
    ) : null}

    {tab === 'times' ? (
      <div className="hk-cols">
        <div className="hk-col">
          <Card title="Open times" sub={d.hours ? `Usually works ${d.hours}` : undefined}>
            {d.freeDays.length ? <div className="cd-days">{d.freeDays.map((x) => <div key={x.day}><strong>{x.day}</strong>{chips(x.times)}</div>)}</div>
              : <Blank icon={HI.Calendar} tone="blue" text={doctor ? 'No open times are listed. You can still ask for a day and the doctor will reply.' : 'Pick a day on the booking page to see the free times.'} action={{ label: `Book a ${visit}`, onClick: book }} />}
          </Card>
        </div>
        <div className="hk-col">
          <Card title="Days away">{d.away.length ? <ul className="cd-away">{d.away.map((x) => <li key={x}>{x}</li>)}</ul> : <Blank icon={HI.Calendar} tone="emerald" text="No time off planned." />}</Card>
          {d.practice.length ? <Card title={`How you meet`}><Facts rows={d.practice.filter(([k]) => ['Ways to meet', 'Session length', 'Consultation fee', 'Session fee', 'Address'].includes(k))} /></Card> : null}
        </div>
      </div>
    ) : null}

    {tab === 'reviews' ? <Reviews d={d} doctor={doctor} id={id} reload={load} /> : null}
  </>);
}

function Reviews({ d, doctor, id, reload }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const send = async (e) => {
    e.preventDefault();
    if (!rating) { setNote('Choose the number of stars first.'); return; }
    setBusy(true); setNote('');
    try { await api(`/api/v1/doctors/${id}/reviews`, { method: 'POST', body: { patientId: getStoredUserId(), rating, comment: comment.trim() } }); await reload(); }
    catch (err) { setNote(err?.message || 'Your rating could not be saved. Please try again.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="hk-cols">
      <div className="hk-col">
        <Card title={doctor ? 'What patients say' : 'Your ratings'} sub={doctor ? 'Names are never shown' : 'Only you can see what you wrote'}>
          {d.reviews.rows.length ? <div className="cd-reviews">{d.reviews.rows.map((r, i) => (
            <article key={`${r.at}${i}`}><div><Stars value={r.rating} /><span>{dayText(r.at)}{doctor && r.mine ? ', by you' : ''}</span></div>{r.comment ? <p>{r.comment}</p> : null}</article>
          ))}</div> : <Blank icon={HI.Heartbeat} tone="rose" text={doctor ? 'No ratings yet.' : 'After a session you can rate how it went. Your ratings are kept here.'} />}
        </Card>
      </div>
      <div className="hk-col">
        <Card title="Overall">
          {d.reviews.average ? <div className="cd-score"><strong>{Number(d.reviews.average).toFixed(1)}</strong><div><Stars value={Number(d.reviews.average)} /><span>from {plural(d.reviews.count, 'rating')}</span></div></div>
            : <Blank icon={HI.Heartbeat} tone="amber" text={doctor ? 'The average appears after the first rating.' : 'The average appears once enough clients have rated, so nobody can be picked out.'} />}
        </Card>
        {d.reviews.canReview ? (
          <Card title={`Rate ${d.name}`} sub="Your name is not shown">
            <form className="cd-rate" onSubmit={send}>
              <Stars value={rating} onPick={setRating} />
              <label htmlFor="cd-comment">Anything to add? (optional)</label>
              <textarea id="cd-comment" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
              <button type="submit" className="hk-btn" disabled={busy}>{busy ? 'Sending…' : 'Send rating'}</button>
              {note ? <p role="alert">{note}</p> : null}
            </form>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

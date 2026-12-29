import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../../services/apiClient';
import Paged from './Paged';

/**
 * The pharmacist's formulary: medicines and interactions that every
 * prescription check runs against.
 *
 * Starter entries arrive as drafts. They are used for checks immediately but
 * every warning built on them is labelled "not yet reviewed" until approved
 * here. Editing an entry returns it to draft — an approval covers exactly the
 * content that was approved. Reference dosing is shown to doctors only as
 * written here; nothing generates it.
 *
 * One list serves every doctor, so only an appointed reviewer (a doctor or
 * pharmacist) changes it. Everyone else, administrators included, sends
 * suggestions. Administrators choose the reviewers.
 */
const EMPTY_DRUG = { genericName: '', brandNames: '', drugClass: '', allergyTerms: '', crossReactiveTerms: '', referenceDosing: '', notes: '' };
const EMPTY_RULE = { subjectA: '', subjectB: '', severity: 'major', effect: '', advice: '' };

export default function FormularyManager({ isAdmin = false }) {
  const [data, setData] = useState({ drugs: [], interactions: [] });
  const [tab, setTab] = useState('drugs');
  const [filter, setFilter] = useState('');
  const [drug, setDrug] = useState(null);
  const [rule, setRule] = useState(null);
  const [msg, setMsg] = useState('');
  const [failed, setFailed] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const form = useRef(null);

  const load = useCallback(async () => {
    const [d, a, s] = await Promise.all(['', '/access', '/suggestions'].map((p) => api(`/api/v1/ai/prescriptions/formulary${p}`).catch(() => null)));
    if (d) setData(d);
    setCanReview(Boolean(a?.canReview));
    if (Array.isArray(s)) setSuggestions(s);
  }, []);
  useEffect(() => { load(); }, [load]);

  const say = (text, bad = false) => { setMsg(text); setFailed(bad); };
  const open = (setter, value) => {
    setDrug(null); setRule(null); setter(value);
    setTimeout(() => form.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };
  const review = async (kind, id, status) => {
    try {
      const r = await api(`/api/v1/ai/prescriptions/formulary/${kind}/${id}/review`, { method: 'POST', body: { status } });
      say(r.message || (status === 'approved' ? 'Approved.' : 'Removed from the checks.'));
    } catch (e) { say(e?.message || 'Could not save.', true); }
    load();
  };
  const saveDrug = async () => {
    try { const r = await api('/api/v1/ai/prescriptions/formulary/drugs', { method: 'POST', body: drug }); say(r.message); setDrug(null); load(); }
    catch (e) { say(e?.message || 'Could not save.', true); }
  };
  const saveRule = async () => {
    try { const r = await api('/api/v1/ai/prescriptions/formulary/interactions', { method: 'POST', body: rule }); say(r.message); setRule(null); load(); }
    catch (e) { say(e?.message || 'Could not save.', true); }
  };

  const q = filter.trim().toLowerCase();
  const drugs = data.drugs.filter((d) => !q || `${d.generic_name} ${d.brand_names} ${d.drug_class}`.toLowerCase().includes(q));
  const rules = data.interactions.filter((r) => !q || `${r.subject_a} ${r.subject_b} ${r.effect}`.toLowerCase().includes(q));
  const pending = data.drugs.filter((d) => d.status === 'draft').length + data.interactions.filter((r) => r.status === 'draft').length;

  const waiting = suggestions.filter((x) => x.status === 'pending').length;
  const saveLabel = canReview ? 'Save as draft' : 'Send suggestion';
  const removeLabel = canReview ? 'Remove' : 'Suggest removal';
  const seesAll = isAdmin || canReview;

  return (
    <div style={S.page}>
      <h1 style={S.h1}>Formulary</h1>
      <p style={S.lead}>
        Every prescription check — interactions, duplicates, allergies — runs against this list. {pending} entr{pending === 1 ? 'y is' : 'ies are'} waiting
        for medical review. Medicines not listed here are reported to doctors as “not checked”.
      </p>
      <p style={S.lead}>
        {canReview
          ? 'You are a medical reviewer: your approval changes the warnings every doctor on NessaHub sees.'
          : 'You can suggest additions, changes and removals. A medical reviewer checks each one, and doctors see no change until it is approved.'}
      </p>
      {isAdmin ? <Reviewers /> : null}
      <div style={S.bar}>
        {['drugs', 'interactions', 'suggestions'].map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} style={{ ...S.tab, ...(tab === t ? S.tabOn : null) }}>
            {t === 'drugs' ? `Medicines (${data.drugs.length})` : t === 'interactions' ? `Interactions (${data.interactions.length})`
              : seesAll ? `Suggestions waiting (${waiting})` : `My suggestions (${suggestions.length})`}
          </button>
        ))}
        {tab !== 'suggestions' ? <>
          <input style={{ ...S.input, maxWidth: 260 }} placeholder="Search" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <button type="button" style={S.primary} onClick={() => (tab === 'drugs' ? open(setDrug, { ...EMPTY_DRUG }) : open(setRule, { ...EMPTY_RULE }))}>
            + {canReview ? 'Add' : 'Suggest'} {tab === 'drugs' ? 'medicine' : 'interaction'}
          </button>
        </> : null}
      </div>
      {msg ? <p role="status" style={{ ...S.msg, ...(failed ? { color: '#b91c1c' } : null) }}>{msg}</p> : null}
      <div ref={form} />

      {drug ? (
        <div style={S.card}>
          <div style={S.grid}>
            {[['genericName', 'Generic name *'], ['brandNames', 'Brand names (comma-separated)'], ['drugClass', 'Class (e.g. NSAID)'],
              ['allergyTerms', 'Allergy words (e.g. penicillin)'], ['crossReactiveTerms', 'Cross-reactive allergy words']].map(([k, ph]) => (
              <input key={k} style={S.input} placeholder={ph} value={drug[k] || ''} onChange={(e) => setDrug({ ...drug, [k]: e.target.value })} />
            ))}
          </div>
          <textarea rows={3} style={{ ...S.input, width: '100%', marginTop: '0.5rem' }} placeholder="Reference dosing (shown to doctors exactly as written)"
            value={drug.referenceDosing || ''} onChange={(e) => setDrug({ ...drug, referenceDosing: e.target.value })} />
          <div style={S.row}><button type="button" style={S.primary} onClick={saveDrug}>{saveLabel}</button>
            <button type="button" style={S.ghost} onClick={() => setDrug(null)}>Cancel</button></div>
        </div>
      ) : null}
      {rule ? (
        <div style={S.card}>
          <div style={S.grid}>
            <input style={S.input} placeholder="Medicine A (generic, or class:NSAID)" value={rule.subjectA} onChange={(e) => setRule({ ...rule, subjectA: e.target.value })} />
            <input style={S.input} placeholder="Medicine B (generic, or class:…)" value={rule.subjectB} onChange={(e) => setRule({ ...rule, subjectB: e.target.value })} />
            <select style={S.input} value={rule.severity} onChange={(e) => setRule({ ...rule, severity: e.target.value })}>
              <option value="contraindicated">Contraindicated</option><option value="major">Major</option><option value="moderate">Moderate</option>
            </select>
          </div>
          <input style={{ ...S.input, width: '100%', marginTop: '0.5rem' }} placeholder="Effect *" value={rule.effect} onChange={(e) => setRule({ ...rule, effect: e.target.value })} />
          <input style={{ ...S.input, width: '100%', marginTop: '0.5rem' }} placeholder="Advice to the prescriber" value={rule.advice} onChange={(e) => setRule({ ...rule, advice: e.target.value })} />
          <div style={S.row}><button type="button" style={S.primary} onClick={saveRule}>{saveLabel}</button>
            <button type="button" style={S.ghost} onClick={() => setRule(null)}>Cancel</button></div>
        </div>
      ) : null}

      {tab === 'suggestions' ? (
        <Suggestions items={suggestions} canReview={canReview} seesAll={seesAll} onDone={(text, bad) => { say(text, bad); load(); }} />
      ) : tab === 'drugs' ? <Paged items={drugs}>{(drugs) => drugs.map((d) => (
        <div key={d.id} style={S.item}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div><b>{d.generic_name}</b> <span style={S.muted}>{d.drug_class}{d.brand_names ? ` · ${d.brand_names}` : ''}</span></div>
            <div style={S.muted}>Allergy words: {d.allergy_terms || '—'}{d.cross_reactive_terms ? ` · cross: ${d.cross_reactive_terms}` : ''}</div>
            <div style={S.muted}>Reference dosing: {d.reference_dosing || <i>not written yet</i>}</div>
          </div>
          <Status s={d.status} by={d.reviewed_by} />
          <button type="button" style={S.ghost} onClick={() => open(setDrug, { genericName: d.generic_name, brandNames: d.brand_names || '', drugClass: d.drug_class || '',
            allergyTerms: d.allergy_terms || '', crossReactiveTerms: d.cross_reactive_terms || '', referenceDosing: d.reference_dosing || '', notes: d.notes || '' })}>{canReview ? 'Edit' : 'Suggest change'}</button>
          {canReview && d.status !== 'approved' ? <button type="button" style={S.primary} onClick={() => review('drugs', d.id, 'approved')}>Approve</button> : null}
          {d.status !== 'retired' ? <button type="button" style={S.ghost} onClick={() => review('drugs', d.id, 'retired')}>{removeLabel}</button> : null}
        </div>
      ))}</Paged> : <Paged items={rules}>{(rules) => rules.map((r) => (
        <div key={r.id} style={S.item}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div><b>{r.subject_a}</b> + <b>{r.subject_b}</b> · <span style={{ color: r.severity === 'moderate' ? '#7a5b06' : '#8f1d17', fontWeight: 700 }}>{r.severity}</span></div>
            <div style={S.muted}>{r.effect}{r.advice ? ` — ${r.advice}` : ''}</div>
          </div>
          <Status s={r.status} by={r.reviewed_by} />
          <button type="button" style={S.ghost} onClick={() => open(setRule, { subjectA: r.subject_a, subjectB: r.subject_b, severity: r.severity,
            effect: r.effect || '', advice: r.advice || '' })}>{canReview ? 'Edit' : 'Suggest change'}</button>
          {canReview && r.status !== 'approved' ? <button type="button" style={S.primary} onClick={() => review('interactions', r.id, 'approved')}>Approve</button> : null}
          {r.status !== 'retired' ? <button type="button" style={S.ghost} onClick={() => review('interactions', r.id, 'retired')}>{removeLabel}</button> : null}
        </div>
      ))}</Paged>}
    </div>
  );
}

const FIELDS = {
  brandNames: 'Brand names', drugClass: 'Class', allergyTerms: 'Allergy words', crossReactiveTerms: 'Cross-reactive words',
  referenceDosing: 'Reference dosing', notes: 'Notes', severity: 'Severity', effect: 'Effect', advice: 'Advice',
};
const OUTCOME = { pending: ['Waiting for review', '#8a4b09'], approved: ['Approved', '#12602f'], rejected: ['Not accepted', '#8f1d17'] };

/** What a suggestion would change, old beside new, and the reviewer's decision. */
function Suggestions({ items, canReview, seesAll, onDone }) {
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState('');
  const decide = async (id, approve) => {
    setBusy(id);
    try {
      await api(`/api/v1/ai/prescriptions/formulary/suggestions/${id}/decision`, { method: 'POST', body: { approve, note: notes[id] || '' } });
      onDone(approve ? 'Approved. The list is updated for every doctor.' : 'Declined. The list is unchanged.');
    } catch (e) { onDone(e?.message || 'Could not save.', true); }
    setBusy('');
  };
  if (!items.length) return <p style={S.lead}>{seesAll ? 'No suggestions are waiting.' : 'You have not suggested anything yet.'}</p>;
  return <Paged items={items}>{(page) => page.map((x) => {
    const changes = x.action === 'remove' ? [] : Object.keys(FIELDS).filter((k) => (x.suggested?.[k] || '') !== (x.current?.[k] || ''));
    const [label, color] = OUTCOME[x.status] || [x.status, '#64748b'];
    return (
      <div key={x.id} style={{ ...S.item, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div><b>{x.action === 'remove' ? 'Remove' : x.current ? 'Change' : 'Add'}: {x.label}</b></div>
          <div style={S.muted}>{seesAll ? `${x.suggestedBy || 'Unknown'} · ` : ''}{new Date(x.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
          {x.action === 'remove' ? <>
            {Object.keys(FIELDS).filter((k) => x.current?.[k]).map((k) => <div key={k} style={S.muted}>{FIELDS[k]}: {x.current[k]}</div>)}
            <div style={S.muted}>Doctors would no longer be warned from this entry.</div>
          </> : null}
          {changes.map((k) => (
            <div key={k} style={S.muted}>{FIELDS[k]}: {x.current ? <><s>{x.current[k] || 'empty'}</s> → </> : null}<b style={{ color: '#0f172a' }}>{x.suggested?.[k] || 'empty'}</b></div>
          ))}
          {x.action !== 'remove' && !changes.length ? <div style={S.muted}>{x.current ? 'Same content as now.' : 'Name only.'}</div> : null}
          {x.note ? <div style={S.muted}>Reviewer: {x.note}</div> : null}
        </div>
        {canReview && x.status === 'pending' ? (
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input style={S.input} maxLength={300} placeholder="Note to them (optional)" aria-label="Note to the person who suggested it"
              value={notes[x.id] || ''} onChange={(e) => setNotes({ ...notes, [x.id]: e.target.value })} />
            <button type="button" style={S.primary} disabled={busy === x.id} onClick={() => decide(x.id, true)}>Approve</button>
            <button type="button" style={S.ghost} disabled={busy === x.id} onClick={() => decide(x.id, false)}>Decline</button>
          </div>
        ) : <span style={{ fontSize: '0.75rem', fontWeight: 700, color }}>{label}</span>}
      </div>
    );
  })}</Paged>;
}

/** Administrators appoint the medical people who decide; they do not decide themselves. */
function Reviewers() {
  const EMPTY = { email: '', licensedName: '', licenceNo: '' };
  const [list, setList] = useState(null);
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => api('/api/v1/ai/prescriptions/formulary/reviewers').then(setList).catch(() => setList([])), []);
  useEffect(() => { load(); }, [load]);
  const run = async (path, options) => {
    try { setErr(''); await api(`/api/v1/ai/prescriptions/formulary/reviewers${path}`, options); setF(null); load(); }
    catch (e) { setErr(e?.message || 'Could not save.'); }
  };
  if (!list) return null;
  return (
    <div style={S.card}>
      <b>Medical reviewers</b>
      <div style={S.muted}>Doctors or pharmacists who approve changes to this list. Only they can approve or remove entries.</div>
      {list.length === 0 ? <p style={{ ...S.msg, color: '#8a4b09' }}>No reviewer yet, so suggestions will wait. Please appoint one.</p> : null}
      {list.map((r) => (
        <div key={r.id} style={{ ...S.row, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ flex: 1, minWidth: 200 }}><b>{r.licensed_name}</b> <span style={S.muted}>· licence {r.licence_no} · {r.role} · {r.email}</span></span>
          <button type="button" style={S.ghost} onClick={() => run(`/${r.id}`, { method: 'DELETE' })}>End appointment</button>
        </div>
      ))}
      {f ? (
        <div style={{ marginTop: '0.6rem' }}>
          <div style={S.grid}>
            {[['email', 'Their NessaHub account email'], ['licensedName', "Doctor's or pharmacist's full name"], ['licenceNo', 'Licence number']].map(([k, ph]) => (
              <input key={k} style={S.input} placeholder={ph} aria-label={ph} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            ))}
          </div>
          <div style={S.row}><button type="button" style={S.primary} onClick={() => run('', { method: 'POST', body: f })}>Appoint</button>
            <button type="button" style={S.ghost} onClick={() => { setF(null); setErr(''); }}>Cancel</button></div>
        </div>
      ) : <div style={S.row}><button type="button" style={S.ghost} onClick={() => setF(EMPTY)}>+ Appoint a reviewer</button></div>}
      {err ? <p role="alert" style={{ ...S.msg, color: '#b91c1c' }}>{err}</p> : null}
    </div>
  );
}

function Status({ s, by }) {
  const c = s === 'approved' ? '#12602f' : s === 'retired' ? '#64748b' : '#8a4b09';
  return <span style={{ fontSize: '0.75rem', fontWeight: 700, color: c, whiteSpace: 'nowrap' }}>
    {s === 'draft' ? 'Not reviewed' : s === 'retired' ? 'removed' : s}{s === 'approved' && by ? ` · ${by}` : ''}</span>;
}

const S = {
  page: { padding: '1.5rem' },
  h1: { margin: 0, fontSize: '1.3rem', fontWeight: 800 },
  lead: { fontSize: '0.86rem', color: '#475569', lineHeight: 1.55 },
  bar: { display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap', margin: '0.8rem 0' },
  tab: { padding: '0.4rem 0.8rem', borderRadius: 999, border: '1px solid #cbd5e1', background: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' },
  tabOn: { background: '#0f172a', color: '#fff', borderColor: '#0f172a' },
  input: { padding: '0.45rem 0.65rem', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: '0.84rem', fontFamily: 'inherit', boxSizing: 'border-box' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem' },
  card: { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '0.9rem', marginBottom: '0.8rem' },
  item: { display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '0.6rem 0.8rem', marginBottom: '0.45rem', fontSize: '0.85rem' },
  muted: { fontSize: '0.78rem', color: '#64748b' },
  row: { display: 'flex', gap: '0.5rem', marginTop: '0.6rem' },
  primary: { padding: '0.4rem 0.8rem', borderRadius: 8, border: 'none', background: '#1e6bb8', color: '#fff', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' },
  ghost: { padding: '0.4rem 0.8rem', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer' },
  msg: { fontSize: '0.84rem', color: '#166534' },
};

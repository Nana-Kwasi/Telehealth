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
 * suggestions. Administrators choose the reviewers. The reviewer also has an AI
 * helper that points things out; it never approves, declines or edits.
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
  const ai = useAiHelper(canReview);

  const load = useCallback(async () => {
    const [d, a, s] = await Promise.all(['', '/access', '/suggestions'].map((p) => api(`/api/v1/ai/prescriptions/formulary${p}`).catch(() => null)));
    if (d) setData(d);
    setCanReview(Boolean(a?.canReview));
    if (Array.isArray(s)) setSuggestions(s);
  }, []);
  useEffect(() => { load(); }, [load]);

  // The reviewer can bring what the AI helper questioned to the top.
  const [concernsFirst, setConcernsFirst] = useState(false);
  const ordered = (list) => (concernsFirst ? [...list].sort((a, b) => rankOf(ai.notes[b.id]) - rankOf(ai.notes[a.id])) : list);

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
  const drugs = ordered(data.drugs.filter((d) => !q || `${d.generic_name} ${d.brand_names} ${d.drug_class}`.toLowerCase().includes(q)));
  const rules = ordered(data.interactions.filter((r) => !q || `${r.subject_a} ${r.subject_b} ${r.effect}`.toLowerCase().includes(q)));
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
      {canReview ? (
        <AiHelper ai={ai} concernsFirst={concernsFirst} setConcernsFirst={setConcernsFirst}
          entries={[
            ...suggestions.filter((x) => x.status === 'pending').map((x) => ['suggestions', x.id]),
            ...data.drugs.filter((d) => d.status === 'draft').map((d) => ['drugs', d.id]),
            ...data.interactions.filter((r) => r.status === 'draft').map((r) => ['interactions', r.id]),
          ]}
          onAdd={(m) => { setTab('drugs'); open(setDrug, { ...EMPTY_DRUG, ...m }); }} />
      ) : null}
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
        <Suggestions items={suggestions} canReview={canReview} ai={ai} seesAll={seesAll} onDone={(text, bad) => { say(text, bad); load(); }} />
      ) : tab === 'drugs' ? <Paged items={drugs}>{(drugs) => drugs.map((d) => (
        <div key={d.id} style={S.item}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div><b>{d.generic_name}</b> <span style={S.muted}>{d.drug_class}{d.brand_names ? ` · ${d.brand_names}` : ''}</span></div>
            <div style={S.muted}>Allergy words: {d.allergy_terms || '—'}{d.cross_reactive_terms ? ` · cross: ${d.cross_reactive_terms}` : ''}</div>
            <div style={S.muted}>Reference dosing: {d.reference_dosing || <i>not written yet</i>}</div>
            <AiNote ai={ai} kind="drugs" id={d.id} show={canReview && d.status !== 'retired'} />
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
            <AiNote ai={ai} kind="interactions" id={r.id} show={canReview && r.status !== 'retired'} />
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
function Suggestions({ items, canReview, ai, seesAll, onDone }) {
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
          <AiNote ai={ai} kind="suggestions" id={x.id} show={canReview && x.status === 'pending'} />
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

// ── The AI helper (reviewers only). It advises; the buttons beside it decide. ──

const rankOf = (n) => (n ? { careful: 3, unsure: 2, ok: 0 }[n.verdict] ?? 1 : 1);
const AI_LOOK = {
  ok: ['Looks right', '#12602f', '#ecfdf3', '#bbf7d0'],
  careful: ['Check this', '#8a4b09', '#fff7ed', '#fed7aa'],
  unsure: ['Not sure', '#475569', '#f8fafc', '#e2e8f0'],
};

function useAiHelper(on) {
  const [notes, setNotes] = useState({});
  const [checking, setChecking] = useState({});
  const [progress, setProgress] = useState(null);
  const stop = useRef(false);
  useEffect(() => {
    if (!on) return undefined;
    api('/api/v1/ai/prescriptions/formulary/ai-notes').then((n) => setNotes(n || {})).catch(() => {});
    return () => { stop.current = true; };
  }, [on]);

  const check = async (kind, id) => {
    setChecking((c) => ({ ...c, [id]: true }));
    let note;
    try { note = await api(`/api/v1/ai/prescriptions/formulary/${kind}/${id}/ai-check`, { method: 'POST' }); }
    catch (e) { note = { verdict: 'unsure', note: e?.message || 'The AI helper could not check this one.' }; }
    setNotes((n) => ({ ...n, [id]: note }));
    setChecking((c) => ({ ...c, [id]: false }));
  };
  // Four at a time, so 71 entries take seconds without flooding the server.
  const checkAll = async (entries) => {
    const queue = [...entries];
    const total = queue.length;
    let done = 0;
    stop.current = false;
    setProgress({ done, total });
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (queue.length && !stop.current) {
        const [kind, id] = queue.shift();
        await check(kind, id);
        done += 1;
        setProgress({ done, total });
      }
    }));
    setProgress(null);
  };
  return { notes, checking, progress, check, checkAll, cancel: () => { stop.current = true; } };
}

function AiNote({ ai, kind, id, show }) {
  if (!show) return null;
  const n = ai.notes[id];
  if (!n) {
    return <button type="button" style={S.aiAsk} disabled={ai.checking[id]} onClick={() => ai.check(kind, id)}>✦ {ai.checking[id] ? 'Checking…' : 'Ask the AI helper'}</button>;
  }
  const [label, color, bg, border] = AI_LOOK[n.verdict] || AI_LOOK.unsure;
  return (
    <div style={{ ...S.aiNote, background: bg, borderColor: border }}>
      <b style={{ color }}>✦ AI: {label}.</b> {n.note}{' '}
      <button type="button" style={S.aiAgain} disabled={ai.checking[id]} onClick={() => ai.check(kind, id)}>{ai.checking[id] ? 'Checking…' : 'Check again'}</button>
    </div>
  );
}

function AiHelper({ ai, entries, concernsFirst, setConcernsFirst, onAdd }) {
  const [missing, setMissing] = useState(null);
  const [looking, setLooking] = useState(false);
  const left = entries.filter(([, id]) => !ai.notes[id]);
  const concerns = entries.filter(([, id]) => ai.notes[id]?.verdict === 'careful').length;
  const look = async () => {
    setLooking(true);
    setMissing(await api('/api/v1/ai/prescriptions/formulary/ai-missing', { method: 'POST' }).catch((e) => ({ error: e?.message || 'Could not look for missing medicines.' })));
    setLooking(false);
  };
  return (
    <div style={{ ...S.card, borderColor: '#c7dcf3', background: '#f7fbff' }}>
      <b>✦ AI helper</b>
      <div style={S.muted}>
        It points out what to look at before you decide. It can be wrong, and “looks right” is not an approval: only your Approve or Decline changes anything.
      </div>
      <div style={{ ...S.row, flexWrap: 'wrap', alignItems: 'center' }}>
        {ai.progress ? <>
          <span role="status" style={{ fontSize: '0.82rem', fontWeight: 700 }}>Checked {ai.progress.done} of {ai.progress.total}…</span>
          <button type="button" style={S.ghost} onClick={ai.cancel}>Stop</button>
        </> : left.length ? (
          <button type="button" style={S.primary} onClick={() => ai.checkAll(left)}>Check {left.length === entries.length ? 'everything' : 'the other'} {left.length} waiting</button>
        ) : <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#12602f' }}>Everything waiting has a note.</span>}
        <button type="button" style={S.ghost} disabled={looking} onClick={look}>{looking ? 'Looking…' : 'What is missing from the list?'}</button>
        {Object.keys(ai.notes).length ? (
          <label style={{ fontSize: '0.82rem', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" checked={concernsFirst} onChange={(e) => setConcernsFirst(e.target.checked)} /> Show “check this” first{concerns ? ` (${concerns})` : ''}
          </label>
        ) : null}
      </div>
      {missing?.error ? <p role="alert" style={{ ...S.msg, color: '#b91c1c' }}>{missing.error}</p> : null}
      {missing && !missing.error ? (
        <div style={{ marginTop: '0.7rem' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>Prescribed on NessaHub this year but not in the list</div>
          {missing.prescribed.length === 0 ? <div style={S.muted}>None. Every medicine prescribed here is known.</div> : missing.prescribed.map((m) => (
            <Idea key={m.name} name={m.name} text={`prescribed ${m.times} time${m.times === 1 ? '' : 's'}`} onAdd={() => onAdd({ genericName: m.name })} />
          ))}
          <div style={{ fontSize: '0.84rem', fontWeight: 700, marginTop: '0.6rem' }}>AI ideas: often prescribed in Ghana</div>
          {!missing.aiAnswered ? <div style={S.muted}>The AI helper could not answer. Try again.</div> : missing.ideas.map((m) => (
            <Idea key={m.genericName} name={m.genericName} text={`${m.drugClass} · ${m.why}`}
              onAdd={() => onAdd({ genericName: m.genericName, drugClass: m.drugClass, allergyTerms: m.allergyTerms })} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Idea({ name, text, onAdd }) {
  return (
    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', padding: '0.35rem 0', borderTop: '1px solid #e2ecf6' }}>
      <span style={{ flex: 1, minWidth: 0, fontSize: '0.84rem' }}><b>{name}</b> <span style={S.muted}>{text}</span></span>
      <button type="button" style={S.ghost} onClick={onAdd}>Fill in the form</button>
    </div>
  );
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
  aiAsk: { marginTop: 6, padding: '0.2rem 0.55rem', borderRadius: 999, border: '1px solid #c7dcf3', background: '#f7fbff', color: '#1e6bb8', fontWeight: 700, fontSize: '0.74rem', cursor: 'pointer' },
  aiNote: { marginTop: 6, padding: '0.4rem 0.6rem', borderRadius: 8, border: '1px solid', fontSize: '0.79rem', lineHeight: 1.5, color: '#334155' },
  aiAgain: { border: 'none', background: 'none', padding: 0, color: '#1e6bb8', fontWeight: 600, fontSize: '0.75rem', cursor: 'pointer', textDecoration: 'underline' },
  msg: { fontSize: '0.84rem', color: '#166534' },
};

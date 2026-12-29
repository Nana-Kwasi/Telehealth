import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle, X, Sparkles, HelpCircle, ArrowUp } from 'lucide-react';
import { api } from '../../services/apiClient';
import FaqSection from './FaqSection';
import './PublicHelp.css';

/**
 * Floating help for visitors: a button on every public page until someone signs
 * in or signs up (App renders it only without a session), opening a window
 * with two tabs — "Ask Ness" (answers from the FAQ, guide, policies and
 * provider onboarding documents only, POST /api/v1/help/ask) and the FAQ. Matches the app's PublicHelpFab.
 */
const SUGGESTIONS = [
  'How do I book a doctor?',
  'How do I join as a doctor or therapist?',
  'What is your refund policy?',
  'Is my information private?',
  'Can teenagers use NessaHub?',
];

const SPOT_KEY = 'nessa.loginHelpSpot';

/** On the login page the help button can be dragged clear of the form; it stays where it is left. */
function useDraggable(enabled) {
  const ref = useRef(null);
  const drag = useRef(null);
  const moved = useRef(false);
  const [spot, setSpot] = useState(() => { try { return JSON.parse(localStorage.getItem(SPOT_KEY)); } catch { return null; } });
  const [, resized] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    const on = () => resized((n) => n + 1);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, [enabled]);
  if (!enabled) return { ref, moved, props: {} };
  const inside = ({ x, y }) => ({
    x: Math.min(window.innerWidth - (ref.current?.offsetWidth || 160) - 8, Math.max(8, x)),
    y: Math.min(window.innerHeight - (ref.current?.offsetHeight || 58) - 8, Math.max(8, y)),
  });
  const placed = Number.isFinite(spot?.x) && Number.isFinite(spot?.y) ? inside(spot) : null;
  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    if (moved.current && spot) { try { localStorage.setItem(SPOT_KEY, JSON.stringify(inside(spot))); } catch { /* private mode */ } }
  };
  return {
    ref,
    moved,
    props: {
      style: { touchAction: 'none', ...(placed ? { left: placed.x, top: placed.y, bottom: 'auto' } : null) },
      onPointerDown: (e) => {
        const r = ref.current.getBoundingClientRect();
        drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY };
        moved.current = false;
        ref.current.setPointerCapture?.(e.pointerId);
      },
      onPointerMove: (e) => {
        const d = drag.current;
        // Only a real movement is a drag, so a click still opens the help.
        if (!d || (!moved.current && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6)) return;
        moved.current = true;
        setSpot(inside({ x: e.clientX - d.dx, y: e.clientY - d.dy }));
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}

export default function PublicHelp() {
  const { pathname } = useLocation();
  const spot = useDraggable(pathname === '/login');
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('ask');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [thread, setThread] = useState([]);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [thread, busy]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const ask = async (text) => {
    const question = (text ?? q).trim();
    if (!question || busy) return;
    setQ('');
    setBusy(true);
    // The last few turns, so a follow-up like "and for a pharmacy?" is understood.
    const history = thread.slice(-6).map((m) => ({ role: m.role === 'me' ? 'user' : 'assistant', text: m.text }));
    setThread((t) => [...t, { role: 'me', text: question }]);
    try {
      const d = await api('/api/v1/help/ask', { method: 'POST', body: { question, audience: 'visitor', history }, authenticated: false });
      setThread((t) => [...t, { role: 'ness', text: d.answer, related: d.related || [], sources: d.sources || [], limited: d.limited }]);
    } catch (err) {
      setThread((t) => [...t, { role: 'ness', text: err?.message || 'Ness could not answer right now. Please try again shortly.', related: [] }]);
    } finally { setBusy(false); }
  };

  return (
    <>
      {!open ? (
        <button type="button" className="ph-fab" ref={spot.ref} {...spot.props}
          onClick={() => { if (spot.moved.current) { spot.moved.current = false; return; } setOpen(true); }} aria-label="Help: ask Ness or read the FAQ">
          <MessageCircle size={26} />
          <span className="ph-fab-dot" aria-hidden="true">?</span>
          <span className="ph-fab-label">Need help?</span>
        </button>
      ) : null}

      {open ? (
        <div className="ph-panel" role="dialog" aria-modal="false" aria-label="Help and questions">
          <div className="ph-head">
            <div className="ph-head-row">
              <span className="ph-head-icon"><Sparkles size={18} /></span>
              <div className="ph-head-text">
                <strong>Help &amp; questions</strong>
                <span>Ask Ness, or browse the FAQ</span>
              </div>
              <button type="button" className="ph-close" onClick={() => setOpen(false)} aria-label="Close help"><X size={22} /></button>
            </div>
            <div className="ph-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'ask'} className={tab === 'ask' ? 'on' : ''} onClick={() => setTab('ask')}>
                <MessageCircle size={15} /> Ask Ness
              </button>
              <button type="button" role="tab" aria-selected={tab === 'faq'} className={tab === 'faq' ? 'on' : ''} onClick={() => setTab('faq')}>
                <HelpCircle size={15} /> FAQ
              </button>
            </div>
          </div>

          {tab === 'faq' ? (
            <div className="ph-body">
              <FaqSection audience="visitor" showAsk={false} bare title="All questions" />
            </div>
          ) : (
            <>
              <div className="ph-body ph-thread" aria-live="polite">
                <div className="ph-bubble ness">
                  Hi, I'm Ness. Ask me anything about using NessaHub — booking, therapy, payments,
                  our policies, or joining as a doctor, therapist, pharmacy, lab or scan centre. I can't see accounts or give medical advice.
                </div>
                {thread.length === 0 ? (
                  <div className="ph-chips">
                    {SUGGESTIONS.map((t) => <button key={t} type="button" className="ph-chip" onClick={() => ask(t)}>{t}</button>)}
                  </div>
                ) : null}
                {thread.map((m, i) => (
                  <div key={i} className={`ph-bubble ${m.role}`}>
                    {m.text}
                    {m.sources?.length ? (
                      <p className="ph-sources">Read more: {m.sources.map((x, n) => (
                        <React.Fragment key={x.url}>{n ? ', ' : ''}<a href={x.url} target="_blank" rel="noopener noreferrer">{x.title}</a></React.Fragment>
                      ))}</p>
                    ) : null}
                    {m.related?.length ? (
                      <div className="ph-chips">
                        {m.related.map((r) => <button key={r.id} type="button" className="ph-chip" onClick={() => setTab('faq')}>{r.question}</button>)}
                      </div>
                    ) : null}
                    {m.limited ? <p className="ph-note">You've asked a lot today, so this is the closest answer in our help pages.</p> : null}
                  </div>
                ))}
                {busy ? <div className="ph-bubble ness ph-typing"><span /><span /><span /></div> : null}
                <div ref={endRef} />
              </div>
              <form className="ph-input" onSubmit={(e) => { e.preventDefault(); ask(); }}>
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Ask Ness a question…"
                  maxLength={500}
                  aria-label="Ask Ness a question about NessaHub"
                />
                <button type="submit" disabled={busy || !q.trim()} aria-label="Send"><ArrowUp size={18} /></button>
              </form>
            </>
          )}
        </div>
      ) : null}
    </>
  );
}

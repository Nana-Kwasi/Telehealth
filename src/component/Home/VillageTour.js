import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft, ArrowRight, BellRing, BookOpen, Brain, CalendarCheck, ClipboardCheck, FileSearch, FlaskConical, FolderHeart,
  HeartHandshake, HeartPulse, KeyRound, MessageCircle, Pill, ScanLine, ShieldCheck, Sparkles, Stethoscope, Store, Umbrella, Users, Wallet, X,
} from 'lucide-react';
import { POLICIES_ACCEPTED_EVENT, policiesAccepted } from '../Common/PolicyConsentGate';
import './VillageTour.css';

/** The houses, clockwise from the top. x and y are percentages of the picture. */
const HOUSES = [
  { key: 'ai', label: 'Ness AI', Icon: Sparkles, color: '#7a46d8', tint: '#efe7fd', x: 50, y: 13 },
  { key: 'therapy', label: 'Therapy', Icon: HeartHandshake, color: '#2c8a4e', tint: '#dff4e6', x: 80, y: 27 },
  { key: 'medical', label: 'Doctors', Icon: Stethoscope, color: '#1e6bb8', tint: '#e0edfa', x: 87, y: 57 },
  { key: 'pharmacy', label: 'Pharmacy', Icon: Pill, color: '#c8406a', tint: '#fce4ec', x: 67, y: 82 },
  { key: 'lab', label: 'Lab', Icon: FlaskConical, color: '#0c8584', tint: '#d9f3f2', x: 33, y: 82 },
  { key: 'scan', label: 'Scans', Icon: ScanLine, color: '#4a55c9', tint: '#e5e7fb', x: 13, y: 57 },
  { key: 'insurance', label: 'Insurance', Icon: Umbrella, color: '#b8660b', tint: '#fdeed5', x: 20, y: 27 },
];

/** One step per house, with a beginning and an end. Every line is something the system does today. */
const STEPS = [
  { title: 'Welcome to your health village', body: 'In a village, everyone who can help you lives close by. NessaHub brings them together, with you in the middle.',
    points: [[Users, 'One account for all your care'], [ShieldCheck, 'Your record is private, and every access is logged']] },
  { house: 'ai', title: 'Ness, your guide', body: 'Ask Ness anything about NessaHub, day or night. Tell it how you feel and it checks for emergency warning signs.',
    points: [[MessageCircle, 'Answers in plain words'], [ShieldCheck, 'Ness helps. A licensed person decides']] },
  { house: 'therapy', title: 'Someone to talk to', body: 'Meet a licensed therapist by video, audio or chat. Come alone, with your partner, or for your teenager.',
    points: [[BookOpen, 'A private journal, moods and goals'], [Brain, 'Psychiatry, when medicine can help']] },
  { house: 'medical', title: 'A doctor, from home', body: 'Book a licensed doctor and talk by video. Your history and vitals are already there when the call begins.',
    points: [[FileSearch, 'A second opinion before you decide'], [CalendarCheck, 'Follow-up stays in the same place']] },
  { house: 'pharmacy', title: 'Your medicine, ready', body: 'Your prescription is checked against your allergies and other medicines, then sent to a pharmacy branch.',
    points: [[KeyRound, 'Show your pickup code to collect'], [BellRing, 'Reminders when a dose is due']] },
  { house: 'lab', title: 'Tests that find their way back', body: 'Your doctor sends the request to a licensed laboratory, and the result returns to them.',
    points: [[Stethoscope, 'Your doctor reviews it first'], [FolderHeart, 'Then it joins your health record']] },
  { house: 'scan', title: 'Scans, the same simple way', body: 'Imaging requests go to a licensed scan centre. The report comes back to the doctor who asked for it.',
    points: [[ClipboardCheck, 'The order and the report in one place'], [FolderHeart, 'Kept beside your lab results']] },
  { house: 'insurance', title: 'Your cover, handled', body: 'If your insurer works with us, your cover is checked and claims are sent for you.',
    points: [[Umbrella, 'Add your insurance once'], [Wallet, 'No insurance? Use mobile money or card']] },
  { all: true, title: 'One village, working together', body: 'Everyone who looks after you works from the same record, so you never start again.',
    story: [[Stethoscope, '#1e6bb8', 'You talk to a doctor or therapist'], [Store, '#c8406a', 'The pharmacy prepares your medicine'], [FlaskConical, '#0c8584', 'Lab and scan results come back'], [Umbrella, '#b8660b', 'Your insurance is taken care of'], [Sparkles, '#7a46d8', 'Ness is there in between']] },
];

const HOUSE_PATH = 'M36 5 C38 5 40 6 41.6 7.4 L63 25.4 C66 28 67.5 31 67.5 35 V60 C67.5 67 63.5 71 56.5 71 H15.5 C8.5 71 4.5 67 4.5 60 V35 C4.5 31 6 28 9 25.4 L30.4 7.4 C32 6 34 5 36 5 Z';
const ring = HOUSES.map((h) => `${h.x},${h.y}`).join(' ');

// Once per person: visitors have no account yet, so it is remembered in their browser.
const SEEN_KEY = 'nessa.tourSeen';
const seen = () => { try { return localStorage.getItem(SEEN_KEY) === 'true'; } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(SEEN_KEY, 'true'); } catch { /* private mode */ } };

export default function VillageTour({ onFinish }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const panel = useRef(null);
  const last = STEPS.length - 1;
  const s = STEPS[step];

  // On a first visit the policies are accepted first. A link straight to a section is left alone.
  useEffect(() => {
    if (seen() || window.location.hash) return undefined;
    let t;
    const start = () => { t = setTimeout(() => { markSeen(); setOpen(true); }, 500); };
    if (policiesAccepted()) start(); else window.addEventListener(POLICIES_ACCEPTED_EVENT, start, { once: true });
    return () => { clearTimeout(t); window.removeEventListener(POLICIES_ACCEPTED_EVENT, start); };
  }, []);

  const close = useCallback(() => setOpen(false), []);
  const next = () => { if (step < last) { setStep(step + 1); return; } close(); onFinish?.(); };

  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') setStep((v) => Math.min(last, v + 1));
      else if (e.key === 'ArrowLeft') setStep((v) => Math.max(0, v - 1));
      else if (e.key === 'Tab') {
        const all = [...panel.current.querySelectorAll('button:not([disabled])')];
        const edge = e.shiftKey ? all[0] : all[all.length - 1];
        if (document.activeElement === edge || document.activeElement === panel.current) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', onKey); before?.focus?.(); };
  }, [open, close, last]);

  if (!open) return null;
  const active = HOUSES.find((h) => h.key === s.house);

  return createPortal(
    <div className="vt" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="vt-panel" role="dialog" aria-modal="true" aria-labelledby="vt-title" tabIndex={-1} ref={panel} style={{ '--c': active?.color || '#2f7d43', '--ct': active?.tint || '#e3f5e9' }}>
        <div className="vt-map">
          <div className="vt-stage">
            <svg viewBox="0 0 100 100" className="vt-paths" aria-hidden="true">
              <polygon points={ring} className={`vt-ring${s.all ? ' on' : ''}`} />
              {HOUSES.map((h) => <line key={h.key} x1="50" y1="50" x2={h.x} y2={h.y} className={s.all || h.key === s.house ? 'on' : ''} style={{ stroke: s.all || h.key === s.house ? h.color : undefined }} />)}
            </svg>
            <div className="vt-you"><HeartPulse size={30} aria-hidden="true" /><b>You</b></div>
            {HOUSES.map((h) => {
              const on = h.key === s.house;
              const lit = on || s.all || !s.house;
              return (
                <button type="button" key={h.key} className={`vt-house${on ? ' on' : ''}${lit ? '' : ' dim'}`} style={{ left: `${h.x}%`, top: `${h.y}%`, '--h': h.color, '--ht': h.tint }}
                  onClick={() => setStep(STEPS.findIndex((x) => x.house === h.key))} aria-label={`About ${h.label}`} aria-current={on ? 'step' : undefined}>
                  <span><svg viewBox="0 0 72 76" aria-hidden="true"><path d={HOUSE_PATH} /></svg><h.Icon aria-hidden="true" /></span>
                  <b>{h.label}</b>
                </button>
              );
            })}
          </div>
        </div>

        <div className="vt-copy">
          <button type="button" className="vt-close" onClick={close} aria-label="Close the tour"><X size={22} /></button>
          <div className="vt-text" key={step} aria-live="polite">
            <h2 id="vt-title">{s.title}</h2>
            <p>{s.body}</p>
            {s.points ? <ul className="vt-points">{s.points.map(([Icon, text]) => <li key={text}><i><Icon size={21} aria-hidden="true" /></i>{text}</li>)}</ul> : null}
            {s.story ? <ol className="vt-story">{s.story.map(([Icon, c, text]) => <li key={text} style={{ '--h': c }}><i><Icon size={18} aria-hidden="true" /></i>{text}</li>)}</ol> : null}
          </div>
          <div className="vt-foot">
            <div className="vt-bar" role="progressbar" aria-label="Tour progress" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}><span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
            <div className="vt-actions">
              {step === 0
                ? <button type="button" className="vt-quiet" onClick={close}>Skip</button>
                : <button type="button" className="vt-back" onClick={() => setStep(step - 1)} aria-label="Back"><ArrowLeft size={21} /></button>}
              <button type="button" className="vt-next" onClick={next}>{step === 0 ? 'Take the tour' : step === last ? 'Get care now' : 'Next'} <ArrowRight size={20} aria-hidden="true" /></button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight, Stethoscope, HeartHandshake, Brain, FileSearch, Video, Pill, FlaskConical, Store, CalendarCheck,
  ShieldCheck, ShieldAlert, Sparkles, BellRing, BookOpen, Users, Umbrella, FolderHeart, BadgeCheck, Smartphone,
  Wallet, KeyRound, ScanLine, Building2, Check,
} from 'lucide-react';
import '../../styles/public-premium.css';
import FaqSection from '../Common/FaqSection';
import SiteFooter from './SiteFooter';
import VillageTour from './VillageTour';
import useCareStart from './useCareStart';
import { PROVIDER_PORTAL_LINKS } from '../../constants/providerPortal';
import callPhoto from '../../assets/home-call.webp';
import callPhone from '../../assets/phone-call.webp';
import clientPhone from '../../assets/phone-client.webp';
import doctorPhone from '../../assets/phone-doctor.webp';
import patientPhone from '../../assets/phone-patient.webp';
import therapistPhone from '../../assets/phone-therapist.webp';

/** Every line on this page describes something the system does today. */
const JOURNEY = [
  [Video, 'Talk', 'Meet your doctor or therapist by video, audio or chat.'],
  [Pill, 'Prescription', 'It is written during your care and saved to your record.'],
  [Store, 'Pharmacy', 'It goes to a pharmacy branch. You show a pickup code.'],
  [FlaskConical, 'Lab or scan', 'Your doctor orders the test and reviews the result first.'],
  [CalendarCheck, 'Follow-up', 'Results, notes and your next visit stay together.'],
];

/** The phone app itself, photographed with sample people. The call sits in the middle. */
const PHONES = [
  [clientPhone, 'Therapy client', 'Your next session, mood and goals', 'The therapy client home screen on a phone'],
  [doctorPhone, 'Doctor', 'Today\u2019s patients and prescriptions', 'The doctor home screen on a phone'],
  [callPhone, 'Video call', 'Face to face, wherever you are', 'A video call between a doctor and a patient on a phone'],
  [patientPhone, 'Patient', 'Appointments, vitals and medicines', 'The patient home screen on a phone'],
  [therapistPhone, 'Therapist', 'Clients, sessions and notes', 'The therapist home screen on a phone'],
];

const PROVIDERS = [
  [Stethoscope, 'Doctors', 'General practitioners and specialists'],
  [HeartHandshake, 'Therapists and psychologists', 'Including counsellors and psychiatrists'],
  [Store, 'Pharmacies', 'With a licensed superintendent pharmacist'],
  [FlaskConical, 'Laboratories', 'HeFRA-licensed medical laboratories'],
  [ScanLine, 'Scan and imaging centres', 'HeFRA-licensed, NRA-authorised'],
];

export default function Home() {
  const care = useCareStart();
  const { hash, key } = useLocation();

  // "Get care now" links here from other pages and from the menu.
  useEffect(() => {
    if (!hash) return undefined;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return () => clearTimeout(t);
  }, [hash, key]);

  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const CARE = [
    [Stethoscope, 'blue', 'See a doctor', 'Diagnosis, prescriptions and follow-up from a licensed doctor.', 'Find a doctor', care.goMedical],
    [HeartHandshake, 'green', 'Therapy and counselling', 'For you, for you and your partner, or for your teenager.', 'Start therapy', care.openTherapy],
    [Brain, 'violet', 'Psychiatry', 'Assessment and medicine-led care from a psychiatrist.', 'See a psychiatrist', care.openPsychiatry],
    [FileSearch, 'amber', 'Second opinion', 'An independent specialist looks at your diagnosis before you decide.', 'Ask a specialist', care.goSecondOpinion],
  ];

  return (
    <div className="px hx">
      <VillageTour onFinish={() => go('care')} />
      <section className="hx-hero">
        <div className="hx-wrap hx-hero-grid">
          <div>
            <h1>Your doctor, therapist, pharmacy and lab. <span>In one place.</span></h1>
            <p className="hx-lead">Talk to a licensed professional from home. Your prescription, tests and results follow you, so you never start again.</p>
            <div className="hx-actions">
              <button type="button" className="px-btn" onClick={() => go('care')}>Get care now <ArrowRight size={19} aria-hidden="true" /></button>
              <button type="button" className="px-btn is-glass" onClick={() => go('how')}>See how it works</button>
            </div>
            <ul className="hx-facts">
              <li><BadgeCheck size={20} aria-hidden="true" /> Licensed professionals</li>
              <li><Wallet size={20} aria-hidden="true" /> Mobile money or card</li>
              <li><Smartphone size={20} aria-hidden="true" /> Phone and computer</li>
            </ul>
          </div>
          <div className="hx-visual">
            <img src={callPhoto} alt="A video call with a doctor on a phone" className="hx-photo" />
            <div className="hx-chip c1"><i className="t-green"><Pill size={19} /></i><span><strong>Prescription sent</strong>Ready at your pharmacy</span></div>
            <div className="hx-chip c2"><i className="t-blue"><FlaskConical size={19} /></i><span><strong>Lab result reviewed</strong>Your doctor left a note</span></div>
            <div className="hx-chip c3"><i className="t-amber"><BellRing size={19} /></i><span><strong>Time for your medicine</strong>8:00 this evening</span></div>
          </div>
        </div>
      </section>

      <section className="hx-section" id="care">
        <div className="hx-wrap">
          <div className="hx-head"><h2>What do you need today?</h2><p>Choose one to begin, or read about <Link to="/therapy">online therapy</Link> and <Link to="/medical">seeing a doctor online</Link> in Ghana first.</p></div>
          <div className="hx-care">
            {CARE.map(([Icon, tone, title, body, cta, onClick]) => (
              <button type="button" key={title} className={`hx-care-card t-${tone}`} onClick={onClick}>
                <i><Icon size={28} aria-hidden="true" /></i>
                <strong>{title}</strong>
                <span>{body}</span>
                <em>{cta} <ArrowRight size={17} aria-hidden="true" /></em>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="hx-journey" id="how">
        <div className="hx-wrap">
          <div className="hx-head"><h2>Most apps end when the call ends. Care doesn&rsquo;t.</h2><p>On NessaHub, everyone who looks after you works on the same record.</p></div>
          <ol>
            {JOURNEY.map(([Icon, title, body]) => (
              <li key={title}><i><Icon size={25} aria-hidden="true" /></i><strong>{title}</strong><span>{body}</span></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="hx-section">
        <div className="hx-wrap">
          <div className="hx-head"><h2>Built to look after you between visits</h2></div>
          <div className="hx-bento">
            <article className="b-wide b-safe">
              <div><h3>Prescriptions checked for safety</h3><p>Before a doctor sends a prescription, it is checked against your allergies and your other medicines. The doctor always decides.</p></div>
              <div className="hx-demo" aria-hidden="true">
                <p><ShieldAlert size={19} /> <strong>Warfarin with ibuprofen</strong></p>
                <small>Together they raise the risk of bleeding.</small>
                <span className="hx-demo-row"><b>Choose another</b><b className="q">Review</b></span>
              </div>
            </article>
            <article className="b-ness">
              <h3><Sparkles size={22} aria-hidden="true" /> Ask Ness, any time</h3>
              <p>Our AI assistant explains how things work and helps you find the right care.</p>
              <div className="hx-talk" aria-hidden="true"><span>Can I book for my teenager?</span><span className="a">Yes. A parent gives consent first, then we match them with a therapist.</span></div>
            </article>
            <article><i className="t-rose"><ShieldAlert size={23} /></i><h3>Warning signs, spotted early</h3><p>Describe how you feel. If it sounds like an emergency, you are told to get help now, not to wait for an appointment.</p></article>
            <article><i className="t-amber"><BellRing size={23} /></i><h3>Medicine reminders</h3><p>Set your times once and tick off each dose through the day.</p></article>
            <article><i className="t-green"><BookOpen size={23} /></i><h3>A private journal</h3><p>Track your mood and pain, and choose what your care team can see.</p></article>
            <article><i className="t-violet"><Users size={23} /></i><h3>Couples and teens</h3><p>Partners join from their own accounts. Parents give consent for under-18s.</p></article>
            <article><i className="t-blue"><Umbrella size={23} /></i><h3>Use your insurance</h3><p>If your insurer works with us, cover is checked and claims are sent for you.</p></article>
            <article><i className="t-green"><FolderHeart size={23} /></i><h3>One health record</h3><p>Visits, medicines, tests and results on one timeline that moves with you.</p></article>
          </div>
        </div>
      </section>

      <section className="hx-show" aria-labelledby="show-title">
        <div className="hx-wrap">
          <div className="hx-head"><h2 id="show-title">One app for everyone in your care</h2><p>Patients, doctors and therapists each get a home built for them, and meet in the same call.</p></div>
        </div>
        <ul className="hx-phones">
          {PHONES.map(([img, title, body, alt]) => (
            <li key={title}>
              <div className="hx-phone"><img src={img} alt={alt} width="600" height="1304" loading="lazy" /></div>
              <strong>{title}</strong><span>{body}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="hx-section">
        <div className="hx-wrap hx-trust">
          <div className="hx-head"><h2>Private by design. Decided by people.</h2><p>Health information deserves more than a password.</p></div>
          <ul>
            <li><i><BadgeCheck size={24} /></i><span><strong>Verified professionals</strong>Every licence is checked with the regulator before a provider goes live.</span></li>
            <li><i><KeyRound size={24} /></i><span><strong>Two-step sign-in</strong>Turn it on and signing in also needs a code we email you, so a password alone is not enough.</span></li>
            <li><i><ShieldCheck size={24} /></i><span><strong>You are asked first</strong>Your care moves to another clinician only after you agree, and every access is recorded.</span></li>
            <li><i><Sparkles size={24} /></i><span><strong>AI helps, people decide</strong>It can point things out. A licensed clinician makes every medical decision.</span></li>
          </ul>
        </div>
      </section>

      <section className="hx-join" aria-labelledby="join-title">
        <div className="hx-wrap hx-join-grid">
          <div>
            <h2 id="join-title">Care for more people, from anywhere</h2>
            <p>Join Ghana&rsquo;s connected care network. Meet patients online, receive orders digitally and get paid every month.</p>
            <ul className="hx-join-points">
              <li><Check size={19} aria-hidden="true" /> Free to apply</li>
              <li><Check size={19} aria-hidden="true" /> You set your own fees</li>
              <li><Check size={19} aria-hidden="true" /> Paid to your bank or mobile money</li>
            </ul>
            <div className="hx-actions">
              <a className="px-btn is-white" href={PROVIDER_PORTAL_LINKS.apply} target="_blank" rel="noopener noreferrer">Apply to join <ArrowRight size={19} aria-hidden="true" /></a>
              <a className="px-btn is-line" href={PROVIDER_PORTAL_LINKS.track} target="_blank" rel="noopener noreferrer">Track an application</a>
            </div>
            <p className="hx-paper">Prefer paper? <a href={PROVIDER_PORTAL_LINKS.paperForms} target="_blank" rel="noopener noreferrer">Print an application form</a></p>
          </div>
          <ul className="hx-who" aria-label="Who can apply">
            {PROVIDERS.map(([Icon, title, sub]) => <li key={title}><i><Icon size={22} aria-hidden="true" /></i><span><strong>{title}</strong>{sub}</span></li>)}
            <li><i><Building2 size={22} aria-hidden="true" /></i><span><strong>Hospitals and insurers</strong><Link to="/contact">Talk to us</Link></span></li>
          </ul>
        </div>
      </section>

      <section className="hx-section hx-faq">
        <div className="hx-wrap"><FaqSection compact audience="visitor" limit={6} title="Questions people ask first" /></div>
      </section>

      <SiteFooter />
      {care.modals}
    </div>
  );
}

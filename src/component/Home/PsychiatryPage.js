import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, ChevronDown, CloudRain, Ear, Heart, Lock, Moon, Pill, RefreshCw, Smile, TrendingUp, User,
  Wallet, Waves, HeartHandshake, Stethoscope,
} from 'lucide-react';
import '../../styles/public-premium.css';
import './TherapyPage.css';
import SiteFooter from './SiteFooter';
import useCareStart from './useCareStart';
import hill from '../../assets/therapy-hill.webp';
import callPhone from '../../assets/phone-call.webp';

/** The same three choices as the "Who is this care for?" pop-up. */
const TYPES = [
  ['individual', User, 'violet', 'For me', 'An assessment and a treatment plan for you.', 'Start for myself'],
  ['couples', Heart, 'rose', 'For us', 'For you and your partner, seen together.', 'Start as a couple'],
  ['teen', Smile, 'blue', 'For my teen', 'For under-18s. A parent or guardian consents first.', 'Start for my teen'],
];

const REASONS = [
  [CloudRain, 'Low mood that will not lift'],
  [TrendingUp, 'Very high energy with little sleep'],
  [Ear, 'Hearing or seeing things others do not'],
  [Waves, 'Anxiety or panic that stops daily life'],
  [Moon, 'Sleep problems that go on for weeks'],
  [Pill, 'Questions about medicine you already take'],
  [RefreshCw, 'Symptoms that have come back'],
  [HeartHandshake, 'Therapy alone is not enough'],
];

const STEPS = [
  ['Tell us who it is for', 'Yourself, you and your partner, or your teenager.'],
  ['Answer some questions', 'How you have been feeling, and what you have tried.'],
  ['Meet your psychiatrist', 'They ask about your health, history and daily life, then explain what they think.'],
  ['Agree a plan', 'That may be medicine, therapy, tests or a follow-up. You can ask questions before you decide.'],
];

const QUESTIONS = [
  ['How much does it cost to see a psychiatrist online?', 'Each psychiatrist sets their own fee. You see the price in Ghana cedis before you book, and you are never charged more than you were shown. You can pay by card or mobile money.'],
  ['Will I have to take medicine?', 'Not always. A psychiatrist can prescribe, but will first talk with you about what may help and what the side effects could be. If you already take medicine, do not stop it on your own.'],
  ['How do I collect a prescription?', 'It goes to a pharmacy branch, and you show the pickup code from your account at the counter.'],
  ['Is it private?', 'Yes. Your information travels over encrypted connections, and only the people involved in your care can see it.'],
  ['Can I see a therapist as well?', 'Yes. Many people do both. You can start therapy from the same account.'],
];

export default function PsychiatryPage() {
  const care = useCareStart();
  const { hash, key } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [hash, key]);

  return (
    <div className="px hx tp">
      <section className="hx-hero">
        <div className="hx-wrap hx-hero-grid">
          <div>
            <h1>See a psychiatrist online <span>in Ghana.</span></h1>
            <p className="hx-lead">Get an assessment, a clear explanation and a treatment plan from a licensed psychiatrist, without the waiting room.</p>
            <div className="hx-actions">
              <button type="button" className="px-btn" onClick={care.openPsychiatry}>See a psychiatrist <ArrowRight size={19} aria-hidden="true" /></button>
              <a className="px-btn is-glass" href="#how">See how it works</a>
            </div>
            <ul className="hx-facts">
              <li><BadgeCheck size={20} aria-hidden="true" /> Licensed psychiatrists</li>
              <li><Lock size={20} aria-hidden="true" /> Private</li>
              <li><Wallet size={20} aria-hidden="true" /> Mobile money or card</li>
            </ul>
          </div>
          <div className="hx-visual tp-visual">
            <img src={hill} alt="" className="hx-photo tp-hill" />
            <div className="hx-phone"><img src={callPhone} alt="A video call with a doctor in the NessaHub app" width="600" height="1304" /></div>
          </div>
        </div>
      </section>

      <section className="hx-section">
        <div className="hx-wrap">
          <div className="hx-head"><h2>Who is this care for?</h2><p>Choose one to begin. We guide you through the rest.</p></div>
          <div className="hx-care tp-types">
            {TYPES.map(([type, Icon, tone, title, body, cta]) => (
              <button type="button" key={type} className={`hx-care-card t-${tone}`} onClick={() => care.startTherapy(type)}>
                <i><Icon size={28} aria-hidden="true" /></i>
                <strong>{title}</strong>
                <span>{body}</span>
                <em>{cta} <ArrowRight size={17} aria-hidden="true" /></em>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="tp-reasons">
        <div className="hx-wrap tp-reasons-grid">
          <div className="hx-head"><h2>When a psychiatrist can help</h2><p>You do not need to know what is wrong before you book. That is what the assessment is for.</p></div>
          <ul>
            {REASONS.map(([Icon, label]) => <li key={label}><Icon size={21} aria-hidden="true" /> {label}</li>)}
          </ul>
        </div>
      </section>

      <section className="hx-section" id="how">
        <div className="hx-wrap">
          <div className="hx-head"><h2>How online psychiatry works</h2></div>
          <ol className="tp-steps">
            {STEPS.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}
          </ol>
          <div className="tp-ways">
            <p><Stethoscope size={22} aria-hidden="true" /><span><strong>A psychiatrist is a medical doctor</strong> They assess your mental health and can prescribe medicine. Choose this if you think you may need a diagnosis or treatment.</span></p>
            <p><HeartHandshake size={22} aria-hidden="true" /><span><strong>A therapist helps you by talking</strong> Choose this to work through what you are facing. <Link to="/therapy">Read about online therapy</Link>.</span></p>
          </div>
        </div>
      </section>

      <section className="tp-faq">
        <div className="hx-wrap tp-faq-grid">
          <div className="hx-head">
            <h2>Questions people ask first</h2>
            <p>Already have a diagnosis? You can also ask for a <Link to="/second-opinion">second opinion</Link>.</p>
          </div>
          <div>
            {QUESTIONS.map(([q, a]) => (
              <details key={q} className="pp-acc">
                <summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary>
                <div className="pp-acc-body">{a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="tp-end">
        <div className="hx-wrap">
          <h2>Take the first step</h2>
          <button type="button" className="px-btn" onClick={care.openPsychiatry}>See a psychiatrist <ArrowRight size={19} aria-hidden="true" /></button>
          <p>Thinking about harming yourself, or in danger now? Call <a href="tel:112">112</a> or see <Link to="/crisis-support">crisis support</Link>.</p>
        </div>
      </section>

      {care.modals}
      <SiteFooter />
    </div>
  );
}

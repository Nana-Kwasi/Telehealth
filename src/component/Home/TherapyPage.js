import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, ChevronDown, Cloud, CloudRain, Compass, Heart, Leaf, Lock, MessagesSquare, Shield,
  Smile, Sun, User, Video, Wallet, Waves,
} from 'lucide-react';
import '../../styles/public-premium.css';
import './TherapyPage.css';
import SiteFooter from './SiteFooter';
import useCareStart from './useCareStart';
import stones from '../../assets/therapy-stones.webp';
import clientPhone from '../../assets/phone-client.webp';

/** The three kinds the intake offers; each opens its own journey. */
const TYPES = [
  ['individual', User, 'green', 'Individual therapy', 'One-to-one time with a therapist, about whatever is on your mind.', 'Start for myself'],
  ['couples', Heart, 'rose', 'Couples therapy', 'Joint sessions for you and your partner. You each answer your own private questions first.', 'Start as a couple'],
  ['teen', Smile, 'blue', 'Teen therapy', 'For under-18s. A parent or guardian gives consent and is involved where it helps.', 'Start for my teen'],
];

/** The reasons people can choose in the questionnaire (Questionnaire/steps.js). */
const REASONS = [
  [Waves, 'Anxiety and panic attacks'],
  [CloudRain, 'Low mood and depression'],
  [Cloud, 'Stress at work, school or home'],
  [Heart, 'Relationship problems'],
  [Leaf, 'Grief and loss'],
  [Shield, 'Trauma and PTSD'],
  [Sun, 'Self-esteem and confidence'],
  [Compass, 'Understanding yourself better'],
];

const STEPS = [
  ['Tell us who it is for', 'Choose individual, couples or teen therapy.'],
  ['Answer some questions', 'What you want help with, and what matters to you in a therapist.'],
  ['Meet your match', 'Your answers are used to suggest a therapist. Read their profile first.'],
  ['Book and talk', 'See the price, choose a time, pay securely and join from anywhere private.'],
];

const QUESTIONS = [
  ['How much does online therapy cost?', 'Each therapist sets their own fee. You always see the price in Ghana cedis before you book, and you are never charged more than you were shown. You can pay by card or mobile money.'],
  ['Is what I say private?', 'Yes. Your information travels over encrypted connections, and only the people involved in your care can see it. Therapy notes stay between you and your therapist. In couples therapy, your private answers are not shared with your partner unless you agree.'],
  ['What do I need for a session?', 'A phone or computer, a steady internet connection and a quiet, private place. Earphones help. You will get a reminder 24 hours before, and again 1 hour before.'],
  ['Can my teenager use NessaHub?', 'Yes. A parent or legal guardian must give consent and provide contact and emergency details first.'],
  ['Do I need therapy or a psychiatrist?', 'Therapy is talking with a therapist to work through what you are facing. A psychiatrist assesses your mental health and can prescribe medicine. If you are not sure, start with therapy: your therapist can talk with you about whether you need other care.', '/psychiatry', 'Read about seeing a psychiatrist'],
];

export default function TherapyPage() {
  const care = useCareStart();
  // The footer links here: open at the top, not where the last page was left.
  const { hash, key } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [hash, key]);

  return (
    <div className="px hx tp">
      <section className="hx-hero">
        <div className="hx-wrap hx-hero-grid">
          <div>
            <h1>Online therapy in Ghana, <span>at your pace.</span></h1>
            <p className="hx-lead">Talk to a licensed therapist by video, audio or chat, from wherever you feel comfortable. On your own, with your partner, or for your teenager.</p>
            <div className="hx-actions">
              <button type="button" className="px-btn" onClick={care.openTherapy}>Start therapy <ArrowRight size={19} aria-hidden="true" /></button>
              <a className="px-btn is-glass" href="#how">See how it works</a>
            </div>
            <ul className="hx-facts">
              <li><BadgeCheck size={20} aria-hidden="true" /> Licensed therapists</li>
              <li><Lock size={20} aria-hidden="true" /> Private</li>
              <li><Wallet size={20} aria-hidden="true" /> Mobile money or card</li>
            </ul>
          </div>
          <div className="hx-visual tp-visual">
            <img src={stones} alt="" className="hx-photo" />
            <div className="hx-phone"><img src={clientPhone} alt="The therapy home screen in the NessaHub app" width="600" height="1304" /></div>
          </div>
        </div>
      </section>

      <section className="hx-section">
        <div className="hx-wrap">
          <div className="hx-head"><h2>Who is therapy for?</h2><p>Choose one to begin. We guide you through the rest.</p></div>
          <div className="hx-care tp-types">
            {TYPES.map(([key, Icon, tone, title, body, cta]) => (
              <button type="button" key={key} className={`hx-care-card t-${tone}`} onClick={() => care.startTherapy(key)}>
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
          <div className="hx-head"><h2>You don&rsquo;t need a big reason to start</h2><p>These are some of the things people bring to therapy. If yours is not here, you can still start.</p></div>
          <ul>
            {REASONS.map(([Icon, label]) => <li key={label}><Icon size={21} aria-hidden="true" /> {label}</li>)}
          </ul>
        </div>
      </section>

      <section className="hx-section" id="how">
        <div className="hx-wrap">
          <div className="hx-head"><h2>How online therapy works</h2></div>
          <ol className="tp-steps">
            {STEPS.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}
          </ol>
          <div className="tp-ways">
            <p><Video size={22} aria-hidden="true" /><span><strong>Face to face, on a call</strong> See your therapist by video, or keep the camera off and just talk.</span></p>
            <p><MessagesSquare size={22} aria-hidden="true" /><span><strong>Messages in between</strong> Write to your therapist in the app. It is not watched around the clock, so never use it in an emergency.</span></p>
          </div>
        </div>
      </section>

      <section className="tp-faq">
        <div className="hx-wrap tp-faq-grid">
          <div className="hx-head">
            <h2>Questions people ask first</h2>
            <p>More in our <Link to="/faqs">full list of questions</Link>, or <Link to="/contact">write to us</Link>.</p>
          </div>
          <div>
            {QUESTIONS.map(([q, a, to, label]) => (
              <details key={q} className="pp-acc">
                <summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary>
                <div className="pp-acc-body">{a}{to ? <> <Link to={to}>{label}</Link>.</> : null}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="tp-end">
        <div className="hx-wrap">
          <h2>Ready when you are</h2>
          <button type="button" className="px-btn" onClick={care.openTherapy}>Start therapy <ArrowRight size={19} aria-hidden="true" /></button>
          <p>Thinking about harming yourself, or in danger now? Call <a href="tel:112">112</a> or see <Link to="/crisis-support">crisis support</Link>.</p>
        </div>
      </section>

      {care.modals}
      <SiteFooter />
    </div>
  );
}

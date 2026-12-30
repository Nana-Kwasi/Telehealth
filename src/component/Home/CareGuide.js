import React from 'react';
import { Link } from 'react-router-dom';
import '../../styles/public-premium.css';
import './CareGuide.css';

/**
 * What a visitor (and a search engine) needs to know before starting, under the
 * pages that are otherwise only a form or a search. Not shown once signed in.
 * Everything here is something the site already does or says in its FAQ.
 */
const GUIDES = {
  medical: {
    title: 'Seeing a doctor online in Ghana',
    lead: 'Whether you are in Accra, Kumasi, Tamale or a small town, you can talk to a licensed doctor from any private place with a steady internet connection.',
    points: [
      ['What happens in a visit', 'You meet by video, audio or chat. The doctor asks about your symptoms, gives advice and can write a prescription or order a test.'],
      ['Prescriptions and lab tests', 'Your prescription goes to a pharmacy branch and you show a pickup code. Test results go to your doctor first, who explains them to you.'],
      ['What it costs', 'Each doctor sets their own fee. You see the price in Ghana cedis before you book, and pay by card or mobile money.'],
      ['When not to wait', 'Chest pain, trouble breathing, heavy bleeding or a seizure needs help now. Call 112 or go to the nearest emergency department.'],
    ],
    links: [['/doctors', 'Find a doctor'], ['/therapy', 'Online therapy'], ['/second-opinion', 'Get a second opinion'], ['/faqs', 'Common questions'], ['/crisis-support', 'Urgent help']],
  },
  doctors: {
    title: 'How to choose a doctor online',
    lead: 'Every doctor on NessaHub is licensed, and checked before they can see patients. You can look around without an account.',
    points: [
      ['Start with your problem', 'For most new problems, begin with general practice. For skin, heart or children’s health, search for that specialty.'],
      ['Read the profile', 'Look at their specialty, experience, languages and fee in Ghana cedis before you decide.'],
      ['Pick how you meet', 'Choose video, audio or chat, then a time that suits you. You get a reminder 24 hours and 1 hour before.'],
    ],
    links: [['/medical', 'Tell us what is wrong'], ['/therapy', 'Online therapy'], ['/psychiatry', 'See a psychiatrist'], ['/second-opinion', 'Get a second opinion'], ['/help', 'Help centre']],
  },
  secondOpinion: {
    title: 'When a second opinion helps',
    lead: 'Asking another specialist is a normal part of good care. It does not replace the person already looking after you.',
    points: [
      ['You are unsure about a diagnosis', 'An independent specialist looks at what you have been told and what it is based on.'],
      ['You are about to start or change medicine', 'Ask what the choices are before you decide. Do not stop a medicine on your own while you wait.'],
      ['Treatment is not helping', 'Share your records and what you have tried, and hear a fresh view on what could come next.'],
    ],
    links: [['/psychiatry', 'See a psychiatrist'], ['/therapy', 'Online therapy'], ['/medical', 'See a doctor'], ['/faqs', 'Common questions'], ['/crisis-support', 'Urgent help']],
  },
};

export default function CareGuide({ page }) {
  const guide = GUIDES[page];
  return (
    <section className="px cg" aria-labelledby="cg-title">
      <div className="cg-in">
        <h2 id="cg-title">{guide.title}</h2>
        <p className="cg-lead">{guide.lead}</p>
        <div className={`cg-points${guide.points.length === 3 ? ' is-three' : ''}`}>
          {guide.points.map(([title, body]) => <div key={title}><h3>{title}</h3><p>{body}</p></div>)}
        </div>
        <nav aria-label="Related pages">
          {guide.links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
        </nav>
      </div>
    </section>
  );
}

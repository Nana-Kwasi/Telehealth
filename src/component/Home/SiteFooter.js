import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Phone } from 'lucide-react';
import HeartLogo from '../Common/HeartLogo';
import { NESSA_HUB_POLICY_LINKS } from '../../constants/nessaHubPolicies';
import { PROVIDER_PORTAL_LINKS } from '../../constants/providerPortal';
import useCareStart from './useCareStart';
import '../../styles/public-premium.css';

const out = { target: '_blank', rel: 'noopener noreferrer' };

/** The footer of the home page and of every page in the top menu. */
export default function SiteFooter() {
  const care = useCareStart();
  return (
    <footer className="sf">
      <div className="sf-inner">
        <div className="sf-main">
          <div className="sf-brand">
            <HeartLogo width={230} />
            <p className="sf-line">Doctors, therapists, pharmacies and labs, connected around you.</p>
            <Link to="/#care" className="sf-cta">Get care now <ArrowRight size={19} aria-hidden="true" /></Link>
          </div>
          <nav className="sf-cols" aria-label="Footer">
            <div>
              <h2>Care</h2>
              <button type="button" onClick={care.goMedical}>See a doctor</button>
              <button type="button" onClick={care.openTherapy}>Therapy and counselling</button>
              <button type="button" onClick={care.openPsychiatry}>Psychiatry</button>
              <button type="button" onClick={care.goSecondOpinion}>Second opinion</button>
            </div>
            <div>
              <h2>NessaHub</h2>
              <Link to="/about">About us</Link>
              <Link to="/advice">Resources</Link>
              <Link to="/faqs">FAQs</Link>
              <Link to="/help">Help centre</Link>
              <Link to="/contact">Contact</Link>
            </div>
            <div>
              <h2>For professionals</h2>
              <a href={PROVIDER_PORTAL_LINKS.apply} {...out}>Apply to join</a>
              <a href={PROVIDER_PORTAL_LINKS.track} {...out}>Track an application</a>
              <a href={PROVIDER_PORTAL_LINKS.paperForms} {...out}>Paper forms</a>
              <Link to="/login">Log in</Link>
            </div>
          </nav>
        </div>

        <div className="sf-urgent">
          <p><strong>In an emergency, call 112.</strong> NessaHub is not an emergency service.</p>
          <span>
            <Link to="/crisis-support">Crisis support</Link>
            <a href="tel:112" className="sf-112"><Phone size={18} aria-hidden="true" /> Call 112</a>
          </span>
        </div>

        <div className="sf-bottom">
          <span>&copy; {new Date().getFullYear()} NessaHub, Accra, Ghana</span>
          <span className="sf-legal">
            <a href={NESSA_HUB_POLICY_LINKS.terms} {...out}>Terms</a>
            <a href={NESSA_HUB_POLICY_LINKS.privacy} {...out}>Privacy</a>
            <a href={NESSA_HUB_POLICY_LINKS.cookies} {...out}>Cookies</a>
          </span>
        </div>
      </div>
      {care.modals}
    </footer>
  );
}

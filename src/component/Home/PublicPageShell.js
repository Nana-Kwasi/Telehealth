import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import SiteFooter from './SiteFooter';
import './PublicPages.css';
import '../../styles/public-premium.css';

export default function PublicPageShell({ eyebrow, title, lead, children }) {
  // The footer links to these same pages: each one opens at its top, not where the last one was left.
  const { pathname, hash, key } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname, hash, key]);

  return (
    <div className="public-page px">
      <header className="public-page-hero">
        <div className="public-page-hero-inner">
          <Link to="/" className="public-back-link"><ArrowLeft size={16} /> Back to home</Link>
          {eyebrow ? <div className="public-page-eyebrow">{eyebrow}</div> : null}
          <h1 className="public-page-title">{title}</h1>
          {lead ? <p className="public-page-lead">{lead}</p> : null}
        </div>
      </header>
      <div className="public-page-body">{children}</div>
      <SiteFooter />
    </div>
  );
}

import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import PublicPageShell from './PublicPageShell';
import articles from '../../content/articles';
import './HealthPages.css';

const day = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** The list of health articles. Until one has been reviewed there is no page, only Resources. */
export function HealthIndex() {
  if (!articles.length) return <Navigate to="/advice" replace />;
  return (
    <PublicPageShell title="Health articles" lead="Clear answers to common health questions in Ghana, each one checked by a clinician.">
      <div className="pp-grid two">
        {articles.map((a) => (
          <Link key={a.slug} to={`/health/${a.slug}`} className="pp-card is-action ha-card"><h2>{a.title}</h2><p>{a.description}</p></Link>
        ))}
      </div>
    </PublicPageShell>
  );
}

export function HealthArticle() {
  const { slug } = useParams();
  const a = articles.find((x) => x.slug === slug);
  if (!a) return <Navigate to={articles.length ? '/health' : '/advice'} replace />;
  return (
    <PublicPageShell title={a.title} lead={a.intro}>
      <article className="ha">
        <p className="ha-by">Checked by {a.reviewedBy} on {day(a.reviewedOn)}</p>
        {a.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {(s.text || []).map((t) => <p key={t}>{t}</p>)}
            {s.list ? <ul>{s.list.map((t) => <li key={t}>{t}</li>)}</ul> : null}
          </section>
        ))}
        <div className="ha-care">{a.care.map(([to, label]) => <Link key={to} to={to} className="public-btn public-btn-primary">{label}</Link>)}</div>
        <p className="ha-note">This article is general information. It does not replace advice from your own clinician.</p>
        <h2 className="ha-src">Sources</h2>
        <ul>{a.sources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>)}</ul>
        <p><Link to="/health">All health articles</Link></p>
      </article>
    </PublicPageShell>
  );
}

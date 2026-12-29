import React from 'react';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { IconBubble } from '../EmptyState';
import '../../../styles/home-premium.css';

/**
 * The pieces the medical patient's and the doctor's home are laid out with:
 * one strip of figures, then a wide and a narrow column of quiet white cards.
 * Nothing here invents a number; every card has its own empty state.
 */

export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function Card({ title, sub, action, tools, className = '', children, label }) {
  return (
    <section className={`hk-card ${className}`} aria-label={label || (typeof title === 'string' ? title : undefined)}>
      {title ? (
        <header className="hk-card-head">
          <div className="hk-card-heading">
            <h2>{title}</h2>
            {sub ? <p>{sub}</p> : null}
          </div>
          {tools}
          {action ? <button type="button" className="hk-link" onClick={action.onClick}>{action.label || 'View all'}<ArrowRight size={14} /></button> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/** The figures, as one card with thin dividers. */
export function Kpis({ items, label }) {
  return (
    <section className="hk-kpis" aria-label={label} style={{ '--n': items.length }}>
      {items.map(({ Icon, label: name, value, note, tone = 'blue', onClick, extra }) => {
        const Tag = onClick ? 'button' : 'div';
        return (
          <Tag key={name} type={onClick ? 'button' : undefined} onClick={onClick} className="hk-kpi">
            <span className="hk-kpi-top"><span className={`hk-ico hk-${tone}`}><Icon size={17} /></span>{extra}</span>
            <span className="hk-kpi-value">{value}</span>
            <span className="hk-kpi-label">{name}</span>
            {note ? <span className="hk-kpi-note">{note}</span> : null}
          </Tag>
        );
      })}
    </section>
  );
}

/** Shortcuts: icon beside its name, so twelve of them stay compact. */
export function Launcher({ items }) {
  return (
    <div className="hk-launch">
      {items.map(({ Icon, label, tone = 'blue', badge, onClick }) => (
        <button key={label} type="button" className="hk-launch-btn" onClick={onClick}>
          <span className={`hk-ico hk-${tone}`}><Icon size={18} /></span>
          <span className="hk-launch-label">{label}</span>
          {badge > 0 ? <span className="hk-badge">{badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Pill({ status, label }) {
  const s = String(status || 'pending').toLowerCase();
  return <span className={`hk-pill is-${s}`}>{label || (s[0].toUpperCase() + s.slice(1)).replace(/_/g, ' ')}</span>;
}

export function Avatar({ name, src }) {
  const [broken, setBroken] = React.useState(false);
  const letters = String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  return <span className="hk-avatar" aria-hidden="true">{src && !broken ? <img src={src} alt="" onError={() => setBroken(true)} /> : letters}</span>;
}

/** `date` is a local YYYY-MM-DD, so it is read at midnight local time. */
export function DateTile({ date, solid }) {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return <span className="hk-date">—</span>;
  return (
    <span className={`hk-date ${solid ? 'is-solid' : ''}`}>
      <em>{d.toLocaleDateString('en-GB', { month: 'short' })}</em>
      <strong>{d.getDate()}</strong>
    </span>
  );
}

export function Blank({ icon, tone, text, action }) {
  return (
    <div className="hk-blank">
      <IconBubble icon={icon} tone={tone} size={30} />
      <p>{text}</p>
      {action ? <button type="button" className="hk-btn" onClick={action.onClick}>{action.label}</button> : null}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="hk-tabs" role="tablist">
      {tabs.map(([id, label]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} className={value === id ? 'on' : ''} onClick={() => onChange(id)}>{label}</button>
      ))}
    </div>
  );
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * A month. events: { 'YYYY-MM-DD': [{ status, text }] }.
 * roomy shows who is coming on each day (doctor); otherwise only dots.
 */
export function MonthCalendar({ month, onMonth, events, onDay, roomy = false }) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const today = ymd(new Date());
  const lead = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <div className={`hk-cal ${roomy ? 'is-roomy' : ''}`}>
      <div className="hk-cal-nav">
        <strong>{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" onClick={() => onMonth(new Date(y, m - 1, 1))} aria-label="Previous month"><ChevronLeft size={16} /></button>
        <button type="button" onClick={() => onMonth(new Date(y, m + 1, 1))} aria-label="Next month"><ChevronRight size={16} /></button>
      </div>
      <div className="hk-cal-grid">
        {DOW.map((d) => <span key={d} className="hk-cal-dow">{roomy ? d : d[0]}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`x${i}`} />;
          const key = ymd(new Date(y, m, d));
          const list = events[key] || [];
          const past = key < today;
          return (
            <button key={key} type="button" onClick={() => onDay(key, list.length > 0)}
              className={`hk-cal-day ${key === today ? 'is-today' : ''} ${list.length ? 'has-events' : ''} ${past && !list.length ? 'is-past' : ''}`}
              aria-label={`${new Date(y, m, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}${list.length ? `, ${list.length} appointment${list.length > 1 ? 's' : ''}` : ''}`}>
              <span className="hk-cal-num">{d}</span>
              {roomy ? list.slice(0, 2).map((e, n) => <span key={n} className={`hk-cal-ev is-${e.status}`}>{e.text}</span>) : null}
              {roomy && list.length > 2 ? <span className="hk-cal-more">+{list.length - 2} more</span> : null}
              {list.length ? <span className="hk-cal-dots">{list.slice(0, 3).map((e, n) => <i key={n} className={`is-${e.status}`} />)}</span> : null}
            </button>
          );
        })}
      </div>
      <div className="hk-cal-key"><span><i className="is-pending" />Pending</span><span><i className="is-confirmed" />Confirmed</span><span><i className="is-completed" />Completed</span></div>
    </div>
  );
}

/** Groups appointments by day for the calendar, leaving cancelled ones out. */
export function eventsByDay(appts, nameOf) {
  const out = {};
  (appts || []).forEach((a) => {
    const status = String(a.status || 'pending').toLowerCase();
    if (!a.date || status === 'cancelled' || status === 'canceled' || status === 'declined') return;
    (out[a.date] = out[a.date] || []).push({ status, text: `${a.time || ''} ${String(nameOf(a) || '').split(' ')[0]}`.trim() });
  });
  Object.values(out).forEach((l) => l.sort((a, b) => a.text.localeCompare(b.text)));
  return out;
}

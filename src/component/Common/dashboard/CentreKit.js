import React from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import LocationSummaryCard from '../LocationSummaryCard';
import WeatherCard from '../WeatherCard';

/**
 * What the pharmacy branch, lab and scan homes add to HomeKit: a greeting that
 * says how the day stands, the steps of the work, a trend and simple bars.
 */
export function CentreHead({ name, line, actions, tools }) {
  const hour = new Date().getHours();
  return (
    <header className="ct-head">
      <div className="ct-head-copy">
        <span className="ct-date">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <h1>{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}{name ? `, ${name}` : ''}</h1>
        <p>{line}</p>
      </div>
      <div className="ct-head-side">
        {tools}
        <div className="ct-head-actions">
          {actions.map((a, i) => (
            <button key={a.label} type="button" className={`hk-btn ${i ? 'is-quiet' : ''}`} onClick={a.onClick}>{a.Icon ? <a.Icon size={17} /> : null}{a.label}</button>
          ))}
        </div>
      </div>
    </header>
  );
}

/** The work, step by step. Each step opens its own list. */
export function Steps({ items }) {
  return (
    <div className="ct-steps">
      {items.map(({ label, value, note, tone, onClick }) => (
        <button key={label} type="button" className={`ct-step hk-${tone}`} onClick={onClick}>
          <strong>{value}</strong><span>{label}</span>{note ? <small>{note}</small> : null}
        </button>
      ))}
    </div>
  );
}

export function TwoLines({ data, x, a, b, colour }) {
  return (
    <>
      <div className="ct-chart">
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 6, right: 6, left: -26, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#edf1f6" />
            <XAxis dataKey={x} tick={{ fontSize: 12, fill: '#5a677a' }} tickLine={false} axisLine={false} minTickGap={26} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#5a677a' }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e6ebf2', fontSize: '0.84rem' }} />
            <Area type="monotone" dataKey={a.key} name={a.name} stroke={colour} strokeWidth={2.5} fill={colour} fillOpacity={0.12} />
            <Area type="monotone" dataKey={b.key} name={b.name} stroke="#d98a17" strokeWidth={2.5} fill="none" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="ct-key"><span><i style={{ background: colour }} />{a.name}</span><span><i style={{ background: '#d98a17' }} />{b.name}</span></div>
    </>
  );
}

export function Bars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="ct-bars">
      {rows.map((r) => (
        <li key={r.name}><span className="ct-bar-name">{r.name}</span><strong>{r.count}</strong><span className="ct-bar"><i style={{ width: `${(r.count / max) * 100}%` }} /></span></li>
      ))}
    </ul>
  );
}

/** Short facts, name left and answer right. */
export function Facts({ rows }) {
  return <dl className="ct-facts">{rows.map(([k, v, tone]) => <div key={k}><dt>{k}</dt><dd className={tone ? `is-${tone}` : ''}>{v}</dd></div>)}</dl>;
}

export function PlaceAndWeather({ profile, onEdit }) {
  return (
    <div className="hk-place">
      <LocationSummaryCard profile={profile} compact onEdit={onEdit} />
      <WeatherCard profile={profile} compact />
    </div>
  );
}

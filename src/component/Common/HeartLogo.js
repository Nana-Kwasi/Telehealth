import React from 'react';

/** Heart, pulse and leaf mark with the NessaHub name, as on the app. */
export default function HeartLogo({ width = 220, tagline = true, light = false }) {
  const mark = width * 0.33;
  return (
    <span role="img" aria-label="NessaHub. Better Health. Brighter Tomorrow." style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width }}>
      <svg width={mark} height={mark * 0.9} viewBox="0 0 120 108" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="nh-heart" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#23663a" /><stop offset="1" stopColor="#4caf50" />
          </linearGradient>
        </defs>
        <path d="M14 48 C2 18 40 -8 60 22 C80 -8 118 18 106 48 M20 62 C30 78 46 90 60 101 C67 95 74 90 80 84" stroke={light ? '#8fdca8' : 'url(#nh-heart)'} strokeWidth="7" strokeLinecap="round" />
        <path d="M2 55 H34 L42 40 L52 72 L62 34 L71 64 L77 55 H112" stroke={light ? '#fff' : '#3f9a55'} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M84 96 C84 80 94 70 112 68 C113 86 102 97 84 96 Z" fill="#4caf50" />
        <path d="M82 94 C70 94 66 86 66 78 C78 77 84 84 82 94 Z" fill="#7cc67f" />
        <path d="M78 104 C86 94 94 84 106 74" stroke={light ? '#0d3320' : '#23663a'} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span aria-hidden="true" style={{ lineHeight: 1.15, whiteSpace: 'nowrap' }}>
        <span style={{ display: 'block', fontWeight: 800, letterSpacing: '-0.5px', fontSize: width * 0.128, color: light ? '#fff' : '#1d4a2c' }}>
          Nessa<span style={{ color: light ? '#8fdca8' : '#2f7d43' }}>Hub</span>
        </span>
        {tagline ? <span style={{ display: 'block', fontStyle: 'italic', fontWeight: 600, fontSize: width * 0.037, color: light ? '#cdeed7' : '#23663a' }}>Better Health. Brighter Tomorrow.</span> : null}
      </span>
    </span>
  );
}

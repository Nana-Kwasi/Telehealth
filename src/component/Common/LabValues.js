import React from 'react';
import { FLAG_META, flagFor } from '../Dashboard/Diagnostic/diagUi';

/**
 * The measured values of a lab result, with the normal range and a flag for each.
 *
 * Only the lab's own screens used to show these: the ordering doctor and the
 * patient opened a finished result and saw no numbers at all.
 */
export function parseLabValues(json) {
  try { const v = JSON.parse(json || '[]'); return Array.isArray(v) ? v.filter((x) => x && x.name) : []; } catch { return []; }
}

export default function LabValues({ result, forPatient = false }) {
  const values = parseLabValues(result?.valuesJson);
  if (!values.length && !result?.critical) return null;
  const th = { padding: '0.5rem 0.7rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' };
  const td = { padding: '0.55rem 0.7rem', borderTop: '1px solid #eef2f6', fontSize: '0.88rem', color: '#0f172a' };
  return (
    <div>
      {result.critical ? (
        <div role="alert" style={{ background: '#fef2f2', border: '1.5px solid #fecaca', borderRadius: 10, padding: '0.7rem 0.9rem', color: '#991b1b', fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.7rem' }}>
          {forPatient ? 'This result needs prompt attention. Please contact your doctor now.' : 'Critical result. This needs urgent attention.'}
        </div>
      ) : null}
      {values.length ? (
        <div style={{ border: '1.5px solid #e2e8f0', borderRadius: 10, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: '#f8fafc' }}><tr><th style={th}>Test</th><th style={th}>Result</th><th style={th}>Normal range</th><th style={th} aria-label="Flag" /></tr></thead>
            <tbody>{values.map((v, i) => {
              const flag = FLAG_META[v.flag || (v.low != null || v.high != null ? flagFor({ kind: 'num', ...v }, v.value) : '')];
              const range = v.range || (v.low != null || v.high != null ? `${v.low ?? ''}–${v.high ?? ''} ${v.unit || ''}`.trim() : '');
              return (
                <tr key={`${v.name}-${i}`}>
                  <td style={td}>{v.name}</td>
                  <td style={{ ...td, fontWeight: 700, whiteSpace: 'nowrap' }}>{v.value} {v.unit}</td>
                  <td style={{ ...td, color: '#64748b' }}>{range || '—'}</td>
                  <td style={td}>{flag ? <span style={{ background: flag.bg, color: flag.fg, borderRadius: 20, padding: '0.15rem 0.55rem', fontSize: '0.7rem', fontWeight: 700, whiteSpace: 'nowrap' }}>{flag.label}</span> : null}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

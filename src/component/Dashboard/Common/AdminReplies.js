import React from 'react';

/** What the support team answered, under the person's own request. */
export default function AdminReplies({ replies }) {
  const list = Array.isArray(replies) ? replies : [];
  if (!list.length) return <p style={{ margin: '0.6rem 0 0', fontSize: '0.82rem', color: '#94a3b8' }}>No reply yet.</p>;
  return list.map((r, i) => {
    const at = r?.sentAt?.seconds ? new Date(r.sentAt.seconds * 1000) : r?.sentAt ? new Date(r.sentAt) : null;
    return (
      <div key={i} style={{ marginTop: '0.6rem', padding: '0.7rem 0.9rem', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 10 }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0369a1' }}>
          NessaHub support{at && !Number.isNaN(at.getTime()) ? ` · ${at.toLocaleString()}` : ''}
        </div>
        <div style={{ fontSize: '0.88rem', color: '#0c4a6e', whiteSpace: 'pre-wrap', marginTop: 2 }}>{typeof r === 'string' ? r : (r?.text || r?.message || '')}</div>
      </div>
    );
  });
}

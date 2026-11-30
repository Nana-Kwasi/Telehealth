import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import * as HI from '@healthicons/react';
import { api } from '../../services/apiClient';
import EmptyState, { IconBubble } from './EmptyState';
import { groupIcon, CATEGORY, AUDIENCE } from './communityIcons';
import './CommunityModeration.css';

/*
 * Community moderation, for the clinicians and staff NessaHub appoints, and for
 * administrators (who moderate every group and also manage the groups).
 *
 *   Groups        the groups I moderate, with what needs attention
 *     └ a group   Posts (every state) · Members · Announcement · History
 *   Review queue  held posts and replies, and reports, safety first
 *   Activity      what moderators did
 *   Manage groups (admin) create, edit, order, archive, moderators
 */

const REASON = { safety: 'Safety concern', health_advice: 'Medicine advice', contact_details: 'Link or phone number' };
const STATUS = { visible: ['Visible', 'ok'], held: ['Waiting for review', 'wait'], hidden: ['Hidden', 'warn'], removed: ['Removed', 'muted'] };
const MEMBER = { active: ['Active', 'ok'], muted: ['Paused', 'wait'], banned: ['Removed', 'warn'] };
const ACTION = {
  approve: 'Published', hide: 'Hid', remove: 'Removed', pin: 'Pinned', unpin: 'Unpinned', mute: 'Paused member', unmute: 'Un-paused member',
  ban: 'Removed member', reinstate: 'Reinstated member', announce: 'Posted an announcement', announce_pin: 'Posted and pinned an announcement',
};
const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const n = (v) => Number(v || 0);

function Pill({ tone, children }) { return <span className={`cmx-pill ${tone || ''}`}>{children}</span>; }

export default function CommunityModeration({ admin = false }) {
  const [tab, setTab] = useState('groups');
  const [groups, setGroups] = useState(null);
  const [queue, setQueue] = useState(null);
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/api/v1/community/moderation/groups').then((g) => setGroups(Array.isArray(g) ? g : [])).catch((e) => { setGroups([]); setError(e?.message || 'Could not load.'); });
    api('/api/v1/community/moderation/queue').then(setQueue).catch(() => setQueue({ held: [], reports: [], groups: [] }));
  }, []);
  useEffect(() => { load(); }, [load]);
  const flash = (t) => { setMsg(t); setError(''); setTimeout(() => setMsg(''), 3500); };

  const waiting = queue ? queue.held.length + queue.reports.length : 0;
  const tabs = [
    ['groups', admin ? 'All groups' : 'My groups'],
    ['queue', `Review queue${waiting ? ` (${waiting})` : ''}`],
    ['activity', 'Activity'],
    ...(admin ? [['manage', 'Manage groups']] : []),
  ];

  if (open) {
    return (
      <div className="cmx-page">
        <GroupWorkspace group={open} onBack={() => { setOpen(null); load(); }} onFlash={flash} />
        {msg ? <div className="cmx-toast" role="status">{msg}</div> : null}
      </div>
    );
  }

  return (
    <div className="cmx-page">
      <header className="cmx-head">
        <div className="cmx-head-title">
          <IconBubble icon={HI.GroupDiscussionMeetingx3} tone="indigo" size={28} />
          <div>
            <h1>{admin ? 'Community' : 'Community moderation'}</h1>
            <p>{admin
              ? 'Every community group: what needs attention, who moderates it, and the groups themselves.'
              : 'The groups you look after for NessaHub. Safety concerns come first: if a member may be in danger, also reach out through their care team.'}</p>
          </div>
        </div>
      </header>

      {admin ? <AdminOverview /> : null}

      <nav className="cmx-tabs" role="tablist">
        {tabs.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </nav>
      {error ? <p className="cmx-err">{error}</p> : null}
      {msg ? <div className="cmx-toast" role="status">{msg}</div> : null}

      {tab === 'groups' && (
        groups === null ? <p className="cmx-muted">Loading…</p>
          : groups.length === 0 ? (
            <div className="cmx-card"><EmptyState icon={HI.CommunityMeeting} tone="teal" title="You do not moderate any groups yet">An administrator can add you to a group from Admin › Community › Manage groups.</EmptyState></div>
          ) : (
            <div className="cmx-grid">
              {groups.map((g) => <GroupTile key={g.id} g={g} onOpen={() => setOpen(g)} />)}
            </div>
          )
      )}
      {tab === 'queue' && <ReviewQueue queue={queue} onDone={(t) => { flash(t); load(); }} onError={setError} />}
      {tab === 'activity' && <ActivityLog />}
      {tab === 'manage' && admin && <ManageGroups onOpen={setOpen} onFlash={flash} onChanged={load} />}
    </div>
  );
}

function GroupTile({ g, onOpen }) {
  const [Icon, tone] = groupIcon(g);
  const attention = n(g.held) + n(g.open_reports);
  return (
    <button type="button" className={`cmx-tile ${g.archived ? 'is-archived' : ''}`} onClick={onOpen}>
      <div className="cmx-tile-top">
        <IconBubble icon={Icon} tone={tone} size={26} />
        <div className="cmx-tile-name">
          <strong>{g.name}</strong>
          <span>{CATEGORY[g.category] || g.category} · {AUDIENCE[g.audience] || g.audience}</span>
        </div>
        {g.safety_waiting ? <Pill tone="warn">Safety</Pill> : attention ? <Pill tone="wait">{attention} to review</Pill> : g.archived ? <Pill tone="muted">Archived</Pill> : null}
      </div>
      <div className="cmx-tile-stats">
        <div><b>{n(g.members)}</b><span>members</span></div>
        <div><b>{n(g.posts_week)}</b><span>posts this week</span></div>
        <div><b>{n(g.held)}</b><span>waiting</span></div>
        <div><b>{n(g.open_reports)}</b><span>reports</span></div>
      </div>
      <span className="cmx-tile-foot">Last post {when(g.last_post)} · Open group ›</span>
    </button>
  );
}

/* ── One group ─────────────────────────────────────────────────────────── */

function GroupWorkspace({ group, onBack, onFlash }) {
  const [tab, setTab] = useState('posts');
  const [Icon, tone] = groupIcon(group);
  return (
    <>
      <button type="button" className="cmx-back" onClick={onBack}>‹ Back to groups</button>
      <header className="cmx-card cmx-group-head">
        <IconBubble icon={Icon} tone={tone} size={32} />
        <div className="cmx-group-title">
          <h1>{group.name}</h1>
          <p>{group.description}</p>
          <div className="cmx-pills">
            <Pill>{CATEGORY[group.category] || group.category}</Pill>
            <Pill>{AUDIENCE[group.audience] || group.audience}</Pill>
            {group.archived ? <Pill tone="muted">Archived</Pill> : null}
          </div>
        </div>
        <div className="cmx-group-stats">
          <div><b>{n(group.members)}</b><span>members</span></div>
          <div><b>{n(group.posts_week)}</b><span>posts this week</span></div>
          <div><b>{n(group.held)}</b><span>waiting</span></div>
          <div><b>{n(group.open_reports)}</b><span>reports</span></div>
        </div>
      </header>
      <nav className="cmx-tabs" role="tablist">
        {[['posts', 'Posts'], ['members', 'Members'], ['announce', 'Post an announcement'], ['history', 'History']].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </nav>
      {tab === 'posts' && <GroupPosts group={group} onFlash={onFlash} />}
      {tab === 'members' && <GroupMembers group={group} onFlash={onFlash} />}
      {tab === 'announce' && <Announce group={group} onDone={(t) => { onFlash(t); setTab('posts'); }} />}
      {tab === 'history' && <ActivityLog groupId={group.id} />}
    </>
  );
}

function GroupPosts({ group, onFlash }) {
  const [status, setStatus] = useState('');
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api(`/api/v1/community/moderation/groups/${group.id}/posts${status ? `?status=${status}` : ''}`)
      .then((l) => setPosts(Array.isArray(l) ? l : [])).catch((e) => { setPosts([]); setError(e?.message || 'Could not load.'); });
  }, [group.id, status]);
  useEffect(() => { load(); }, [load]);
  const act = async (type, id, action, done) => {
    setError('');
    try { await api(`/api/v1/community/moderation/${type}/${id}`, { method: 'POST', body: { action } }); onFlash(done); load(); }
    catch (e) { setError(e?.message || 'Could not do that.'); }
  };
  return (
    <section className="cmx-card">
      <div className="cmx-filter">
        {[['', 'All'], ['held', 'Waiting'], ['visible', 'Visible'], ['hidden', 'Hidden'], ['removed', 'Removed']].map(([k, l]) => (
          <button key={k || 'all'} type="button" className={status === k ? 'is-on' : ''} onClick={() => setStatus(k)}>{l}</button>
        ))}
      </div>
      {error ? <p className="cmx-err">{error}</p> : null}
      {posts === null ? <p className="cmx-muted">Loading…</p> : posts.length === 0 ? (
        <EmptyState compact icon={HI.GroupDiscussionMeetingx3} tone="indigo" title="No posts here" />
      ) : posts.map((p) => <ModPost key={p.id} p={p} act={act} />)}
    </section>
  );
}

function ModPost({ p, act }) {
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState(null);
  const [label, tone] = STATUS[p.status] || [p.status, ''];
  const loadReplies = useCallback(() => {
    api(`/api/v1/community/moderation/posts/${p.id}/comments`).then((l) => setReplies(Array.isArray(l) ? l : [])).catch(() => setReplies([]));
  }, [p.id]);
  useEffect(() => { if (open) loadReplies(); }, [open, loadReplies]);
  const doReply = async (id, action) => { await act('comment', id, action, action === 'approve' ? 'Reply published.' : 'Done.'); loadReplies(); };
  return (
    <article className={`cmx-post ${p.hold_reason === 'safety' ? 'is-urgent' : ''}`}>
      <header>
        <div>
          <strong>{p.nickname}</strong>{p.by_moderator ? <Pill tone="ok">Moderator</Pill> : null}
          <span className="cmx-muted"> · {p.author_name || '—'} · {when(p.created_at)}</span>
        </div>
        <div className="cmx-pills">
          {p.pinned ? <Pill tone="ok">Pinned</Pill> : null}
          <Pill tone={tone}>{label}{p.status === 'held' && p.hold_reason ? ` · ${REASON[p.hold_reason] || p.hold_reason}` : ''}</Pill>
          {n(p.open_reports) ? <Pill tone="warn">{p.open_reports} report{n(p.open_reports) === 1 ? '' : 's'}</Pill> : null}
        </div>
      </header>
      <p className="cmx-body">{p.body}</p>
      <div className="cmx-actions">
        {p.status !== 'visible' ? <button type="button" className="cmx-btn primary" onClick={() => act('post', p.id, 'approve', 'Post published.')}>{p.status === 'held' ? 'Publish' : 'Restore'}</button> : null}
        {p.status === 'visible' ? <button type="button" className="cmx-btn" onClick={() => act('post', p.id, p.pinned ? 'unpin' : 'pin', p.pinned ? 'Unpinned.' : 'Pinned to the top.')}>{p.pinned ? 'Unpin' : 'Pin to top'}</button> : null}
        {p.status === 'visible' ? <button type="button" className="cmx-btn" onClick={() => act('post', p.id, 'hide', 'Post hidden.')}>Hide</button> : null}
        {p.status !== 'removed' ? <button type="button" className="cmx-btn danger" onClick={() => act('post', p.id, 'remove', 'Post removed.')}>Remove</button> : null}
        <button type="button" className="cmx-link" onClick={() => setOpen(!open)}>{open ? 'Hide replies' : `Replies (${n(p.comment_count)})`}</button>
        <span className="cmx-muted">{n(p.reactions)} reactions</span>
      </div>
      {open ? (
        <div className="cmx-replies">
          {replies === null ? <p className="cmx-muted">Loading…</p> : replies.length === 0 ? <p className="cmx-muted">No replies.</p> : replies.map((c) => (
            <div key={c.id} className="cmx-reply">
              <div><strong>{c.nickname}</strong><span className="cmx-muted"> · {c.author_name || '—'} · {when(c.created_at)}</span> <Pill tone={(STATUS[c.status] || [])[1]}>{(STATUS[c.status] || [c.status])[0]}</Pill></div>
              <p className="cmx-body">{c.body}</p>
              <div className="cmx-actions">
                {c.status !== 'visible' ? <button type="button" className="cmx-link" onClick={() => doReply(c.id, 'approve')}>{c.status === 'held' ? 'Publish' : 'Restore'}</button> : null}
                {c.status === 'visible' ? <button type="button" className="cmx-link" onClick={() => doReply(c.id, 'hide')}>Hide</button> : null}
                {c.status !== 'removed' ? <button type="button" className="cmx-link danger" onClick={() => doReply(c.id, 'remove')}>Remove</button> : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function GroupMembers({ group, onFlash }) {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api(`/api/v1/community/moderation/groups/${group.id}/members${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)
      .then((l) => setRows(Array.isArray(l) ? l : [])).catch((e) => { setRows([]); setError(e?.message || 'Could not load.'); });
  }, [group.id, q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const act = async (userId, action, done) => {
    setError('');
    try { await api(`/api/v1/community/moderation/groups/${group.id}/members/${userId}`, { method: 'POST', body: { action, days: 7 } }); onFlash(done); load(); }
    catch (e) { setError(e?.message || 'Could not do that.'); }
  };
  return (
    <section className="cmx-card">
      <div className="cmx-toolbar">
        <input type="search" placeholder="Search by nickname or name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search members" />
        <span className="cmx-muted">{rows ? `${rows.length} member${rows.length === 1 ? '' : 's'}` : ''}</span>
      </div>
      {error ? <p className="cmx-err">{error}</p> : null}
      {rows === null ? <p className="cmx-muted">Loading…</p> : rows.length === 0 ? (
        <EmptyState compact icon={HI.People} tone="teal" title="No members found" />
      ) : (
        <div className="cmx-table-wrap">
          <table className="cmx-table">
            <thead><tr><th>Member</th><th>Status</th><th>Joined</th><th>Posts</th><th>Taken down</th><th>Open reports</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {rows.map((m) => {
                const [label, tone] = MEMBER[m.status] || [m.status, ''];
                return (
                  <tr key={m.user_id}>
                    <td><strong>{m.nickname}</strong><span className="cmx-sub">{m.full_name} · {String(m.role || '').toLowerCase() === 'patient' ? 'Medical patient' : 'Therapy client'}</span></td>
                    <td><Pill tone={tone}>{label}</Pill>{m.status === 'muted' && m.muted_until ? <span className="cmx-sub">until {when(m.muted_until)}</span> : null}</td>
                    <td>{when(m.joined_at)}</td>
                    <td>{n(m.posts)}</td>
                    <td>{n(m.taken_down)}</td>
                    <td>{n(m.open_reports) ? <Pill tone="warn">{m.open_reports}</Pill> : 0}</td>
                    <td className="cmx-row-actions">
                      {m.status === 'active' ? <button type="button" className="cmx-link" onClick={() => act(m.user_id, 'mute', `${m.nickname} paused for 7 days.`)}>Pause 7 days</button> : null}
                      {m.status === 'muted' ? <button type="button" className="cmx-link" onClick={() => act(m.user_id, 'unmute', `${m.nickname} can post again.`)}>Un-pause</button> : null}
                      {m.status !== 'banned' ? <button type="button" className="cmx-link danger" onClick={() => act(m.user_id, 'ban', `${m.nickname} removed from the group.`)}>Remove</button>
                        : <button type="button" className="cmx-link" onClick={() => act(m.user_id, 'reinstate', `${m.nickname} reinstated.`)}>Reinstate</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Announce({ group, onDone }) {
  const [body, setBody] = useState('');
  const [pin, setPin] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async () => {
    setBusy(true); setError('');
    try {
      const r = await api(`/api/v1/community/moderation/groups/${group.id}/announcements`, { method: 'POST', body: { body, pin } });
      setBody('');
      onDone(`Announcement posted${pin ? ' and pinned' : ''}. ${r.told} member${r.told === 1 ? '' : 's'} notified.`);
    } catch (e) { setError(e?.message || 'Could not post.'); }
    finally { setBusy(false); }
  };
  return (
    <section className="cmx-card">
      <h2 className="cmx-h2">Post an announcement to {group.name}</h2>
      <p className="cmx-muted">A welcome, a reminder of the rules, or news for the group. It appears from “Moderator” and every member is notified in the app.</p>
      <textarea rows={5} value={body} maxLength={4000} onChange={(e) => setBody(e.target.value)} placeholder="Welcome to the group! Please read the rules before your first post…" aria-label="Announcement" />
      <label className="cmx-check"><input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} /> Pin it to the top of the group</label>
      {error ? <p className="cmx-err">{error}</p> : null}
      <div className="cmx-actions end"><button type="button" className="cmx-btn primary" onClick={send} disabled={busy || body.trim().length < 5}>{busy ? 'Posting…' : 'Post announcement'}</button></div>
    </section>
  );
}

/* ── Review queue and activity ─────────────────────────────────────────── */

function ReviewQueue({ queue, onDone, onError }) {
  if (!queue) return <p className="cmx-muted">Loading…</p>;
  const act = async (fn, done) => { onError(''); try { await fn(); onDone(done); } catch (e) { onError(e?.message || 'Could not do that.'); } };
  const moderate = (type, id, action) => act(() => api(`/api/v1/community/moderation/${type}/${id}`, { method: 'POST', body: { action } }), action === 'approve' ? 'Published.' : 'Done.');
  const member = (group, user, action) => act(() => api(`/api/v1/community/moderation/groups/${group}/members/${user}`, { method: 'POST', body: { action, days: 7 } }),
    action === 'ban' ? 'Member removed from the group.' : 'Member paused for 7 days.');
  return (
    <div className="cmx-cols">
      <section className="cmx-card">
        <h2 className="cmx-h2">Waiting for review <Pill tone={queue.held.length ? 'wait' : 'ok'}>{queue.held.length}</Pill></h2>
        {queue.held.length === 0 ? <EmptyState compact icon={HI.HealthDataSecurity} tone="emerald" title="Nothing waiting">Every post and reply has been reviewed.</EmptyState> : queue.held.map((h) => (
          <article key={`${h.type}-${h.id}`} className={`cmx-post ${h.hold_reason === 'safety' ? 'is-urgent' : ''}`}>
            <header>
              <div><strong>{h.group_name}</strong><span className="cmx-muted"> · {h.type} by {h.nickname} · {when(h.created_at)}</span></div>
              <Pill tone={h.hold_reason === 'safety' ? 'warn' : 'wait'}>{h.status === 'hidden' ? 'Hidden after reports' : REASON[h.hold_reason] || 'Held'}</Pill>
            </header>
            <p className="cmx-body">{h.body}</p>
            <div className="cmx-actions">
              <button type="button" className="cmx-btn primary" onClick={() => moderate(h.type, h.id, 'approve')}>Publish</button>
              <button type="button" className="cmx-btn danger" onClick={() => moderate(h.type, h.id, 'remove')}>Remove</button>
              <button type="button" className="cmx-link" onClick={() => member(h.group_id, h.author_id, 'mute')}>Pause writer 7 days</button>
            </div>
          </article>
        ))}
      </section>
      <section className="cmx-card">
        <h2 className="cmx-h2">Reports <Pill tone={queue.reports.length ? 'wait' : 'ok'}>{queue.reports.length}</Pill></h2>
        {queue.reports.length === 0 ? <EmptyState compact icon={HI.CommunityMeeting} tone="teal" title="No open reports">The groups are calm right now.</EmptyState> : queue.reports.map((r) => (
          <article key={r.id} className={`cmx-post ${r.reason === 'worrying' ? 'is-urgent' : ''}`}>
            <header>
              <div><strong>{r.group_name}</strong><span className="cmx-muted"> · {r.target_type} · {when(r.created_at)}</span></div>
              <Pill tone={r.reason === 'worrying' ? 'warn' : 'wait'}>{r.reason.replace('_', ' ')}</Pill>
            </header>
            <p className="cmx-body">{r.body}</p>
            {r.details ? <p className="cmx-muted">“{r.details}”</p> : null}
            <div className="cmx-actions">
              <button type="button" className="cmx-btn" onClick={() => act(() => api(`/api/v1/community/moderation/reports/${r.id}/dismiss`, { method: 'POST', body: {} }), 'Report dismissed.')}>Nothing wrong</button>
              {r.target_status !== 'visible' ? <button type="button" className="cmx-btn" onClick={() => moderate(r.target_type, r.target_id, 'approve')}>Restore</button> : null}
              <button type="button" className="cmx-btn danger" onClick={() => moderate(r.target_type, r.target_id, 'remove')}>Remove it</button>
              <button type="button" className="cmx-link" onClick={() => member(r.group_id, r.author_id, 'mute')}>Pause writer</button>
              <button type="button" className="cmx-link danger" onClick={() => member(r.group_id, r.author_id, 'ban')}>Remove writer</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

function ActivityLog({ groupId = null }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    api(`/api/v1/community/moderation/log${groupId ? `?groupId=${groupId}` : ''}`).then((l) => setRows(Array.isArray(l) ? l : [])).catch(() => setRows([]));
  }, [groupId]);
  return (
    <section className="cmx-card">
      {rows === null ? <p className="cmx-muted">Loading…</p> : rows.length === 0 ? (
        <EmptyState compact icon={HI.Heartbeat} tone="rose" title="Nothing yet">Moderation actions appear here as they happen.</EmptyState>
      ) : (
        <ol className="cmx-log">
          {rows.map((r) => (
            <li key={r.id}>
              <span className="cmx-log-dot" aria-hidden />
              <div>
                <strong>{r.moderator_name || 'A moderator'}</strong> {String(ACTION[r.action] || r.action).toLowerCase()}
                {!groupId ? <> in <strong>{r.group_name}</strong></> : null}
                {r.target_preview ? <span className="cmx-muted"> — “{r.target_preview}”</span> : null}
                {r.note ? <span className="cmx-sub">Note: {r.note}</span> : null}
              </div>
              <time>{when(r.created_at)}</time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ── Administration ────────────────────────────────────────────────────── */

function AdminOverview() {
  const [o, setO] = useState(null);
  useEffect(() => { api('/api/v1/community/admin/overview').then(setO).catch(() => setO(null)); }, []);
  if (!o) return null;
  const tiles = [
    ['Active groups', o.groups, `${n(o.archived)} archived`, ''],
    ['Members', o.members, `${n(o.nicknames)} nicknames chosen`, ''],
    ['Posts this week', o.postsWeek, `${n(o.repliesWeek)} replies`, ''],
    ['Waiting for review', o.held, 'Held posts and replies', n(o.held) ? 'wait' : ''],
    ['Open reports', o.openReports, 'Reported by members', n(o.openReports) ? 'wait' : ''],
    ['Moderators', o.moderators, `${n(o.withoutModerator)} group${n(o.withoutModerator) === 1 ? '' : 's'} without one`, n(o.withoutModerator) ? 'warn' : ''],
    ['Paused members', o.paused, `${n(o.removed)} removed`, ''],
  ];
  return (
    <div className="cmx-stats">
      {tiles.map(([l, v, sub, tone]) => (
        <div key={l} className={`cmx-stat ${tone}`}><span>{l}</span><b>{n(v)}</b><small>{sub}</small></div>
      ))}
    </div>
  );
}

function ManageGroups({ onOpen, onFlash, onChanged }) {
  const [groups, setGroups] = useState(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [aud, setAud] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api('/api/v1/community/admin/groups').then((g) => setGroups(Array.isArray(g) ? g : [])).catch((e) => { setGroups([]); setError(e?.message || 'Could not load.'); });
  }, []);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, done) => { setError(''); try { const r = await fn(); if (Array.isArray(r)) setGroups(r); else load(); onChanged(); if (done) onFlash(done); } catch (e) { setError(e?.message || 'Could not do that.'); } };

  const shown = useMemo(() => (groups || []).filter((g) => (showArchived || !g.archived)
    && (!cat || g.category === cat) && (!aud || g.audience === aud)
    && (!q.trim() || `${g.name} ${g.description}`.toLowerCase().includes(q.trim().toLowerCase()))), [groups, q, cat, aud, showArchived]);

  return (
    <>
      <div className="cmx-toolbar cmx-card">
        <input type="search" placeholder="Search groups" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search groups" />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Section">
          <option value="">All sections</option>{Object.entries(CATEGORY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select value={aud} onChange={(e) => setAud(e.target.value)} aria-label="Open to">
          <option value="">Open to anyone</option>{Object.entries(AUDIENCE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <label className="cmx-check"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived</label>
        <button type="button" className="cmx-btn primary" onClick={() => setEditing({ category: 'medical', audience: 'medical' })}>+ New group</button>
      </div>
      {error ? <p className="cmx-err">{error}</p> : null}
      {groups === null ? <p className="cmx-muted">Loading…</p> : shown.length === 0 ? (
        <div className="cmx-card"><EmptyState compact icon={HI.CommunityMeeting} tone="teal" title="No groups match" /></div>
      ) : (
        <div className="cmx-admin-list">
          {shown.map((g, i) => (
            <AdminGroupRow key={g.id} g={g} first={i === 0} last={i === shown.length - 1}
              onOpen={() => onOpen(g)} onEdit={() => setEditing(g)}
              onMove={(direction) => run(() => api(`/api/v1/community/admin/groups/${g.id}/move`, { method: 'POST', body: { direction } }))}
              onArchive={() => run(() => api(`/api/v1/community/admin/groups/${g.id}`, { method: 'PUT', body: { name: g.name, description: g.description, category: g.category, audience: g.audience, archived: !g.archived } }),
                g.archived ? `${g.name} restored.` : `${g.name} archived. Its posts are kept.`)}
              onRun={run} />
          ))}
        </div>
      )}
      {editing ? <GroupEditor initial={editing} onClose={() => setEditing(null)}
        onSaved={(name) => { setEditing(null); load(); onChanged(); onFlash(`${name} saved.`); }} /> : null}
    </>
  );
}

function AdminGroupRow({ g, first, last, onOpen, onEdit, onMove, onArchive, onRun }) {
  const [Icon, tone] = groupIcon(g);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  useEffect(() => {
    if (search.trim().length < 2) { setResults([]); return undefined; }
    const t = setTimeout(() => {
      api(`/api/v1/community/admin/staff?q=${encodeURIComponent(search.trim())}`).then((r) => setResults(Array.isArray(r) ? r : [])).catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [search]);
  const mods = g.moderators || [];
  return (
    <article className={`cmx-card cmx-admin-row ${g.archived ? 'is-archived' : ''}`}>
      <div className="cmx-admin-main">
        <IconBubble icon={Icon} tone={tone} size={26} />
        <div className="cmx-admin-name">
          <strong>{g.name}</strong>
          <p>{g.description}</p>
          <div className="cmx-pills">
            <Pill>{CATEGORY[g.category] || g.category}</Pill>
            <Pill>{AUDIENCE[g.audience] || g.audience}</Pill>
            {g.archived ? <Pill tone="muted">Archived</Pill> : null}
            {mods.length === 0 && !g.archived ? <Pill tone="warn">No moderator</Pill> : null}
          </div>
        </div>
        <div className="cmx-admin-stats">
          <div><b>{n(g.members)}</b><span>members</span></div>
          <div><b>{n(g.posts_week)}</b><span>posts / week</span></div>
          <div><b>{n(g.held)}</b><span>waiting</span></div>
          <div><b>{n(g.open_reports)}</b><span>reports</span></div>
        </div>
      </div>
      <div className="cmx-admin-mods">
        <span className="cmx-label">Moderators</span>
        <div className="cmx-chips">
          {mods.length === 0 ? <span className="cmx-muted">None yet. Administrators get this group's alerts.</span> : mods.map((m) => (
            <span key={m.id} className="cmx-chip">{m.full_name} <small>{String(m.role).toLowerCase()}</small>
              <button type="button" aria-label={`Remove ${m.full_name}`} onClick={() => onRun(() => api(`/api/v1/community/admin/groups/${g.id}/moderators/${m.id}`, { method: 'DELETE' }), `${m.full_name} is no longer a moderator.`)}>×</button>
            </span>
          ))}
        </div>
        <div className="cmx-add-mod">
          <input type="search" placeholder="Add a moderator: search staff by name or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label={`Add a moderator to ${g.name}`} />
          {results.length ? (
            <ul className="cmx-results">
              {results.map((u) => (
                <li key={u.id}><button type="button" onClick={() => { setSearch(''); onRun(() => api(`/api/v1/community/admin/groups/${g.id}/moderators`, { method: 'POST', body: { userId: u.id } }), `${u.full_name} now moderates ${g.name}.`); }}>
                  <strong>{u.full_name}</strong><span>{u.email} · {String(u.role).toLowerCase()}</span>
                </button></li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      <div className="cmx-admin-actions">
        <button type="button" className="cmx-btn primary" onClick={onOpen}>Open group</button>
        <button type="button" className="cmx-btn" onClick={onEdit}>Edit</button>
        {!g.archived ? <>
          <button type="button" className="cmx-icon-btn" onClick={() => onMove('up')} disabled={first} aria-label="Move up">↑</button>
          <button type="button" className="cmx-icon-btn" onClick={() => onMove('down')} disabled={last} aria-label="Move down">↓</button>
        </> : null}
        <button type="button" className="cmx-btn" onClick={onArchive}>{g.archived ? 'Restore' : 'Archive'}</button>
      </div>
    </article>
  );
}

function GroupEditor({ initial, onClose, onSaved }) {
  const [f, setF] = useState({ name: initial.name || '', description: initial.description || '', category: initial.category || 'medical', audience: initial.audience || 'medical' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try {
      await api(initial.id ? `/api/v1/community/admin/groups/${initial.id}` : '/api/v1/community/admin/groups', { method: initial.id ? 'PUT' : 'POST', body: f });
      onSaved(f.name.trim());
    } catch (e) { setError(e?.message || 'Could not save.'); setBusy(false); }
  };
  return createPortal(
    <div className="cmx-modal-back" onClick={onClose}>
      <div className="cmx-modal" role="dialog" aria-modal="true" aria-labelledby="cmx-edit-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="cmx-edit-title">{initial.id ? `Edit ${initial.name}` : 'New group'}</h2>
        <label>Name<input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Living with HIV" /></label>
        <label>Description<textarea rows={3} value={f.description} maxLength={400} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="One or two sentences on what the group is for." /></label>
        <div className="cmx-modal-row">
          <label>Section<select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{Object.entries(CATEGORY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Open to<select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}>{Object.entries(AUDIENCE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </div>
        <p className="cmx-muted">Medical patients see groups open to medical patients; therapy clients see groups open to therapy clients. A group open to both appears on both sides.</p>
        {error ? <p className="cmx-err">{error}</p> : null}
        <div className="cmx-actions end">
          <button type="button" className="cmx-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="cmx-btn primary" onClick={save} disabled={busy || f.name.trim().length < 3 || f.description.trim().length < 10}>{busy ? 'Saving…' : initial.id ? 'Save changes' : 'Create group'}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

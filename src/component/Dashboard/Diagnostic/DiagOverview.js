import React, { useCallback, useEffect, useState } from 'react';
import * as HI from '@healthicons/react';
import { EmptyLine } from '../../Common/EmptyState';
import { useNavigate } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { api } from '../../../services/apiClient';
import { AlertTriangle, BarChart3, Building2, CheckCircle, ClipboardCheck, ClipboardList, Clock, Inbox, RefreshCw, Settings, Shield, Tags, UploadCloud, Wallet } from 'lucide-react';
import { Avatar, Blank, Card, DateTile, Kpis, Launcher, ymd } from '../../Common/dashboard/HomeKit';
import { Bars, CentreHead, Facts, PlaceAndWeather, Steps, TwoLines } from '../../Common/dashboard/CentreKit';
import { STAGES, PRIORITY, priorityOf, fmtHours, fmtDateTime, money } from './diagUi';
import './diagnostics.css';
import Paged from '../../Common/Paged';

/**
 * Lab / scan dashboard home, for both the parent (whole network) and a branch.
 * Everything comes from GET /diagnostics/operations/dashboard, scoped on the
 * server to the signed-in centre.
 */

export function useDiagDashboard(days, branchId) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const q = new URLSearchParams({ days: String(days) });
      if (branchId) q.set('branchId', branchId);
      setData(await api(`/api/v1/diagnostics/operations/dashboard?${q}`));
    } catch (e) { setError(e?.message || 'Could not load the dashboard.'); }
    finally { setLoading(false); }
  }, [days, branchId]);
  useEffect(() => { load(); }, [load]);
  // Keep the board fresh while it is open.
  useEffect(() => { const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);
  return { data, loading, error, reload: load };
}

export function Kpi({ label, value, sub, color, onClick }) {
  return (
    <div className={`dx-kpi ${onClick ? 'dx-kpi--click' : ''}`} style={{ '--kpi': color }} onClick={onClick} role={onClick ? 'button' : undefined}>
      <div className="dx-kpi-label">{label}</div>
      <div className="dx-kpi-value">{value}</div>
      {sub ? <div className="dx-kpi-sub">{sub}</div> : null}
    </div>
  );
}

export function StagePill({ status }) {
  const m = STAGES[status] || STAGES.PENDING;
  return <span className="dx-pill" style={{ background: m.bg, color: m.fg }}><span className="dx-dot" style={{ background: m.dot }} />{m.short}</span>;
}

export function PriorityPill({ priority, hideRoutine = true }) {
  const k = priorityOf(priority);
  if (hideRoutine && k === 'ROUTINE') return null;
  const m = PRIORITY[k];
  return <span className="dx-pill" style={{ background: m.bg, color: m.fg }}>{k === 'STAT' ? '⚡ ' : ''}{m.label}</span>;
}

export function Pipeline({ stages, type, onPick }) {
  const flow = type === 'scan' ? ['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED'] : ['PENDING', 'SAMPLE_COLLECTED', 'IN_PROGRESS', 'COMPLETED'];
  return (
    <div className="dx-pipeline">
      {flow.map((s, i) => (
        <React.Fragment key={s}>
          {i > 0 && <span className="dx-arrow">›</span>}
          <button type="button" className="dx-stage" style={{ background: STAGES[s].bg, color: STAGES[s].fg }} onClick={() => onPick?.(s)}>
            <span className="dx-stage-n">{stages?.[s] ?? 0}</span>
            <span className="dx-stage-l">{STAGES[s].label}</span>
          </button>
        </React.Fragment>
      ))}
      <span className="dx-arrow" />
      <button type="button" className="dx-stage" style={{ background: STAGES.REJECTED.bg, color: STAGES.REJECTED.fg, flex: '0 1 110px' }} onClick={() => onPick?.('REJECTED')}>
        <span className="dx-stage-n">{stages?.REJECTED ?? 0}</span>
        <span className="dx-stage-l">Rejected</span>
      </button>
    </div>
  );
}

export function TrendChart({ series }) {
  const rows = (series || []).map(r => ({ ...r, day: new Date(`${r.date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) }));
  return (
    <div style={{ width: '100%', height: 230 }}>
      <ResponsiveContainer>
        <AreaChart data={rows} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="dxRecv" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity={0.35} /><stop offset="100%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient>
            <linearGradient id="dxDone" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#22c55e" stopOpacity={0.35} /><stop offset="100%" stopColor="#22c55e" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis dataKey="day" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Area type="monotone" dataKey="received" name="Received" stroke="#3b82f6" fill="url(#dxRecv)" strokeWidth={2} />
          <Area type="monotone" dataKey="completed" name="Completed" stroke="#22c55e" fill="url(#dxDone)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TestMix({ mix }) {
  if (!mix?.length) return <p className="dx-empty">No orders in this period.</p>;
  const max = Math.max(...mix.map(m => m.count));
  return (
    <div>
      {mix.map(m => (
        <div key={m.name} className="dx-mix-row">
          <span title={m.name}>{m.name}</span>
          <div className="dx-bar"><span style={{ width: `${(m.count / max) * 100}%` }} /></div>
          <b style={{ textAlign: 'right' }}>{m.count}</b>
        </div>
      ))}
    </div>
  );
}

export function HourlyLoad({ hourly }) {
  const h = hourly || [];
  const max = Math.max(1, ...h);
  const peak = h.indexOf(Math.max(...h));
  return (
    <div>
      <div className="dx-heat">{h.map((v, i) => <span key={i} title={`${String(i).padStart(2, '0')}:00 — ${v}`} style={{ height: `${(v / max) * 100}%` }} />)}</div>
      <div className="dx-heat-axis"><span>00:00</span><span>06:00</span><span>12:00</span><span style={{ textAlign: 'right' }}>18:00</span></div>
      {h.some(Boolean) && <p className="dx-card-hint" style={{ margin: '0.5rem 0 0' }}>Busiest hour: <b>{String(peak).padStart(2, '0')}:00–{String(peak + 1).padStart(2, '0')}:00</b> — plan staff around it.</p>}
    </div>
  );
}

export function TatGauge({ tat }) {
  const pct = tat?.withinTargetPct ?? 0;
  const color = pct >= 90 ? '#16a34a' : pct >= 70 ? '#f59e0b' : '#dc2626';
  return (
    <div className="dx-gauge">
      <div className="dx-ring" style={{ background: `conic-gradient(${color} ${pct * 3.6}deg, #f1f5f9 0)` }}><div style={{ color }}>{pct}%</div></div>
      <div style={{ fontSize: '0.82rem', color: '#334155', lineHeight: 1.6 }}>
        <div><b>{pct}%</b> finished within target</div>
        <div>Average <b>{fmtHours(tat?.avgHours)}</b> · median <b>{fmtHours(tat?.medianHours)}</b></div>
        <div className="dx-card-hint">Target: STAT 2h · urgent 6h · catalog turnaround, else 24h lab / 48h scan</div>
      </div>
    </div>
  );
}

export function OrderRows({ rows, onOpen, extra }) {
  if (!rows?.length) return null;
  return (
    <ul className="dx-list">
      <Paged items={rows}>{(rows) => rows.map(r => (
        <li key={r.orderId} className="dx-row" onClick={() => onOpen?.(r)}>
          <PriorityPill priority={r.priority} />
          <div className="dx-row-main">
            <div className="dx-row-title">{r.patientName || 'Patient'} · {r.testType || 'Test'}</div>
            <div className="dx-row-meta">{[r.orderCode, r.branchName].filter(Boolean).join(' · ')}</div>
          </div>
          {extra?.(r)}
        </li>
      ))}</Paged>
    </ul>
  );
}

export function BranchTable({ branches, onOpen, currency = 'GHS' }) {
  if (!branches?.length) return <p className="dx-empty"><EmptyLine icon={HI.Pharmacy} tone="emerald">No branches yet. Add one under Branches.</EmptyLine></p>;
  const best = [...branches].filter(b => b.avgTatHours != null).sort((a, b) => a.avgTatHours - b.avgTatHours)[0];
  return (
    <div className="dx-table-wrap">
      <table className="dx-table">
        <thead><tr><th>Branch</th><th>Status</th><th>Orders</th><th>Open</th><th>Done</th><th>Overdue</th><th>Avg TAT</th><th>Completion</th><th>Revenue</th></tr></thead>
        <tbody>
          <Paged items={branches} table>{(branches) => branches.map(b => (
            <tr key={b.branchId} className="dx-click" onClick={() => onOpen?.(b)}>
              <td><b>{b.name || 'Branch'}</b>{best && best.branchId === b.branchId ? <span className="dx-pill" style={{ background: '#dcfce7', color: '#166534', marginLeft: 6 }}>Fastest</span> : null}<div className="dx-card-hint">{b.city || ''}</div></td>
              <td><span className="dx-pill" style={b.status === 'active' ? { background: '#dcfce7', color: '#166534' } : { background: '#fee2e2', color: '#991b1b' }}>{b.status}</span></td>
              <td>{b.total}</td>
              <td>{b.open}</td>
              <td>{b.completed}</td>
              <td style={{ color: b.overdue ? '#b91c1c' : undefined, fontWeight: b.overdue ? 800 : 400 }}>{b.overdue}</td>
              <td>{fmtHours(b.avgTatHours)}</td>
              <td style={{ minWidth: 110 }}>
                {b.completionRate == null ? '—' : (<><div className="dx-bar"><span style={{ width: `${b.completionRate}%` }} /></div><span className="dx-card-hint">{b.completionRate}%</span></>)}
              </td>
              <td style={{ whiteSpace: 'nowrap' }}>{money(b.revenue, currency)}</td>
            </tr>
          ))}</Paged>
        </tbody>
      </table>
    </div>
  );
}

export function RangeSeg({ value, onChange, options = [7, 14, 30, 90] }) {
  return (
    <div className="dx-seg">
      {options.map(d => <button key={d} type="button" className={value === d ? 'on' : ''} onClick={() => onChange(d)}>{d}d</button>)}
    </div>
  );
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Today's opening hours, from the centre's own settings. */
function hoursToday({ open24h, hours } = {}) {
  if (open24h) return 'All day';
  const d = hours?.[['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date().getDay()]];
  if (!d) return null;
  return d.closed ? 'Closed today' : d.open && d.close ? `${d.open} to ${d.close}` : null;
}

export default function DiagOverview({ type = 'lab', profile, mode = 'branch' }) {
  const navigate = useNavigate();
  const [days, setDays] = useState(14);
  const [centre, setCentre] = useState(null);
  const { data, loading, error, reload } = useDiagDashboard(days);
  const isParent = mode === 'parent';
  const lab = type === 'lab';
  const name = isParent ? (profile?.labName || profile?.centerName || profile?.name) : profile?.branchName;
  const ordersPath = '/dashboard/orders';
  const openOrder = (r) => navigate(`${ordersPath}/${r.orderId}`);
  const list = (tab) => navigate(ordersPath, tab ? { state: { tab } } : undefined);
  useEffect(() => { api('/api/v1/diagnostics/operations/settings').then(setCentre).catch(() => {}); }, []);

  const t = data?.totals || {};
  const currency = data?.revenue?.currency || 'GHS';
  const nextUp = data?.nextUp || [];
  const upload = data?.toUpload || { count: 0, rows: [] };
  const results = data?.recentResults || [];
  const criticals = data?.critical || [];
  const noun = lab ? 'test' : 'scan';
  const series = (data?.series || []).map((r) => ({ ...r, day: new Date(`${r.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) }));
  const before = data?.previous;
  const compared = before ? (t.inRange === before.received ? 'Same as the period before'
    : `${Math.abs(t.inRange - before.received)} ${t.inRange > before.received ? 'more' : 'fewer'} than the ${days} days before`) : `Last ${days} days`;
  const hourly = data?.hourly || [];
  const peak = hourly.some(Boolean) ? hourly.indexOf(Math.max(...hourly)) : null;
  const settings = centre?.settings || {};
  const hours = hoursToday(settings);
  const catalogue = centre?.stats?.catalogItems;

  const line = !data ? (error || 'Getting today’s work…')
    : !t.open ? `No ${noun}s are waiting. New orders appear here as doctors send them.`
      : `${plural(t.open, `${noun} is`, `${noun}s are`)} open${t.urgentOpen ? `, ${t.urgentOpen} urgent` : ''}${t.overdue ? `, ${t.overdue} running late` : ', all on time'}.`;
  const blank = <div aria-label="Loading"><div className="hk-skel" /><div className="hk-skel" /><div className="hk-skel" /></div>;
  const stage = (k) => data?.stages?.[k] ?? 0;
  const steps = lab
    ? [['PENDING', 'To collect', 'sample not taken', 'amber'], ['SAMPLE_COLLECTED', 'Collected', 'ready to test', 'blue'], ['IN_PROGRESS', 'Testing', 'on the bench', 'violet'], ['COMPLETED', 'Done', 'finished', 'green']]
    : [['PENDING', 'To book', 'no time yet', 'amber'], ['SCHEDULED', 'Booked', 'has a time', 'violet'], ['IN_PROGRESS', 'Scanning', 'in the room', 'blue'], ['COMPLETED', 'Done', 'finished', 'green']];

  const actions = [
    { Icon: ClipboardList, label: isParent ? 'All orders' : 'Worklist', tone: 'blue', badge: t.open, onClick: () => list() },
    { Icon: UploadCloud, label: 'Results', tone: 'green', badge: upload.count, onClick: () => navigate('/dashboard/results') },
    { Icon: Clock, label: 'Running late', tone: 'rose', badge: t.overdue, onClick: () => list('overdue') },
    { Icon: Tags, label: lab ? 'Test prices' : 'Scan prices', tone: 'amber', onClick: () => navigate('/dashboard/catalog') },
    ...(isParent ? [{ Icon: Building2, label: 'Branches', tone: 'violet', onClick: () => navigate('/dashboard/branches') }] : []),
    { Icon: Shield, label: 'Claims', tone: 'teal', onClick: () => navigate('/dashboard/insurance-claims') },
    { Icon: ClipboardCheck, label: 'Approvals', tone: 'green', onClick: () => navigate('/dashboard/preauth') },
    { Icon: BarChart3, label: 'Reports', tone: 'blue', onClick: () => navigate('/dashboard/reports') },
    { Icon: Settings, label: 'Settings', tone: 'slate', onClick: () => navigate('/dashboard/settings') },
  ];

  return (
    <div className={`pharmacy-page dx hk-home ct-home ${lab ? 'is-lab' : 'is-scan dx--scan'}`}>
      <CentreHead name={name} line={line} tools={<RangeSeg value={days} onChange={setDays} />} actions={[
        { label: isParent ? 'All orders' : 'Open worklist', Icon: ClipboardList, onClick: () => list() },
        { label: loading ? 'Refreshing…' : 'Refresh', Icon: RefreshCw, onClick: reload },
      ]} />

      {criticals.length > 0 ? (
        <div className="ct-alert" role="status"><AlertTriangle size={20} />
          <p><strong>{plural(data.results.criticalInRange, 'critical result')} in the last {days} days.</strong> The doctor was told automatically. Call them too if your rules ask for it.</p>
          <button type="button" className="hk-btn is-small" onClick={() => openOrder(criticals[0])}>Open latest</button>
        </div>
      ) : null}

      <Kpis label="Today" items={[
        { Icon: Inbox, tone: 'blue', label: 'Received today', note: `${t.inRange ?? 0} in ${days} days`, value: data?.today?.received ?? '—', onClick: () => list() },
        { Icon: CheckCircle, tone: 'green', label: 'Finished today', note: `${t.completedInRange ?? 0} in ${days} days`, value: data?.today?.completed ?? '—', onClick: () => list('COMPLETED') },
        { Icon: UploadCloud, tone: 'amber', label: 'Results to upload', note: 'finished, not sent', value: data ? upload.count : '—', onClick: () => navigate('/dashboard/results') },
        { Icon: Clock, tone: 'violet', label: 'Usual time', note: data?.tat?.avgHours ? `${data.tat.withinTargetPct ?? 0}% on time` : 'nothing finished yet', value: fmtHours(data?.tat?.medianHours) },
        { Icon: Wallet, tone: 'teal', label: 'Earned', note: `finished ${noun}s, ${days} days`, value: data ? money(data.revenue?.completedValue, currency).replace(/\.00$/, '') : '—', onClick: () => navigate('/dashboard/reports') },
      ]} />

      <div className="hk-cols">
        <div className="hk-col">
          <Card title="Where the work is" sub="Press a step to open the list">
            <Steps items={steps.map(([k, label, note, tone]) => ({ label, note, tone, value: stage(k), onClick: () => list(k) }))} />
          </Card>

          <Card title="Do these next" sub="Urgent first, then the closest to running late" action={{ onClick: () => list() }}>
            {!data ? blank : nextUp.length === 0 ? <Blank icon={lab ? HI.BloodDrop : HI.Radiology} tone="blue" text={`No open ${noun}s. You are up to date.`} /> : (
              <div className="hk-rows">{nextUp.slice(0, 6).map((r) => {
                const late = r.ageHours > r.targetHours;
                return (
                  <button type="button" key={r.orderId} className="hk-row ct-job" onClick={() => openOrder(r)}>
                    <Avatar name={r.patientName || 'Patient'} />
                    <span className="hk-row-text"><span className="hk-row-title">{r.patientName || 'Patient'}, {r.testType || noun}</span>
                      <span className="hk-row-sub">{[STAGES[r.status]?.label, r.checkedIn && 'patient is here', r.scheduledAt && `booked ${fmtDateTime(r.scheduledAt)}`, isParent && r.branchName].filter(Boolean).join(', ')}</span></span>
                    <PriorityPill priority={r.priority} />
                    <span className={`hk-pill is-${late ? 'rose' : r.ageHours > r.targetHours * 0.75 ? 'amber' : 'green'}`}>{late ? `${fmtHours(r.ageHours - r.targetHours)} late` : `${fmtHours(r.targetHours - r.ageHours)} left`}</span>
                  </button>
                );
              })}</div>
            )}
          </Card>

          <Card title={`Orders, last ${days} days`} sub={compared}>
            {series.some((d) => d.received || d.completed)
              ? <TwoLines data={series} x="day" a={{ key: 'received', name: 'Received' }} b={{ key: 'completed', name: 'Finished' }} colour={lab ? '#0e7490' : '#6d3fd0'} />
              : <Blank icon={HI.Calendar} tone="blue" text="Your daily numbers appear here after the first order." />}
          </Card>

          <div className="hk-pair">
            <Card title={`Most asked-for ${noun}s`} sub={`Last ${days} days`}>
              {data?.testMix?.length ? <Bars rows={data.testMix.slice(0, 6)} /> : <Blank icon={HI.MicroscopeWithSpecimen} tone="violet" text="What doctors ask for most appears here." />}
            </Card>
            <Card title="Doctors sending patients" sub={`Last ${days} days`}>
              {data?.topDoctors?.length ? <Bars rows={data.topDoctors.map((d) => ({ ...d, name: `Dr. ${d.name.replace(/^dr\.?\s+/i, '')}` }))} /> : <Blank icon={HI.Stethoscope} tone="blue" text="The doctors who send you the most patients appear here." />}
            </Card>
          </div>

          {isParent ? (
            <Card title="Branches" sub="Press a branch to manage it" action={{ label: 'Manage', onClick: () => navigate('/dashboard/branches') }}>
              <BranchTable branches={data?.branches} currency={currency} onOpen={(b) => navigate(`/dashboard/branches/${b.branchId}`)} />
            </Card>
          ) : null}
        </div>

        <div className="hk-col">
          <Card title="Quick actions"><Launcher items={actions} /></Card>

          <Card title={lab ? 'Results to upload' : 'Reports to upload'} sub="Finished, but the doctor cannot see them yet">
            {!data ? blank : upload.rows.length === 0 ? <Blank icon={HI.ClinicalF} tone="emerald" text="Every finished result has been sent." /> : (
              <div className="hk-rows">{upload.rows.slice(0, 4).map((r) => (
                <button type="button" key={r.orderId} className="hk-row" onClick={() => openOrder(r)}>
                  <span className="hk-ico hk-amber"><UploadCloud size={17} /></span>
                  <span className="hk-row-text"><span className="hk-row-title">{r.patientName || 'Patient'}</span><span className="hk-row-sub">{r.testType}, done {fmtDateTime(r.completedAt)}</span></span>
                </button>
              ))}</div>
            )}
          </Card>

          {lab ? null : (
            <Card title="Coming up" sub="Booked scans">
              {!data ? blank : data.upcoming?.length ? (
                <div className="hk-rows">{data.upcoming.slice(0, 4).map((r) => (
                  <button type="button" key={r.orderId} className="hk-row" onClick={() => openOrder(r)}>
                    <DateTile date={ymd(new Date(r.scheduledAt))} />
                    <span className="hk-row-text"><span className="hk-row-title">{r.patientName || 'Patient'}</span><span className="hk-row-sub">{r.testType}, {new Date(r.scheduledAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></span>
                  </button>
                ))}</div>
              ) : <Blank icon={HI.Calendar} tone="violet" text="No scans booked. Give patients a time from the worklist." />}
            </Card>
          )}

          <Card title="Latest results">
            {!data ? blank : results.length === 0 ? <Blank icon={HI.MicroscopeWithSpecimen} tone="blue" text="Results you upload are listed here." /> : (
              <div className="hk-rows">{results.slice(0, 5).map((r) => (
                <button type="button" key={r.resultId} className="hk-row" onClick={() => openOrder(r)}>
                  <span className="hk-row-text"><span className="hk-row-title">{r.patientName || 'Patient'}</span><span className="hk-row-sub">{r.testType}, {r.seenByDoctor ? 'seen by the doctor' : 'with the doctor'}</span></span>
                  <span className={`hk-pill is-${r.critical ? 'rose' : r.abnormal ? 'amber' : 'green'}`}>{r.critical ? 'Critical' : r.abnormal ? 'Abnormal' : 'Sent'}</span>
                </button>
              ))}</div>
            )}
          </Card>

          <Card title={isParent ? 'How the centre is doing' : 'How the branch is doing'}>
            <Facts rows={[
              ['Patients here now', data?.arrived ?? '—'],
              ['On time', data?.tat?.avgHours ? `${data.tat.withinTargetPct ?? 0}%` : '—', data?.tat?.avgHours ? (data.tat.withinTargetPct >= 80 ? 'good' : 'bad') : ''],
              ['Turned away', `${data?.rejectionRatePct ?? 0}%`, data?.rejectionRatePct > 10 ? 'bad' : ''],
              ['Abnormal results', data?.results?.abnormalInRange ?? 0],
              ['Busiest hour', peak == null ? '—' : `${String(peak).padStart(2, '0')}:00`],
              ['Open today', hours || 'Not set'],
              ...(catalogue == null ? [] : [[`${lab ? 'Tests' : 'Scans'} you offer`, catalogue]]),
            ]} />
          </Card>

          <PlaceAndWeather profile={profile} onEdit={() => navigate('/dashboard/settings')} />
        </div>
      </div>
    </div>
  );
}

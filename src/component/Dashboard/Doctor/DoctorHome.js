import { coordinate } from '../../../utils/coordinate';
import * as HI from '@healthicons/react';
import React, { useState, useEffect, useMemo } from 'react';
import { EmptyLine } from '../../Common/EmptyState';
import { DashboardGrid, HeroBanner, TopBar, Spark } from '../../Common/dashboard/DashboardKit';
import { Card, Kpis, Launcher, Pill as StatusPill, Avatar, Blank, Tabs, MonthCalendar, eventsByDay } from '../../Common/dashboard/HomeKit';
import WeatherCard from '../../Common/WeatherCard';
import DailyBrief from '../../Common/DailyBrief';
import SessionsToReview from '../../Common/SessionsToReview';
import InboxTriagePanel from '../../Common/InboxTriagePanel';
import clinicianHero from '../../../assets/clinician-hero.jpg';
import { useNavigate } from 'react-router-dom';
import {
  Users, Calendar, Clock, CheckCircle, AlertCircle, FileText, Video, Activity, Pill, ChevronRight, Star, MessageSquare, ShoppingBag, BarChart2, Search, X, FlaskConical, ClipboardList,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { db } from '../../../services/firestoreShim';
import { collection, query, where, getDocs, doc, getDoc, setDoc } from '../../../services/firestoreShim';
import { dedupePatientPharmacies, hasPatientPharmacy } from '../../../utils/patientPharmacyDedupe';

import FaqSection from '../../Common/FaqSection';
import Paged from '../../Common/Paged';
const TODAY = new Date().toISOString().split('T')[0];
// The local date, for "is this day in the past": TODAY above is UTC.
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const TIP = { borderRadius: 12, border: '1px solid #e6ebf2', fontSize: '0.84rem', boxShadow: '0 8px 24px rgba(15,31,51,0.12)' };
/** Appointments carry the patient's name under either of two fields. */
const nameOf = (a) => a?.clientName || a?.patientName || 'Patient';
const statusOf = (a) => String(a?.status || 'pending').toLowerCase();
const capital = (t, no) => { const x = String(t).toLowerCase(); return no ? x : x[0].toUpperCase() + x.slice(1); };
/** The parts every consultations chart shares. */
const axes = (key) => [
  <CartesianGrid key="g" stroke="#edf1f6" vertical={false} />,
  <XAxis key="x" dataKey={key} tick={{ fontSize: 12, fill: '#5a677a' }} axisLine={false} tickLine={false} />,
  <YAxis key="y" tick={{ fontSize: 12, fill: '#5a677a' }} axisLine={false} tickLine={false} allowDecimals={false} />,
  <Tooltip key="t" contentStyle={TIP} />,
  <Legend key="l" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '0.84rem', paddingTop: 8 }} />,
];

/* ── Render helpers ───────────────────────────────────────────────────────
   All reading REAL appointment records. Defensive about shape because
   appointments arrive with three different date field names. */

function dApptDate(a) {
  const raw = a?.scheduledAt || a?.scheduledTime || a?.appointmentDate || a?.date;
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function apptWhen(a) {
  const d = dApptDate(a);
  if (!d) return 'Time not set';
  const today = new Date();
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `Today · ${time}`;
  const tomorrow = new Date(today.getTime() + 86400000);
  if (d.toDateString() === tomorrow.toDateString()) return `Tomorrow · ${time}`;
  return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · ${time}`;
}

export default function DoctorHome({ profile }) {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ patients: 0, todayAppts: 0, pending: 0, completed: 0, totalRevenue: 0, weekAppts: 0 });

  // Ticking clock for the hero. Declared with the other hooks so it can never
  // sit below an early return.
  const [clockNow, setClockNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setClockNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const [todayAppointments, setTodayAppointments] = useState([]);
  const [recentPatients, setRecentPatients] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [allAppts, setAllAppts] = useState([]);

  // E-Pharmacy modal
  const [showEPharmacy, setShowEPharmacy] = useState(false);
  const [ephForm, setEphForm] = useState({ name: '', address: '', phone: '' });
  const [selectedPatientIds, setSelectedPatientIds] = useState(new Set());
  const [ephSearch, setEphSearch] = useState('');
  const [savingEph, setSavingEph] = useState(false);
  const [ephSource, setEphSource] = useState('platform');
  const [ephPharmacies, setEphPharmacies] = useState([]);
  const [ephBranches, setEphBranches] = useState([]);
  const [ephPharmacyId, setEphPharmacyId] = useState('');
  const [ephPharmacyName, setEphPharmacyName] = useState('');
  const [ephBranchId, setEphBranchId] = useState('');
  const [ephBranchName, setEphBranchName] = useState('');
  const [ephLoadingPh, setEphLoadingPh] = useState(false);
  const [ephLoadingBranches, setEphLoadingBranches] = useState(false);

  // Calendar state
  const [calMonth, setCalMonth] = useState(new Date());
  const [chart, setChart] = useState('trend');

  const greetingWord = (() => {
    const h = clockNow.getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  })();


  /** Soonest future consultation across everything loaded. */
  const nextAppt = useMemo(() => {
    const all = [...(todayAppointments || []), ...(allAppts || [])];
    const seen = new Set();
    return all
      .filter((a) => {
        if (!a?.id || seen.has(a.id)) return false;
        seen.add(a.id);
        const d = dApptDate(a);
        return d && d.getTime() > Date.now() - 3600000
          && String(a.status || '').toLowerCase() !== 'completed';
      })
      .sort((x, y) => dApptDate(x) - dApptDate(y))[0] || null;
  }, [todayAppointments, allAppts]);

  // Completed as a share of everything that is not still pending — the same
  // definition the analytics screen uses, so the two cannot disagree.
  const completionRate = (() => {
    const done = Number(stats.completed) || 0;
    const total = done + (Number(stats.pending) || 0) + (Number(stats.todayAppts) || 0);
    return total > 0 ? Math.round((done / total) * 100) : 0;
  })();

  // Declared AFTER the state it reads. These sat above the useState calls,
  // so `allAppts` was in its temporal dead zone and the page threw
  // "Cannot access 'allAppts' before initialization" on first render.
  const doctorName = profile?.name || profile?.fullName || 'Doctor';

  /** Consultations grouped by month, newest twelve. Built from the real
      appointment records already loaded, not a second fetch. */
  const monthlyAppts = useMemo(() => {
    const buckets = new Map();
    (allAppts || []).forEach((a) => {
      const d = dApptDate(a);
      if (!d) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(undefined, { month: 'short' });
      const cur = buckets.get(key) || { label, count: 0 };
      cur.count += 1;
      buckets.set(key, cur);
    });
    return [...buckets.entries()].sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12).map(([, v]) => v);
  }, [allAppts]);

  useEffect(() => { if (profile?.id) loadDashboardData(); }, [profile]);

  useEffect(() => {
    if (!showEPharmacy) return;
    let cancelled = false;
    (async () => {
      setEphLoadingPh(true);
      try {
        const snap = await getDocs(query(collection(db, 'pharmacies'), where('status', '==', 'active')));
        if (!cancelled) setEphPharmacies(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch {
        if (!cancelled) setEphPharmacies([]);
      } finally {
        if (!cancelled) setEphLoadingPh(false);
      }
    })();
    return () => { cancelled = true; };
  }, [showEPharmacy]);

  const loadEphBranches = async (pharmacyId) => {
    if (!pharmacyId) {
      setEphBranches([]);
      return;
    }
    setEphLoadingBranches(true);
    setEphBranches([]);
    try {
      const snap = await getDocs(query(
        collection(db, 'pharmacyBranches'),
        where('pharmacyId', '==', pharmacyId),
        where('status', '==', 'active'),
      ));
      setEphBranches(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch {
      setEphBranches([]);
    } finally {
      setEphLoadingBranches(false);
    }
  };

  const loadDashboardData = async () => {
    try {
      const apptsQ = query(collection(db, 'doctorAppointments'), where('doctorId', '==', profile.id));
      const apptsSnap = await getDocs(apptsQ);
      const appts = apptsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      const todayAppts = appts.filter(a => a.date === TODAY).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      const pendingAppts = appts.filter(a => a.status === 'pending');
      const completedAppts = appts.filter(a => a.status === 'completed');

      const weekEnd = new Date(); weekEnd.setDate(weekEnd.getDate() + 7);
      const weekEndStr = weekEnd.toISOString().split('T')[0];
      const weekAppts = appts.filter(a => a.date >= TODAY && a.date <= weekEndStr && a.status !== 'cancelled');

      const totalRevenue = completedAppts.reduce((sum, a) => sum + (Number(a.consultationFee) || 0), 0);

      const patientMap = new Map();
      for (const a of appts) {
        if (a.clientId && !patientMap.has(a.clientId)) {
          patientMap.set(a.clientId, { id: a.clientId, name: a.clientName || 'Patient', lastDate: a.date || '' });
        }
        if (a.clientId && a.date > (patientMap.get(a.clientId)?.lastDate || '')) {
          patientMap.get(a.clientId).lastDate = a.date;
        }
      }
      const allPatients = Array.from(patientMap.values()).sort((a, b) => b.lastDate.localeCompare(a.lastDate));

      const activity = [...appts]
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        .slice(0, 6);

      setStats({
        patients: patientMap.size,
        todayAppts: todayAppts.length,
        pending: pendingAppts.length,
        completed: completedAppts.length,
        totalRevenue,
        weekAppts: weekAppts.length,
      });
      setTodayAppointments(todayAppts);
      setRecentPatients(allPatients.slice(0, 5));
      setRecentActivity(activity);
      setAllAppts(appts);
    } catch (err) {
      console.error('Error loading dashboard:', err);
    }
  };

  // ── E-Pharmacy helpers ─────────────────────────────────────────
  const allPatientsList = useMemo(() => {
    const patMap = new Map();
    allAppts.forEach(a => {
      if (!a.clientId) return;
      if (!patMap.has(a.clientId)) patMap.set(a.clientId, { id: a.clientId, name: a.clientName || 'Patient' });
    });
    return Array.from(patMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [allAppts]);

  const ephPatients = useMemo(() => {
    if (!ephSearch.trim()) return allPatientsList;
    const q = ephSearch.toLowerCase();
    return allPatientsList.filter(p => p.name.toLowerCase().includes(q));
  }, [allPatientsList, ephSearch]);

  const toggleEphPatient = (id) => setSelectedPatientIds(prev => {
    const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next;
  });

  const openEPharmacy = () => {
    setEphForm({ name: '', address: '', phone: '' });
    setSelectedPatientIds(new Set());
    setEphSearch('');
    setEphSource('platform');
    setEphPharmacyId('');
    setEphPharmacyName('');
    setEphBranchId('');
    setEphBranchName('');
    setEphBranches([]);
    setShowEPharmacy(true);
  };

  const saveEPharmacy = async () => {
    if (selectedPatientIds.size === 0) { alert('Select at least one patient.'); return; }

    let pharmacy;
    if (ephSource === 'platform') {
      if (!ephPharmacyId || !ephBranchId) {
        alert('Select a pharmacy and branch from the platform directory.');
        return;
      }
      const ph = ephPharmacies.find(p => p.id === ephPharmacyId);
      const br = ephBranches.find(b => b.id === ephBranchId);
      const lineName = [ephBranchName, ephPharmacyName].filter(Boolean).join(' · ');
      pharmacy = {
        name: lineName,
        address: (br?.address || ph?.address || '').trim(),
        country: (br?.country || ph?.country || br?.location?.country || ph?.location?.country || '').trim(),
        city: (br?.city || ph?.city || br?.location?.city || ph?.location?.city || '').trim(),
        area: (br?.area || ph?.area || br?.location?.area || ph?.location?.area || '').trim(),
        region: (br?.region || ph?.region || br?.location?.region || ph?.location?.region || '').trim(),
        street: (br?.street || ph?.street || br?.location?.street || ph?.location?.street || '').trim(),
        ghanaDigitalAddress: (br?.ghanaDigitalAddress || ph?.ghanaDigitalAddress || '').trim(),
        latitude: coordinate(br?.latitude ?? ph?.latitude ?? br?.location?.latitude ?? ph?.location?.latitude),
        longitude: coordinate(br?.longitude ?? ph?.longitude ?? br?.location?.longitude ?? ph?.location?.longitude),
        phone: (br?.phone || ph?.phone || '').trim(),
        pharmacyId: ephPharmacyId,
        branchId: ephBranchId,
        pharmacyName: ephPharmacyName,
        branchName: ephBranchName,
        source: 'platform',
        addedByDoctor: true,
        addedAt: new Date().toISOString(),
      };
    } else {
      if (!ephForm.name.trim()) { alert('Pharmacy name is required.'); return; }
      pharmacy = {
        name: ephForm.name.trim(),
        address: ephForm.address.trim(),
        country: '',
        city: '',
        area: '',
        region: '',
        street: '',
        ghanaDigitalAddress: '',
        latitude: null,
        longitude: null,
        phone: ephForm.phone.trim(),
        source: 'manual',
        addedByDoctor: true,
        addedAt: new Date().toISOString(),
      };
    }

    setSavingEph(true);
    try {
      let added = 0;
      let skippedDup = 0;
      for (const patientId of selectedPatientIds) {
        const patRef = doc(db, 'patientProfiles', patientId);
        const snap = await getDoc(patRef);
        const cleaned = dedupePatientPharmacies(snap.exists() ? (snap.data().pharmacies || []) : []);
        if (hasPatientPharmacy(cleaned, pharmacy)) {
          skippedDup += 1;
          continue;
        }
        await setDoc(patRef, { pharmacies: [...cleaned, pharmacy] }, { merge: true });
        added += 1;
      }
      setShowEPharmacy(false);
      const parts = [];
      if (added) parts.push(`Added to ${added} patient${added > 1 ? 's' : ''}.`);
      if (skippedDup) parts.push(`${skippedDup} skipped (branch already on file).`);
      alert(parts.join(' ') || 'No changes.');
    } catch (err) {
      console.error('E-Pharmacy save error:', err);
      alert('Failed to save. Please try again.');
    }
    setSavingEph(false);
  };

  // ── Calendar helpers ─────────────────────────────────────────
  /**
   * A day on the home calendar. One with appointments opens them; an empty day from today on
   * opens the schedule form on the Appointments page with that date filled in — the same as
   * the therapist home. A past empty day cannot be booked.
   */
  const openDay = (ds, hasAppts) => {
    if (hasAppts) { navigate('/dashboard/appointments'); return; }
    if (ds < localToday()) { window.alert('You cannot schedule appointments in the past.'); return; }
    navigate('/dashboard/appointments', { state: { scheduleDate: ds } });
  };

  // ── Charts data ──────────────────────────────────────────────
  const buildMonthlyTrend = () => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const y = d.getFullYear();
      const m = d.getMonth();
      const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
      const monthAppts = allAppts.filter(a => a.date?.startsWith(prefix));
      months.push({
        month: d.toLocaleDateString('en-US', { month: 'short' }),
        appointments: monthAppts.length,
        completed: monthAppts.filter(a => a.status === 'completed').length,
        patients: new Set(monthAppts.map(a => a.clientId)).size,
      });
    }
    return months;
  };

  const buildStatusPie = () => {
    const groups = { pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
    allAppts.forEach(a => { if (groups[a.status] !== undefined) groups[a.status]++; });
    return [
      { name: 'Completed', value: groups.completed, color: '#2563eb' },
      { name: 'Confirmed', value: groups.confirmed, color: '#16a34a' },
      { name: 'Pending',   value: groups.pending,   color: '#f59e0b' },
      { name: 'Cancelled', value: groups.cancelled,  color: '#ef4444' },
    ].filter(s => s.value > 0);
  };

  const monthlyData = buildMonthlyTrend();
  const pieData = buildStatusPie();

  return (
    <div className="dashboard-home nd-home dr-home hk-home">
      <TopBar
        placeholder="Search patients, prescriptions or appointments…"
        onSearch={(q) => navigate(`/dashboard/patients${q ? `?q=${encodeURIComponent(q)}` : ''}`)}
        pill={{ Icon: Activity, title: 'Your clinic', subtitle: 'at a glance' }}
        avatar={profile?.photoURL}
        name={doctorName}
        onAvatar={() => navigate('/dashboard/settings')}
      />

      <DashboardGrid>
        <HeroBanner
          greeting={greetingWord}
          name={doctorName}
          headline="Your clinic"
          accent="at a glance"
          body={
            nextAppt
              ? `Your next consultation is with ${nameOf(nextAppt)}, ${apptWhen(nextAppt).replace(' · ', ' at ').replace(/^T/, 't')}.`
              : 'No consultations booked yet. Patients who book will appear here.'
          }
          actions={[
            { label: 'Start a consultation', Icon: Video, onClick: () => navigate('/dashboard/video') },
            { label: 'Appointments', Icon: Calendar, onClick: () => navigate('/dashboard/appointments') },
          ]}
          wide
          art={clinicianHero}
          aside={
            <div className="nd-hero-meta">
              <div className="nd-hero-clock">
                <span className="nd-hero-time">
                  {clockNow.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="nd-hero-date">
                  {clockNow.toLocaleDateString(undefined,
                    { weekday: 'long', day: 'numeric', month: 'long' })}
                </span>
              </div>
              <div className="nd-hero-weather">
                <WeatherCard profile={profile} compact />
              </div>
            </div>
          }
        />
      </DashboardGrid>

      <Kpis label="Clinic overview" items={[
        { Icon: Users, tone: 'green', label: 'Patients', note: 'under your care', value: stats.patients, onClick: () => navigate('/dashboard/patients'),
          extra: <Spark points={monthlyAppts.map((m) => m.count)} tone="#15803d" width={58} height={24} /> },
        { Icon: Calendar, tone: 'blue', label: 'Today', note: 'consultations', value: stats.todayAppts, onClick: () => navigate('/dashboard/appointments') },
        { Icon: Activity, tone: 'violet', label: 'This week', note: 'next 7 days', value: stats.weekAppts, onClick: () => navigate('/dashboard/appointments') },
        { Icon: Clock, tone: 'amber', label: 'To confirm', note: stats.pending > 0 ? 'waiting on you' : 'nothing waiting', value: stats.pending, onClick: () => navigate('/dashboard/appointments') },
        { Icon: CheckCircle, tone: 'blue', label: 'Completed', note: 'consultations', value: stats.completed, onClick: () => navigate('/dashboard/analytics') },
        { Icon: BarChart2, tone: 'violet', label: 'Completion rate', note: 'see analytics', value: allAppts.length ? `${completionRate}%` : '–', onClick: () => navigate('/dashboard/analytics') },
      ]} />

      <div className="hk-cols">
        <div className="hk-col">
          {/* Counted server-side; the model only writes the sentence over those
              figures, so the card is right even when the model is not there. */}
          <DailyBrief role="DOCTOR" />

          <Card title="Today's schedule" sub={todayAppointments.length ? `${todayAppointments.length} consultation${todayAppointments.length > 1 ? 's' : ''}` : undefined}
            action={{ onClick: () => navigate('/dashboard/appointments') }}>
            {todayAppointments.length === 0 ? (
              <Blank icon={HI.Calendar} tone="sky" text="Nothing booked for today. Check pending bookings or update your availability."
                action={{ label: 'Open appointments', onClick: () => navigate('/dashboard/appointments') }} />
            ) : (
              <div className="hk-rows">
                <Paged items={todayAppointments}>{(rows) => rows.map((a) => (
                  <div key={a.id} className={`hk-row hk-visit ${a.id === nextAppt?.id ? 'is-now' : ''}`}>
                    <span className="hk-time">{a.time || '--:--'}</span>
                    <Avatar name={nameOf(a)} />
                    <span className="hk-row-text">
                      <span className="hk-row-title">{nameOf(a)}</span>
                      <span className="hk-row-sub">{a.id === nextAppt?.id ? 'Next: ' : ''}{capital(a.consultationType || 'video', a.id === nextAppt?.id)} consultation{a.reason ? `, ${a.reason}` : ''}</span>
                    </span>
                    <StatusPill status={a.status} label={statusOf(a) === 'pending' ? 'Needs confirming' : undefined} />
                    {statusOf(a) === 'confirmed' ? (
                      <button type="button" className="hk-btn is-small" onClick={() => navigate('/dashboard/video')}><Video size={15} /> Open</button>
                    ) : statusOf(a) === 'pending' ? (
                      <button type="button" className="hk-btn is-quiet is-small" onClick={() => navigate('/dashboard/appointments')}>Review</button>
                    ) : null}
                  </div>
                ))}</Paged>
              </div>
            )}
          </Card>

          {/* Quick actions and the tools used between consultations, in one place. */}
          <Card className="hk-glass hk-tiles" title="Quick actions">
            <Launcher items={[
              { Icon: AlertCircle, label: 'Pending', badge: stats.pending, tone: 'amber', onClick: () => navigate('/dashboard/appointments') },
              { Icon: Users, label: 'Patients', tone: 'blue', onClick: () => navigate('/dashboard/patients') },
              { Icon: FileText, label: 'Write note', tone: 'violet', onClick: () => navigate('/dashboard/notes') },
              { Icon: Pill, label: 'Prescriptions', tone: 'green', onClick: () => navigate('/dashboard/prescriptions') },
              { Icon: FlaskConical, label: 'Order lab or scan', tone: 'teal', onClick: () => navigate('/dashboard/diagnostic-order') },
              { Icon: Video, label: 'Video calls', tone: 'blue', onClick: () => navigate('/dashboard/video') },
              { Icon: ClipboardList, label: 'Check-ins', tone: 'amber', onClick: () => navigate('/dashboard/check-ins') },
              { Icon: ShoppingBag, label: 'E-Pharmacy', tone: 'teal', onClick: openEPharmacy },
              { Icon: Star, label: 'Reviews', tone: 'rose', onClick: () => navigate('/dashboard/reviews') },
              { Icon: MessageSquare, label: 'Messages', tone: 'green', onClick: () => navigate('/dashboard/messages') },
            ]} />
          </Card>

          <Card title="Appointment calendar" sub="Pick a free day to schedule someone" action={{ label: 'Appointments', onClick: () => navigate('/dashboard/appointments') }}>
            <MonthCalendar roomy month={calMonth} onMonth={setCalMonth} events={eventsByDay(allAppts, nameOf)} onDay={openDay} />
          </Card>

          <Card className="hk-grow" title="Consultations" sub={chart === 'all' ? 'Per month, up to the last 12' : 'Last 6 months'}
            tools={<Tabs value={chart} onChange={setChart} tabs={[['trend', 'Trend'], ['done', 'Completed'], ['all', 'By month']]} />}>
            {allAppts.length === 0 ? <Blank icon={HI.Stethoscope} tone="blue" text="No data yet. Trends appear as appointments are booked." /> : (
              <div className="hk-fill"><div><ResponsiveContainer width="100%" height="100%">
                {chart === 'trend' ? (
                  <AreaChart data={monthlyData} margin={{ top: 6, right: 12, left: -22, bottom: 0 }}>
                    <defs>
                      <linearGradient id="apptGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity={0.16} /><stop offset="100%" stopColor="#2563eb" stopOpacity={0} /></linearGradient>
                      <linearGradient id="patGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7c3aed" stopOpacity={0.12} /><stop offset="100%" stopColor="#7c3aed" stopOpacity={0} /></linearGradient>
                    </defs>
                    {axes('month')}
                    <Area type="monotone" dataKey="appointments" name="Appointments" stroke="#2563eb" strokeWidth={2.5} fill="url(#apptGrad)" dot={{ r: 3, fill: '#2563eb' }} />
                    <Area type="monotone" dataKey="patients" name="Different patients" stroke="#7c3aed" strokeWidth={2} fill="url(#patGrad)" dot={{ r: 3, fill: '#7c3aed' }} />
                  </AreaChart>
                ) : chart === 'done' ? (
                  <BarChart data={monthlyData} margin={{ top: 6, right: 12, left: -22, bottom: 0 }} barGap={4}>
                    {axes('month')}
                    <Bar dataKey="appointments" name="Booked" fill="#bfdbfe" radius={[6, 6, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="completed" name="Completed" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  </BarChart>
                ) : (
                  <BarChart data={monthlyAppts} margin={{ top: 6, right: 12, left: -22, bottom: 0 }}>
                    {axes('label')}
                    <Bar dataKey="count" name="Consultations" fill="#5b5bd6" radius={[6, 6, 0, 0]} maxBarSize={34} />
                  </BarChart>
                )}
              </ResponsiveContainer></div></div>
            )}
          </Card>
        </div>

        <div className="hk-col">
          <section className="hk-card hk-cta-card" aria-label="Start a consultation">
            <span className="hk-ico hk-violet"><Video size={19} /></span>
            <h2>Start a consultation</h2>
            <p>Open a secure video room with a patient without scheduling ahead.</p>
            <button type="button" className="hk-btn" onClick={() => navigate('/dashboard/video')}>Open video</button>
          </section>

          {/* Transcribed consultations whose notes are not saved yet. */}
          <SessionsToReview />
          {/* Which unread messages need the doctor first. Sorted on request,
              because it costs a model call per message. */}
          <InboxTriagePanel />

          <Card title="Recent patients" action={{ onClick: () => navigate('/dashboard/patients') }}>
            {recentPatients.length === 0 ? <Blank icon={HI.People} tone="teal" text="Patients who book with you appear here." /> : (
              <div className="hk-rows">{recentPatients.slice(0, 5).map((p, i) => (
                <button type="button" key={p.id || i} className="hk-row" onClick={() => navigate('/dashboard/patients')}>
                  <Avatar name={p.name || 'Patient'} />
                  <span className="hk-row-text"><span className="hk-row-title">{p.name || 'Patient'}</span>
                    <span className="hk-row-sub">{p.lastDate ? `${p.lastDate >= localToday() ? 'Booked for' : 'Last visit'} ${new Date(`${p.lastDate}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Your patient'}</span></span>
                  <ChevronRight size={17} color="#8b97a7" />
                </button>
              ))}</div>
            )}
          </Card>

          <Card title="All appointments" sub="By status">
            {pieData.length === 0 ? <Blank icon={HI.Calendar} tone="blue" text="No appointments yet." /> : <>
              <div className="hk-donut">
                <ResponsiveContainer width="100%" height={170}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={3} cornerRadius={5} dataKey="value" strokeWidth={0}>
                      {pieData.map((x) => <Cell key={x.name} fill={x.color} />)}
                    </Pie>
                    <Tooltip contentStyle={TIP} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="hk-donut-total"><strong>{pieData.reduce((n, x) => n + x.value, 0)}</strong><span>in total</span></div>
              </div>
              <div className="hk-legend">{pieData.map((x) => <div key={x.name}><i style={{ background: x.color }} />{x.name}<strong>{x.value}</strong></div>)}</div>
            </>}
          </Card>

          <Card className="hk-grow" title="Recent activity">
            {recentActivity.length === 0 ? <Blank icon={HI.Heartbeat} tone="rose" text="Activity appears here as you work." /> : (
              <div className="hk-rows">{recentActivity.slice(0, 6).map((act, i) => {
                const [Icon, tone, text] = { confirmed: [CheckCircle, 'green', 'Appointment confirmed'], completed: [CheckCircle, 'blue', 'Consultation completed'], cancelled: [X, 'rose', 'Appointment cancelled'] }[statusOf(act)] || [Clock, 'amber', 'Appointment requested'];
                return (
                  <div key={act.id || i} className="hk-row">
                    <span className={`hk-ico hk-${tone}`}><Icon size={17} /></span>
                    <span className="hk-row-text"><span className="hk-row-title">{text}</span><span className="hk-row-sub">{nameOf(act)}</span></span>
                    <span className="hk-row-end">{act.date ? new Date(`${act.date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}</span>
                  </div>
                );
              })}</div>
            )}
          </Card>
        </div>
      </div>

      {showEPharmacy && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.52)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowEPharmacy(false)}>
          <div onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 20, width: '100%', maxWidth: 520, maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.18)' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: '#ccfbf1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <ShoppingBag size={20} color="#0f766e" />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>Add E-Pharmacy</h3>
                <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>Assign a pharmacy to your patients</p>
              </div>
              <button onClick={() => setShowEPharmacy(false)} style={{ width: 34, height: 34, borderRadius: 17, background: '#f1f5f9', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={16} color="#64748b" />
              </button>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" onClick={() => setEphSource('platform')}
                  style={{ flex: 1, padding: '0.55rem', borderRadius: 10, border: ephSource === 'platform' ? '2px solid #0f766e' : '1.5px solid #e2e8f0', background: ephSource === 'platform' ? '#f0fdfa' : '#fff', fontWeight: 700, fontSize: '0.78rem', color: ephSource === 'platform' ? '#0f766e' : '#64748b', cursor: 'pointer' }}>
                  Platform directory
                </button>
                <button type="button" onClick={() => setEphSource('manual')}
                  style={{ flex: 1, padding: '0.55rem', borderRadius: 10, border: ephSource === 'manual' ? '2px solid #0f766e' : '1.5px solid #e2e8f0', background: ephSource === 'manual' ? '#f0fdfa' : '#fff', fontWeight: 700, fontSize: '0.78rem', color: ephSource === 'manual' ? '#0f766e' : '#64748b', cursor: 'pointer' }}>
                  Enter manually
                </button>
              </div>

              {/* Pharmacy details */}
              <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <p style={{ margin: 0, fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
                  {ephSource === 'platform' ? 'Choose e-pharmacy (onboarded)' : 'Pharmacy details'}
                </p>
                {ephSource === 'platform' ? (
                  <>
                    <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748b', lineHeight: 1.45 }}>Same directory as when routing prescriptions — only admin-approved (<code style={{ fontSize: '0.7rem' }}>active</code>) pharmacies and branches.</p>
                    {ephLoadingPh ? <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8' }}>Loading pharmacies…</p>
                      : ephPharmacies.length === 0 ? (
                        <p style={{ margin: 0, fontSize: '0.8rem', color: '#b45309' }}>No active pharmacies. Use &quot;Enter manually&quot; or ask admin to approve the pharmacy in Account Approvals.</p>
                      ) : (
                        <>
                          <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Pharmacy</label>
                          <select
                            value={ephPharmacyId}
                            onChange={e => {
                              const id = e.target.value;
                              const ph = ephPharmacies.find(p => p.id === id);
                              setEphPharmacyId(id);
                              setEphPharmacyName(ph ? (ph.pharmacyName || ph.name || '') : '');
                              setEphBranchId('');
                              setEphBranchName('');
                              loadEphBranches(id);
                            }}
                            style={{ border: '1.5px solid #bae6fd', borderRadius: 10, padding: '0.55rem 0.75rem', fontSize: '0.875rem', color: '#0f172a', background: '#fff' }}
                          >
                            <option value="">— Select pharmacy —</option>
                            {ephPharmacies.map(ph => (
                              <option key={ph.id} value={ph.id}>{ph.pharmacyName || ph.name || 'Pharmacy'}</option>
                            ))}
                          </select>
                          <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginTop: 4 }}>Branch</label>
                          <select
                            value={ephBranchId}
                            disabled={!ephPharmacyId || ephLoadingBranches}
                            onChange={e => {
                              const id = e.target.value;
                              const br = ephBranches.find(b => b.id === id);
                              setEphBranchId(id);
                              setEphBranchName(br ? (br.branchName || '') : '');
                            }}
                            style={{ border: '1.5px solid #bae6fd', borderRadius: 10, padding: '0.55rem 0.75rem', fontSize: '0.875rem', color: '#0f172a', background: '#fff', opacity: !ephPharmacyId ? 0.55 : 1 }}
                          >
                            <option value="">{ephLoadingBranches ? 'Loading…' : !ephPharmacyId ? 'Select pharmacy first' : ephBranches.length === 0 ? 'No active branches' : '— Select branch —'}</option>
                            {ephBranches.map(br => (
                              <option key={br.id} value={br.id}>{br.branchName || 'Branch'}</option>
                            ))}
                          </select>
                        </>
                      )}
                  </>
                ) : (
                  <>
                    <input style={{ border: '1.5px solid #e2e8f0', borderRadius: 10, padding: '0.65rem 0.875rem', fontSize: '0.875rem', color: '#0f172a', outline: 'none', background: '#fff' }}
                      placeholder="Pharmacy name *" value={ephForm.name} onChange={e => setEphForm(f => ({ ...f, name: e.target.value }))} />
                    <input style={{ border: '1.5px solid #e2e8f0', borderRadius: 10, padding: '0.65rem 0.875rem', fontSize: '0.875rem', color: '#0f172a', outline: 'none', background: '#fff' }}
                      placeholder="Address (optional)" value={ephForm.address} onChange={e => setEphForm(f => ({ ...f, address: e.target.value }))} />
                    <input style={{ border: '1.5px solid #e2e8f0', borderRadius: 10, padding: '0.65rem 0.875rem', fontSize: '0.875rem', color: '#0f172a', outline: 'none', background: '#fff' }}
                      placeholder="Phone number (optional)" value={ephForm.phone} onChange={e => setEphForm(f => ({ ...f, phone: e.target.value }))} />
                  </>
                )}
              </div>

              {/* Patient selection */}
              <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <p style={{ margin: 0, fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>Select Patients</p>
                  {selectedPatientIds.size > 0 && (
                    <span style={{ background: '#0f766e', color: '#fff', fontSize: '0.72rem', fontWeight: 700, padding: '2px 10px', borderRadius: 12 }}>{selectedPatientIds.size} selected</span>
                  )}
                </div>
                {/* Search */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#fff', border: '1.5px solid #e2e8f0', borderRadius: 10, padding: '0.5rem 0.75rem', marginBottom: '0.625rem' }}>
                  <Search size={14} color="#94a3b8" />
                  <input style={{ flex: 1, border: 'none', outline: 'none', fontSize: '0.875rem', color: '#0f172a', background: 'transparent' }}
                    placeholder="Search patients…" value={ephSearch} onChange={e => setEphSearch(e.target.value)} />
                </div>
                {/* Patient list */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem', maxHeight: 240, overflowY: 'auto' }}>
                  {allPatientsList.length === 0 ? (
                    <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem', padding: '1rem 0' }}><EmptyLine icon={HI.People} tone="teal">No patients found</EmptyLine></p>
                  ) : <Paged items={ephPatients}>{(ephPatients) => ephPatients.map(p => {
                    const isSel = selectedPatientIds.has(p.id);
                    return (
                      <button key={p.id} type="button" onClick={() => toggleEphPatient(p.id)}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.6rem 0.75rem', borderRadius: 10, border: `1.5px solid ${isSel ? '#5eead4' : '#e2e8f0'}`, background: isSel ? '#f0fdfa' : '#fff', cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s' }}
                      >
                        <div style={{ width: 34, height: 34, borderRadius: 17, background: isSel ? '#0f766e' : '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: isSel ? '#fff' : '#0284c7' }}>{(p.name || 'P')[0].toUpperCase()}</span>
                        </div>
                        <span style={{ flex: 1, fontSize: '0.875rem', fontWeight: 600, color: isSel ? '#0f766e' : '#334155' }}>{p.name}</span>
                        <div style={{ width: 20, height: 20, borderRadius: 5, border: `2px solid ${isSel ? '#0f766e' : '#cbd5e1'}`, background: isSel ? '#0f766e' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {isSel && <span style={{ color: '#fff', fontSize: 12, lineHeight: 1, fontWeight: 700 }}>✓</span>}
                        </div>
                      </button>
                    );
                  })}</Paged>}
                </div>
              </div>

              {/* Save button */}
              <button
                onClick={saveEPharmacy}
                disabled={
                  savingEph
                  || selectedPatientIds.size === 0
                  || (ephSource === 'platform' && (!ephPharmacyId || !ephBranchId))
                  || (ephSource === 'manual' && !ephForm.name.trim())
                }
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.875rem', borderRadius: 12, border: 'none',
                  background: (selectedPatientIds.size === 0 || (ephSource === 'platform' && (!ephPharmacyId || !ephBranchId)) || (ephSource === 'manual' && !ephForm.name.trim())) ? '#e2e8f0' : '#0f766e',
                  color: (selectedPatientIds.size === 0 || (ephSource === 'platform' && (!ephPharmacyId || !ephBranchId)) || (ephSource === 'manual' && !ephForm.name.trim())) ? '#94a3b8' : '#fff',
                  fontWeight: 700, fontSize: '0.9rem',
                  cursor: (selectedPatientIds.size === 0 || (ephSource === 'platform' && (!ephPharmacyId || !ephBranchId)) || (ephSource === 'manual' && !ephForm.name.trim())) ? 'not-allowed' : 'pointer',
                  opacity: savingEph ? 0.65 : 1,
                  transition: 'all 0.15s',
                }}
              >
                <ShoppingBag size={16} />
                {savingEph ? 'Saving…'
                  : selectedPatientIds.size === 0 ? 'Select patients first'
                    : ephSource === 'manual' && !ephForm.name.trim() ? 'Enter pharmacy name'
                      : ephSource === 'platform' && (!ephPharmacyId || !ephBranchId) ? 'Select pharmacy & branch'
                        : `Add to ${selectedPatientIds.size} Patient${selectedPatientIds.size > 1 ? 's' : ''}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared FAQ (backend /api/v1/faq) — same answers as the website and the app. */}
      <FaqSection compact audience="clinician" title="Questions & answers" />
    </div>
  );
}

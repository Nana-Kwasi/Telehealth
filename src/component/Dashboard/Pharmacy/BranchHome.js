import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as HI from '@healthicons/react';
import { AlertTriangle, ArrowLeftRight, BarChart3, CheckCircle, ClipboardCheck, Clock, FileText, Inbox, Package, Pill as PillIcon, Settings, Shield, ScanLine, Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { collection, db, getDocs, query, where } from '../../../services/firestoreShim';
import { api } from '../../../services/apiClient';
import { buildTransferRows } from '../../../utils/pharmacyTransfers';
import { againstLastWeek, branchFigures, formatWait, toMillis } from '../../../utils/branchFigures';
import { Avatar, Blank, Card, Kpis, Launcher } from '../../Common/dashboard/HomeKit';
import { Bars, CentreHead, Facts, PlaceAndWeather, Steps, TwoLines } from '../../Common/dashboard/CentreKit';

const STATUS = { sent: ['New', 'amber'], accepted: ['Accepted', 'blue'], partially_fulfilled: ['Preparing', 'violet'], ready: ['Ready', 'green'], delivered: ['Collected', 'slate'] };
const when = (ts) => { const ms = toMillis(ts); return ms ? new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; };
const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Pharmacy branch home: what is waiting, what is late, and how the week is going. */
export default function BranchHome({ profile, eventLabel }) {
  const navigate = useNavigate();
  const [rxs, setRxs] = useState(null);
  const [events, setEvents] = useState([]);
  const [offers, setOffers] = useState([]);
  const [failed, setFailed] = useState(false);
  const branchId = profile?.branchId || profile?.id;
  const parentOrgId = profile?.pharmacyId || profile?.organizationId || '';

  const load = useCallback(async () => {
    const [rx, ev, open] = await Promise.allSettled([
      getDocs(query(collection(db, 'doctorPrescriptions'), where('pharmacyId', '==', parentOrgId))),
      getDocs(query(collection(db, 'pharmacyRxEvents'), where('branchId', '==', branchId))),
      api('/api/v1/pharmacy/open-prescriptions'),
    ]);
    setFailed(rx.status === 'rejected');
    if (rx.status === 'fulfilled') setRxs(rx.value.docs.map((d) => ({ id: d.id, ...d.data() })));
    if (ev.status === 'fulfilled') setEvents(ev.value.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)).slice(0, 5));
    if (open.status === 'fulfilled' && Array.isArray(open.value)) setOffers(open.value);
  }, [parentOrgId, branchId]);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => clearInterval(t);
  }, [load]);

  const f = useMemo(() => branchFigures(rxs, branchId), [rxs, branchId]);
  const transfers = useMemo(() => buildTransferRows(rxs || [], branchId), [rxs, branchId]);
  const toConfirm = transfers.filter((t) => t.actionable);
  const loading = rxs === null && !failed;
  const late = f.attention.filter((a) => a.tone === 'rose').length;
  const skeleton = <div aria-label="Loading"><div className="hk-skel" /><div className="hk-skel" /><div className="hk-skel" /></div>;
  const queue = () => navigate('/dashboard/prescriptions');
  const openRx = (rx) => navigate(`/dashboard/prescriptions/${rx.id}`);

  const line = loading ? 'Getting today’s prescriptions…'
    : failed ? 'Your prescriptions could not be loaded. Trying again shortly.'
      : f.incoming + f.preparing + f.ready === 0 ? 'Nothing is waiting. New prescriptions appear here as doctors send them.'
        : [f.incoming ? `${s(f.incoming, 'new prescription')} to accept` : '', f.preparing ? `${f.preparing} being prepared` : '', f.ready ? `${f.ready} ready to collect` : ''].filter(Boolean).join(', ') + '.';

  return (
    <div className="pharmacy-page branch-home hk-home ct-home">
      <CentreHead name={profile?.branchName} line={line} actions={[
        { label: 'Check a patient’s code', Icon: ScanLine, onClick: () => navigate('/dashboard/prescriptions#branch-walkin-verify') },
        { label: 'Open prescriptions', Icon: Inbox, onClick: queue },
      ]} />

      {late > 0 ? (
        <div className="ct-alert" role="status"><AlertTriangle size={20} /><p><strong>{s(late, 'prescription has', 'prescriptions have')} waited too long.</strong> Patients may go elsewhere if these are not answered.</p><button type="button" className="hk-btn is-small" onClick={queue}>See them</button></div>
      ) : null}

      <Kpis label="Today at this branch" items={[
        { Icon: Inbox, tone: 'amber', label: 'Received today', note: `${f.week.received} this week`, value: f.receivedToday, onClick: queue },
        { Icon: CheckCircle, tone: 'green', label: 'Collected today', note: `${f.week.delivered} this week`, value: f.deliveredToday, onClick: queue },
        { Icon: Clock, tone: 'blue', label: 'Usual time to ready', note: 'from sent to ready', value: f.typicalHours == null ? '—' : formatWait(f.typicalHours * 3600000) },
        { Icon: ArrowLeftRight, tone: 'violet', label: 'Transfers to confirm', note: 'from other branches', value: toConfirm.length, onClick: () => navigate('/dashboard/transfers') },
      ]} />

      <div className="hk-cols">
        <div className="hk-col">
          <Card title="Where the work is" sub="Press a step to open the list">
            <Steps items={[
              { label: 'New', note: 'accept or decline', value: f.incoming, tone: 'amber', onClick: queue },
              { label: 'Preparing', note: 'check each medicine', value: f.preparing, tone: 'violet', onClick: queue },
              { label: 'Ready', note: 'waiting for the patient', value: f.ready, tone: 'green', onClick: queue },
              { label: 'Collected', note: 'finished', value: f.delivered, tone: 'slate', onClick: queue },
            ]} />
          </Card>

          <Card title="Do these first" sub="Longest waits at the top" action={{ onClick: queue }}>
            {loading ? skeleton : f.attention.length === 0 ? <Blank icon={HI.Medicines} tone="emerald" text="Nothing needs you right now." /> : (
              <div className="hk-rows">{f.attention.slice(0, 6).map(({ rx, label, tone, wait }) => (
                <button type="button" key={rx.id} className="hk-row" onClick={() => openRx(rx)}>
                  <Avatar name={rx.patientName || 'Patient'} />
                  <span className="hk-row-text"><span className="hk-row-title">{rx.patientName || 'Patient'}</span><span className="hk-row-sub">{[s((rx.medications || []).length, 'medicine'), rx.doctorName && `Dr. ${rx.doctorName}`, `waiting ${formatWait(wait)}`].filter(Boolean).join(', ')}</span></span>
                  <span className={`hk-pill is-${tone}`}>{label}</span>
                </button>
              ))}</div>
            )}
          </Card>

          <Card title="Last 14 days" sub={`Received this week: ${againstLastWeek(f.week.received, f.week.receivedBefore).toLowerCase()}`}>
            {f.days.some((d) => d.received || d.delivered)
              ? <TwoLines data={f.days} x="label" a={{ key: 'received', name: 'Received' }} b={{ key: 'delivered', name: 'Collected' }} colour="#1e6bb8" />
              : <Blank icon={HI.Medicines} tone="blue" text="Your daily numbers appear here after the first prescription." />}
          </Card>

          <div className="hk-pair">
            <Card title="Latest prescriptions" action={{ onClick: queue }}>
              {loading ? skeleton : f.recent.length === 0 ? <Blank icon={HI.Medicines} tone="emerald" text="None yet." /> : (
                <div className="hk-rows">{f.recent.slice(0, 5).map((rx) => {
                  const [label, tone] = STATUS[rx.pharmacyStatus || 'sent'] || ['New', 'amber'];
                  return (
                    <button type="button" key={rx.id} className="hk-row" onClick={() => openRx(rx)}>
                      <span className="hk-row-text"><span className="hk-row-title">{rx.patientName || 'Patient'}</span><span className="hk-row-sub">{when(rx.updatedAt || rx.createdAt)}</span></span>
                      <span className={`hk-pill is-${tone}`}>{label}</span>
                    </button>
                  );
                })}</div>
              )}
            </Card>
            <Card title="Most asked for" sub="Last 30 days">
              {f.medicines.length ? <Bars rows={f.medicines} /> : <Blank icon={HI.Medicines} tone="violet" text="The medicines doctors send most appear here, to help you stock up." />}
            </Card>
          </div>
        </div>

        <div className="hk-col">
          <Card title="Quick actions">
            <Launcher items={[
              { Icon: Inbox, label: 'Prescriptions', tone: 'blue', badge: f.incoming, onClick: queue },
              { Icon: ScanLine, label: 'Walk-in check', tone: 'green', onClick: () => navigate('/dashboard/prescriptions#branch-walkin-verify') },
              { Icon: Package, label: 'Open to all', tone: 'amber', badge: offers.length, onClick: () => navigate('/dashboard/open-prescriptions') },
              { Icon: Truck, label: 'Transfers', tone: 'violet', badge: toConfirm.length, onClick: () => navigate('/dashboard/transfers') },
              { Icon: Shield, label: 'Claims', tone: 'teal', onClick: () => navigate('/dashboard/insurance-claims') },
              { Icon: ClipboardCheck, label: 'Approvals', tone: 'green', onClick: () => navigate('/dashboard/preauth') },
              { Icon: BarChart3, label: 'Reports', tone: 'blue', onClick: () => navigate('/dashboard/reports') },
              { Icon: Settings, label: 'Settings', tone: 'slate', onClick: () => navigate('/dashboard/settings') },
            ]} />
          </Card>

          <Card title="Open to any pharmacy" sub="First to take one prepares it" action={{ onClick: () => navigate('/dashboard/open-prescriptions') }}>
            {offers.length === 0 ? <Blank icon={HI.Pharmacy} tone="emerald" text="None near you right now. They appear here when a patient lets any pharmacy answer." /> : (
              <div className="hk-rows">{offers.slice(0, 3).map((o) => (
                <button type="button" key={o.id} className="hk-row" onClick={() => navigate('/dashboard/open-prescriptions')}>
                  <span className="hk-ico hk-amber"><PillIcon size={17} /></span>
                  <span className="hk-row-text"><span className="hk-row-title">{(o.medications || []).map((m) => m.name).filter(Boolean).join(', ') || 'Medicine'}</span><span className="hk-row-sub">{[o.patientCity, when(o.createdAt)].filter(Boolean).join(', ')}</span></span>
                </button>
              ))}</div>
            )}
          </Card>

          <Card title="Medicines in open orders">
            <Facts rows={[
              ['In stock', f.lines.available, f.lines.available ? 'good' : ''],
              ['Missing or being replaced', f.lines.missing, f.lines.missing ? 'bad' : ''],
              ['Not checked yet', f.lines.waiting],
            ]} />
          </Card>

          <PlaceAndWeather profile={profile} onEdit={() => navigate('/dashboard/settings')} />

          <Card title="Branch activity" action={{ onClick: () => navigate('/dashboard/activity') }}>
            {events.length === 0 ? <Blank icon={HI.Heartbeat} tone="rose" text="Actions your team takes are listed here." /> : (
              <div className="hk-rows">{events.map((e) => (
                <div key={e.id} className="hk-row"><span className="hk-ico hk-slate"><FileText size={16} /></span><span className="hk-row-text"><span className="hk-row-title">{eventLabel(e.action || e.eventType)}</span><span className="hk-row-sub">{when(e.createdAt)}</span></span></div>
              ))}</div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

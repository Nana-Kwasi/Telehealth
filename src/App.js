import React, { Suspense, useEffect, useState, useRef, useCallback } from 'react';
import PageGuard from './component/Common/PageGuard';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Home from './component/Home/Home';
import Navbar from './component/Layout/Navbar';
import { resolveRole, onAuthStateChanged, performLogout, justSignedOut } from './component/Auth/authService';
import { hasActiveSession } from './services/apiClient';
import { isContinuingJourney } from './utils/careServices';
import IncomingCall from './component/Common/IncomingCall';
import { refreshCurrentLocation } from './services/liveLocation';
import useSystemConfig, { cfg, useFeatureFlagsConfig } from './hooks/useSystemConfig';
import { logAction, A } from './utils/auditLogger';
import Terms from './component/Home/Terms';
import Privacy from './component/Home/Privacy';
import AboutPage from './component/Home/AboutPage';
import TherapyPage from './component/Home/TherapyPage';
import PsychiatryPage from './component/Home/PsychiatryPage';
import { HealthArticle, HealthIndex } from './component/Home/HealthPages';
import CareGuide from './component/Home/CareGuide';
import ContactPage from './component/Home/ContactPage';
import FaqsPage from './component/Home/FaqsPage';
import ResourcesPage from './component/Home/ResourcesPage';
import HelpCenterPage from './component/Home/HelpCenterPage';
import CrisisSupportPage from './component/Home/CrisisSupportPage';
import DoctorSearch from './component/Doctors/DoctorSearch';
import MedicalIntake from './component/Doctors/MedicalIntake';
import DashboardLocationGate from './component/Common/DashboardLocationGate';
import AuthenticatedLandingRedirect from './component/Common/AuthenticatedLandingRedirect';
import MedPsychSignUp from './component/MedPsych/MedPsychSignUp';
import { NotificationMount } from './component/Common/NotificationCenter';

import PolicyConsentGate, { linkPolicyConsentToAccount } from './component/Common/PolicyConsentGate';
import Seo from './component/Common/Seo';
import PublicHelp from './component/Common/PublicHelp';
import ResponsiveNav from './component/Common/ResponsiveNav';
import VerifyEmail, { VerifyEmailGate } from './component/Auth/VerifyEmail';
import { recordPendingConsents } from './utils/pendingConsents';
import lazyPage from './utils/lazyPage';

// Downloaded when opened. Styles are the exception: see styles/inOrder.js.
const Questionnaire = lazyPage(() => import('./component/Questionnaire/Questionnaire'));
const Payment = lazyPage(() => import('./component/Payment/Payment'));
const Login = lazyPage(() => import('./component/Auth/Login'));
const SignUp = lazyPage(() => import('./component/Auth/SignUp'));
const ClientDashboard = lazyPage(() => import('./component/Dashboard/Client/ClientDashboard'));
const MedicalPatientDashboard = lazyPage(() => import('./component/Dashboard/MedicalPatient/MedicalPatientDashboard'));
const TherapistDashboard = lazyPage(() => import('./component/Dashboard/Therapist/TherapistDashboard'));
const DoctorDashboard = lazyPage(() => import('./component/Dashboard/Doctor/DoctorDashboard'));
const RxLinkPage = lazyPage(() => import('./component/Common/RxLinkPage'));
const DxLinkPage = lazyPage(() => import('./component/Common/DxLinkPage'));
const AdminDashboard = lazyPage(() => import('./component/Dashboard/Admin/AdminDashboard'));
const InsurerDashboard = lazyPage(() => import('./component/Dashboard/Insurer/InsurerDashboard'));
const FacilityDashboard = lazyPage(() => import('./component/Dashboard/Facility/FacilityDashboard'));
const PharmacyDashboard = lazyPage(() => import('./component/Dashboard/Pharmacy/PharmacyDashboard'));
const BranchDashboard = lazyPage(() => import('./component/Dashboard/Pharmacy/BranchDashboard'));
const LabDashboard = lazyPage(() => import('./component/Dashboard/Lab/LabDashboard'));
const ScanDashboard = lazyPage(() => import('./component/Dashboard/Scan/ScanDashboard'));
const LabBranchDashboard = lazyPage(() => import('./component/Dashboard/Lab/LabBranchDashboard'));
const ScanBranchDashboard = lazyPage(() => import('./component/Dashboard/Scan/ScanBranchDashboard'));
const VideoCallPage = lazyPage(() => import('./component/VideoCall/VideoCallPage'));
const DoctorProfilePage = lazyPage(() => import('./component/Doctors/DoctorProfilePage'));
const HomeCarePatientDashboard = lazyPage(() => import('./component/HomeCare/HomeCarePatientDashboard'));
const HomeCarePatientShell = lazyPage(() => import('./component/HomeCare/HomeCarePatientShell'));
const HomeCareHome = lazyPage(() => import('./component/HomeCare/HomeCareHome'));
const HomeCareSearch = lazyPage(() => import('./component/HomeCare/HomeCareSearch'));
const HomeCareNurseProfile = lazyPage(() => import('./component/HomeCare/HomeCareNurseProfile'));
const HomeCareBook = lazyPage(() => import('./component/HomeCare/HomeCareBook'));
const HomeCareBookingStatus = lazyPage(() => import('./component/HomeCare/HomeCareBookingStatus'));
const HomeCareHistory = lazyPage(() => import('./component/HomeCare/HomeCareHistory'));
const HomeCareOngoingCare = lazyPage(() => import('./component/HomeCare/HomeCareOngoingCare'));
const HomeCareEmergency = lazyPage(() => import('./component/HomeCare/HomeCareEmergency'));
const HomeCareFeedback = lazyPage(() => import('./component/HomeCare/HomeCareFeedback'));
const HomeCareReport = lazyPage(() => import('./component/HomeCare/HomeCareReport'));
const HomeCareVisitSummary = lazyPage(() => import('./component/HomeCare/HomeCareVisitSummary'));
const HomeCareSignUp = lazyPage(() => import('./component/HomeCare/HomeCareSignUp'));
const ParentGuardianInfo = lazyPage(() => import('./component/TeenTherapy/ParentGuardianInfo'));
const ChildInfo = lazyPage(() => import('./component/TeenTherapy/ChildInfo'));
const ParentConsent = lazyPage(() => import('./component/TeenTherapy/ParentConsent'));
const CoupleInitiation = lazyPage(() => import('./component/CoupleTherapy/CoupleInitiation'));
const CoupleInviteEntry = lazyPage(() => import('./component/CoupleTherapy/CoupleInviteEntry'));
const CouplePartnerBWelcome = lazyPage(() => import('./component/CoupleTherapy/CouplePartnerBWelcome'));
const CoupleAccept = lazyPage(() => import('./component/CoupleTherapy/CoupleAccept'));
const CoupleIntake = lazyPage(() => import('./component/CoupleTherapy/CoupleIntake'));
const CoupleWaitingPartner = lazyPage(() => import('./component/CoupleTherapy/CoupleWaitingPartner'));
const CoupleDashboard = lazyPage(() => import('./component/CoupleTherapy/CoupleDashboard'));
const MatchTherapist = lazyPage(() => import('./component/Match/MatchTherapist'));
const HomeCareNurseDashboard = lazyPage(() => import('./component/Dashboard/HomeCare/HomeCareNurseDashboard'));
const SecondOpinionIntake = lazyPage(() => import('./component/SecondOpinion/SecondOpinionIntake'));
const MedPsychPsychiatrists = lazyPage(() => import('./component/MedPsych/MedPsychPsychiatrists'));
const MedPsychBooking = lazyPage(() => import('./component/MedPsych/MedPsychBooking'));
const ResetPassword = lazyPage(() => import('./component/Auth/ResetPassword'));

function LoadingScreen() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      background: 'var(--surface-page, #f5f7fa)'
    }}>
      <div style={{
        width: 44, height: 44, borderRadius: '50%',
        border: '3px solid #e2e8f0',
        borderTopColor: 'var(--color-medical-500, #1e6bb8)',
        animation: 'spin 0.7s linear infinite',
        marginBottom: '1rem'
      }} />
      <p style={{
        color: '#64748b', fontSize: '0.9rem',
        fontFamily: 'var(--font-sans)', margin: 0
      }}>
        Loading NessaHub…
      </p>
    </div>
  );
}

// Redirects authenticated users away from login / signup
function PublicRoute({ children, session, keepWhileContinuing = false }) {
  if (session.loading) return <LoadingScreen />;
  // Sign-up signs the person in (new account, or an existing one logging in from
  // the account step) and then still has their intake/booking to save — don't
  // bounce them to the dashboard halfway through.
  if (session.role && !(keepWhileContinuing && isContinuingJourney())) {
    return <AuthenticatedLandingRedirect session={session} />;
  }
  return children;
}

// Requires authentication — sends unauthenticated users to login
function PrivateRoute({ children, session }) {
  const location = useLocation();
  if (session.loading) return <LoadingScreen />;
  // Keep where they were going (e.g. a link in an email) so sign-in takes them there.
  // Not after signing out on purpose: the next person would open the last one's page.
  if (!session.role) return <Navigate to="/login" replace state={justSignedOut() ? null : { returnTo: location.pathname + location.search }} />;
  return children;
}

// `th.clientId` is a Firestore-era key that ~40 client screens read as
// `localStorage.getItem('th.clientId') || currentUser.uid`. The intake flow used to
// store the shim's 'pending-intake' placeholder in it, and every one of those
// screens then fetched /clients/pending-intake — a 400 — instead of the real
// profile. Anything that is not a uuid is not a usable id, so drop it once at
// startup; the `|| uid` fallback in each screen then resolves correctly. Existing
// sessions carrying the bad value heal on next load without clearing storage.
function purgeInvalidClientId() {
  try {
    const v = localStorage.getItem('th.clientId');
    if (v && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) {
      localStorage.removeItem('th.clientId');
    }
  } catch { /* storage unavailable — nothing to clean */ }
}

export default function App() {
  const location = useLocation();
  const [session, setSession] = useState({ loading: true, role: null, profile: null });
  useEffect(() => { purgeInvalidClientId(); }, []);
  const sysConfig             = useSystemConfig();
  useFeatureFlagsConfig();
  const inactivityTimer       = useRef(null);

  // ── Session timeout (driven by systemConfig) ──────────────────────────────
  const resetInactivityTimer = useCallback(() => {
    const minutes = cfg(sysConfig, 'security', 'sessionTimeoutMinutes', 60);
    const ms = minutes * 60 * 1000;
    clearTimeout(inactivityTimer.current);
    inactivityTimer.current = setTimeout(async () => {
      if (hasActiveSession()) {
        await logAction(A.LOGOUT, { reason: 'session_timeout', timeoutMinutes: minutes });
        performLogout().catch(() => {});
      }
    }, ms);
  }, [sysConfig]);

  // Re-detect the user's current location whenever an authenticated session is
  // established (i.e. on every app open / login). Best-effort and non-blocking —
  // a denied permission keeps the last known location.
  // Attach this browser's first-visit policy acceptance to the account once signed in.
  useEffect(() => {
    if (!session.role || session.role === 'guest') return;
    linkPolicyConsentToAccount();
    recordPendingConsents();
  }, [session.role]);

  useEffect(() => {
    if (!session.role || session.role === 'guest') return;
    // Not inside a call: the phone app opens the call page in a web view, where
    // this surfaced a location prompt over the call.
    if (window.location.pathname.startsWith('/video-call')) return;
    refreshCurrentLocation().catch(() => {});
  }, [session.role]);

  useEffect(() => {
    if (!session.role) return;
    const events = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    events.forEach(e => window.addEventListener(e, resetInactivityTimer, { passive: true }));
    resetInactivityTimer();
    return () => {
      events.forEach(e => window.removeEventListener(e, resetInactivityTimer));
      clearTimeout(inactivityTimer.current);
    };
  }, [session.role, resetInactivityTimer]);

  useEffect(() => {
    const unsub = onAuthStateChanged(async (u) => {
      if (!u) {
        const prev = sessionStorage.getItem('previousSession');
        if (prev) {
          sessionStorage.removeItem('previousSession');
        }
        try {
          const { clearCoupleLocalSession, hasUnpaidCoupleSignup } = await import('./services/coupleTherapyService');
          // Nobody is signed in during a couple sign-up: accounts open at payment.
          // Clearing it here lost the sign-up on every refresh while waiting.
          if (!hasUnpaidCoupleSignup()) clearCoupleLocalSession();
        } catch {
          /* ignore */
        }
        return setSession({ loading: false, role: null, profile: null });
      }

      try {
        let { role, profile } = await resolveRole(u.uid);
        if (role === 'guest') {
          await new Promise((r) => setTimeout(r, 600));
          const retry = await resolveRole(u.uid);
          role = retry.role;
          profile = retry.profile;
        }
        sessionStorage.setItem('previousSession', JSON.stringify({ userId: u.uid, role, profile }));
        if (role === 'client') {
          try {
            const { isCoupleTherapyAccount, syncCoupleSessionFromProfile, clearCoupleLocalSession } =
              await import('./services/coupleTherapyService');
            if (isCoupleTherapyAccount(profile)) syncCoupleSessionFromProfile(profile);
            else clearCoupleLocalSession();
          } catch {
            /* ignore */
          }
        }
        setSession({ loading: false, role, profile });
      } catch (err) {
        performLogout().catch(() => {});
        setSession({ loading: false, role: null, profile: null });
      }
    });
    return unsub;
  }, []);

  if (session.loading) return <LoadingScreen />;

  // Confirm-your-email (System Config → Sign-in security): a new self sign-up
  // confirms before using NessaHub. The server refuses their requests until then.
  if (session.role && session.role !== 'admin' && session.profile?.emailVerified === false
    && cfg(sysConfig, 'security', 'requireEmailVerification', false)
    && !window.location.pathname.startsWith('/verify-email')) {
    return (
      <VerifyEmailGate email={session.profile?.email}
        onConfirmed={() => setSession((s) => ({ ...s, profile: { ...s.profile, emailVerified: true } }))}
        onSignOut={() => performLogout().catch(() => {})} />
    );
  }

  // Maintenance mode — block non-admins
  const maintenanceMode = cfg(sysConfig, 'general', 'maintenanceMode', false);
  if (maintenanceMode && session.role && session.role !== 'admin') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0f172a', padding: '2rem', textAlign: 'center' }}>
        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔧</div>
        <h1 style={{ color: '#fff', fontSize: '1.5rem', fontWeight: 800, margin: '0 0 0.5rem' }}>Platform Under Maintenance</h1>
        <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.95rem', margin: '0 0 1.5rem', maxWidth: 400 }}>
          {cfg(sysConfig, 'general', 'maintenanceMessage', 'NessaHub is undergoing scheduled maintenance. Please check back shortly.')}
          {cfg(sysConfig, 'general', 'supportEmail', '') && <span style={{ display: 'block', marginTop: '0.75rem', fontSize: '0.85rem' }}>Need help? {cfg(sysConfig, 'general', 'supportEmail', '')}{cfg(sysConfig, 'general', 'supportPhone', '') ? ` · ${cfg(sysConfig, 'general', 'supportPhone', '')}` : ''}</span>}
        </p>
        <button style={{ padding: '0.6rem 1.5rem', borderRadius: 8, background: '#2563eb', color: '#fff', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem' }}
          onClick={() => performLogout().catch(() => {})}>
          Sign Out
        </button>
      </div>
    );
  }

  const dashboard =
    session.role === 'admin'                                  ? <AdminDashboard          profile={session.profile} /> :
    session.role === 'pharmacy'                               ? <PharmacyDashboard       profile={session.profile} /> :
    session.role === 'branch_user'                            ? <BranchDashboard         profile={session.profile} /> :
    session.role === 'lab'                                    ? <LabDashboard            profile={session.profile} /> :
    session.role === 'scan'                                   ? <ScanDashboard           profile={session.profile} /> :
    session.role === 'lab_branch'                             ? <LabBranchDashboard      profile={session.profile} /> :
    session.role === 'scan_branch'                            ? <ScanBranchDashboard     profile={session.profile} /> :
    session.role === 'therapist'                              ? <TherapistDashboard      profile={session.profile} /> :
    session.role === 'doctor'                                 ? <DoctorDashboard         profile={session.profile} /> :
    session.role === 'homecare_nurse'                         ? <HomeCareNurseDashboard  profile={session.profile} /> :
    session.role === 'insurer'                                ? <InsurerDashboard        profile={session.profile} /> :
    session.role === 'facility'                               ? <FacilityDashboard       profile={session.profile} /> :
    session.profile?.userIntent === 'medical'                 ? <MedicalPatientDashboard profile={session.profile} /> :
                                                                <ClientDashboard         profile={session.profile} />;

  const hideNavbar =
    location.pathname.startsWith('/home-care') && location.pathname !== '/home-care/sign-up';
  const guest = !session.role;
  // The call page is full-screen: no site navbar or bell over the video.
  const inCall = location.pathname.startsWith('/video-call');

  return (
    <div>
      {/* Page title and search tags; private pages are kept out of search engines. */}
      <Seo siteName={cfg(sysConfig, 'general', 'platformName', 'NessaHub') || 'NessaHub'} />
      {/* First-visit acceptance of the policies (recorded; the app asks on its first screen too). */}
      <PolicyConsentGate />
      {inCall ? null : <Navbar session={session} />}
      {/* Help (Ask Ness + FAQ) on every public page until someone signs in or signs up. */}
      {!session?.role && !inCall ? <PublicHelp /> : null}
      {/* Rendered once for any signed-in user rather than per dashboard: every
          module writes notifications, but only the therapist shell had a bell.
          Fixed-position so it does not depend on each dashboard's own header. */}
      {session?.role && !inCall ? (
        <NotificationMount />
      ) : null}
      {/* Rings over any screen when a clinician calls. Not shown inside the
          call itself, and clinicians are never rung. */}
      {session?.role && !location.pathname.startsWith('/video-call')
        && !['doctor', 'therapist', 'admin'].includes(String(session.role).toLowerCase())
        ? <IncomingCall /> : null}
      <div className={hideNavbar ? 'hcp-app-root' : 'container'}>
        <DashboardLocationGate role={session.role} profile={session.profile} activePath={location.pathname} />
        {/* ☰ menu for dashboards on phones and tablets */}
        <ResponsiveNav />
        <PageGuard><Suspense fallback={<LoadingScreen />}><Routes>
          {/* ── Public ── */}
          <Route path="/"              element={<Home />} />
          <Route path="/teen/parent-guardian" element={<ParentGuardianInfo />} />
          <Route path="/teen/child" element={<ChildInfo />} />
          <Route path="/teen/consent" element={<ParentConsent />} />
          <Route path="/couple/initiation" element={<CoupleInitiation />} />
          <Route path="/couple/join" element={<CoupleInviteEntry />} />
          <Route path="/couple/welcome" element={<CouplePartnerBWelcome />} />
          {/* Partner B sets a password against the draft — no account yet. */}
          <Route path="/couple/accept" element={<CoupleAccept />} />
          <Route path="/couple/intake" element={<CoupleIntake />} />
          <Route path="/couple/waiting" element={<CoupleWaitingPartner />} />
          <Route path="/couple/dashboard" element={<CoupleDashboard />} />
          {/* MedPsych — second-opinion psychiatry. Deliberately outside the
              therapy onboarding: these users skip the questionnaire entirely. */}
          <Route path="/medpsych" element={<MedPsychSignUp />} />
          {/* Second Opinion shares the sign-up gate and the specialist/booking
              screens; only the intake differs, so it enters at the same policy
              gate carrying its own service type. */}
          <Route path="/second-opinion" element={<><MedPsychSignUp service="second_opinion" />{guest ? <CareGuide page="secondOpinion" /> : null}</>} />
          <Route path="/second-opinion/intake" element={<SecondOpinionIntake />} />
          <Route path="/medpsych/psychiatrists" element={<MedPsychPsychiatrists />} />
          <Route path="/medpsych/booking" element={<MedPsychBooking />} />
          <Route path="/questionnaire" element={<Questionnaire />} />
          <Route path="/payment"       element={<Payment />} />
          <Route path="/match-therapist" element={<MatchTherapist />} />
          {/* Prescription QR link: no details shown; pharmacies verify from their dashboard. */}
          <Route path="/rx/:token"     element={<RxLinkPage />} />
          <Route path="/dx/:token"     element={<DxLinkPage />} />
          <Route path="/terms"         element={<Terms />} />
          <Route path="/privacy"       element={<Privacy />} />
          <Route path="/about"         element={<AboutPage />} />
          <Route path="/therapy"       element={<TherapyPage />} />
          <Route path="/psychiatry"    element={<PsychiatryPage />} />
          <Route path="/health"        element={<HealthIndex />} />
          <Route path="/health/:slug"  element={<HealthArticle />} />
          <Route path="/contact"       element={<ContactPage />} />
          <Route path="/faqs"          element={<FaqsPage />} />
          <Route path="/advice"        element={<ResourcesPage />} />
          <Route path="/help"          element={<HelpCenterPage />} />
          <Route path="/crisis-support" element={<CrisisSupportPage />} />

          {/* ── Doctor Discovery (public) ── */}
          <Route path="/medical"           element={<MedicalIntake guide={guest ? <CareGuide page="medical" /> : null} />} />
          <Route path="/doctors"           element={<><DoctorSearch session={session} />{guest ? <CareGuide page="doctors" /> : null}</>} />
          <Route path="/doctors/:doctorId" element={<DoctorProfilePage session={session} />} />

          {/* ── Home Care (sidebar shell on web; sign-up stays full-page) ── */}
          <Route path="/home-care" element={<HomeCarePatientShell />}>
            <Route index element={<HomeCarePatientDashboard />} />
            <Route path="browse" element={<HomeCareHome />} />
            <Route path="search" element={<HomeCareSearch />} />
            <Route path="nurse/:nurseId" element={<HomeCareNurseProfile />} />
            <Route path="book/:nurseId" element={<HomeCareBook />} />
            <Route path="booking/:bookingId" element={<HomeCareBookingStatus />} />
            <Route path="history" element={<HomeCareHistory />} />
            <Route path="ongoing" element={<HomeCareOngoingCare />} />
            <Route path="emergency" element={<HomeCareEmergency />} />
            <Route path="feedback/:bookingId" element={<HomeCareFeedback />} />
            <Route path="report/:bookingId" element={<HomeCareReport />} />
            <Route path="visit-summary/:bookingId" element={<HomeCareVisitSummary />} />
          </Route>
          <Route path="/home-care/sign-up" element={<HomeCareSignUp />} />

          {/* ── Auth (redirect if already logged in) ── */}
          <Route path="/login"  element={<PublicRoute session={session}><Login  /></PublicRoute>} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/signup" element={<PublicRoute session={session} keepWhileContinuing><SignUp /></PublicRoute>} />

          {/* ── Video (accessible without sidebar) ── */}
          <Route path="/video-call/:roomName/:participantName" element={<VideoCallPage />} />

          {/* ── Protected Dashboard ── */}
          <Route path="/dashboard/*" element={
            <PrivateRoute session={session}>{dashboard}</PrivateRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes></Suspense></PageGuard>
      </div>
    </div>
  );
}

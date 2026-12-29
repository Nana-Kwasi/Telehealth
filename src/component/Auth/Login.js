import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { signInWithEmailOrUsername, completeTwoFactorSignIn } from './authService';
import { logAction, A } from '../../utils/auditLogger';
import { ensureHomeCareIntent, homeCarePatientLandingPath } from '../../utils/homeCarePatientIntent';
import { getStoredUserIntent, setUserIntent } from '../../utils/patientSessionIntent';
import { resolveCoupleLandingPath } from '../../services/coupleTherapyService';
import './Login.css';
import './LoginGlass.css';
import { Mail, Lock, Eye, EyeOff, LogIn, Video, HeartHandshake, Pill, FlaskConical, MessageCircle, ShieldCheck, KeyRound, BadgeCheck, Users } from 'lucide-react';
import HeartLogo from '../Common/HeartLogo';
import waves from '../../assets/login-waves.webp';
import doctor from '../../assets/login-doctor.webp';

const EMAIL_KEY = 'nessa.rememberedEmail';
const rememberedEmail = () => { try { return localStorage.getItem(EMAIL_KEY) || ''; } catch { return ''; } };

const POINTS = [
  [Video, 'See a licensed doctor', 'by video, audio or chat'],
  [HeartHandshake, 'Talk to a therapist', 'on your own, as a couple or for your teen'],
  [Pill, 'Get your prescription', 'sent straight to a pharmacy'],
  [FlaskConical, 'Lab and scan results', 'in your own health record'],
  [MessageCircle, 'Ask Ness, our AI assistant', 'whenever you have a question'],
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [id, setId] = useState(rememberedEmail);
  // Only the email is kept on this device, never the password.
  const [remember, setRemember] = useState(true);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState(null); // { challengeId, email } while a two-step code is awaited
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Where to go once signed in — shared by the password and two-step paths.
  const afterSignIn = async ({ role, profile }) => {
      await logAction(A.LOGIN_SUCCESS, { role, identifier: id }, role);
      const returnTo = location.state?.returnTo;
      // Home-care intent must come from authoritative signals — the flow the user
      // logged in from (returnTo) or the resolved profile — NOT the sticky
      // localStorage flag, which leaks 'homecare' into medical/therapy sessions
      // (a patient who ever opened a home-care link would otherwise be routed to
      // the home-care hub forever). Home-care logins set the flag fresh below.
      const cameFromHomeCare = String(returnTo || '').startsWith('/home-care');
      const profileIntent = String(profile?.userIntent || '').toLowerCase();
      const metaIntent = String(profile?.metadata?.userIntent || '').toLowerCase();
      const homeCare =
        role === 'client' &&
        (cameFromHomeCare || profileIntent === 'homecare' || metaIntent === 'homecare');
      if (homeCare) {
        ensureHomeCareIntent();
      } else if (profileIntent === 'medical' && getStoredUserIntent() === 'homecare') {
        // Authoritatively a medical patient — clear a stale home-care flag so the
        // navbar/dashboard-hub resolver stops routing them to the home-care hub.
        // (Therapy/home-care clients are indistinguishable at the profile level, so
        // we only reconcile when the backend says 'medical' to avoid misrouting them.)
        setUserIntent('medical');
      }
      if (role === 'homecare_nurse') {
        navigate('/dashboard', { replace: true });
      } else if (role === 'client' && homeCare) {
        navigate(returnTo || homeCarePatientLandingPath(), { replace: true });
      } else if (role === 'client') {
        const coupleLanding = await resolveCoupleLandingPath(profile);
        if (coupleLanding) {
          navigate(coupleLanding.path, { replace: true, state: coupleLanding.state });
        } else if (returnTo && returnTo !== '/dashboard') {
          navigate(returnTo, { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      } else if (returnTo) {
        navigate(returnTo, { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await signInWithEmailOrUsername(id, password);
      try { if (remember) localStorage.setItem(EMAIL_KEY, id.trim()); else localStorage.removeItem(EMAIL_KEY); } catch { /* private mode */ }
      if (result?.twoFactorRequired) {
        setChallenge(result);
        setCode('');
        return;
      }
      await afterSignIn(result);
    } catch (err) {
      await logAction(A.LOGIN_FAILED, { error: err.message, identifier: id });
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const submitCode = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await afterSignIn(await completeTwoFactorSignIn(challenge.challengeId, code));
    } catch (err) {
      await logAction(A.LOGIN_FAILED, { error: err.message, identifier: id, step: '2fa' });
      setError(err.message || 'That code did not work. Check it and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="lg-page" style={{ backgroundImage: `url(${waves})` }}>
      <div className="lg-copy">
        <Link to="/" className="lg-logo" aria-label="NessaHub home"><HeartLogo width={250} /></Link>
        <div className="lg-title">
          <h1>Welcome <span>Back!</span></h1>
          <p>Your doctor, therapist, pharmacy and lab, all in one place.</p>
        </div>
        <ul className="lg-points">
          {POINTS.map(([Icon, title, sub]) => (
            <li key={title}><i><Icon size={21} aria-hidden="true" /></i><span><strong>{title}</strong> {sub}</span></li>
          ))}
        </ul>
        <div className="lg-badge">
          <Users size={30} aria-hidden="true" />
          <span><strong>Your Health, Our Priority</strong>Connected care for all of Ghana</span>
        </div>
      </div>

      <img src={doctor} alt="" className="lg-doctor" />

      <div className="lg-side">
          <div className="lg-card">
            <div className="lg-brand"><HeartLogo width={210} tagline={false} /></div>
            <p className="lg-lead">{challenge ? 'One more step to keep your account safe' : 'Sign in to continue to your account'}</p>
            {challenge ? (
              <form onSubmit={submitCode}>
                <p style={{ margin: '0 0 1rem', color: '#36454f', lineHeight: 1.5 }}>
                  Two-step sign-in is on. We sent a 6-digit code to <strong>{challenge.email}</strong>.
                  Enter it below — it expires in a few minutes.
                </p>
                <div className="lg-group">
                  <label className="lg-label" htmlFor="login-code">Verification code</label>
                  <input
                    id="login-code"
                    className="lg-input"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="123456"
                    maxLength={8}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    autoFocus
                    required
                  />
                </div>
                {error && <div className="error-message">{error}</div>}
                <button className="lg-submit" type="submit" disabled={loading || code.length < 4}>
                  {loading ? 'Verifying…' : 'Verify and sign in'}
                </button>
                <button type="button" className="lg-link lg-center"
                  onClick={() => { setChallenge(null); setCode(''); setError(''); }}>
                  Use a different account
                </button>
              </form>
            ) : (
            <form onSubmit={submit}>
              <div className="lg-field">
                <Mail size={20} aria-hidden="true" />
                <input
                  id="login-id"
                  className="lg-input"
                  aria-label="Email"
                  placeholder="you@example.com"
                  value={id}
                  onChange={e => setId(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
              <div className="lg-field">
                <Lock size={20} aria-hidden="true" />
                <input
                  id="login-password"
                  className="lg-input has-eye"
                  aria-label="Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button type="button" className="lg-eye" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              <div className="lg-row">
                <label className="lg-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember my email</label>
                <Link to="/reset-password" className="lg-link">Forgot password?</Link>
              </div>

              {error && <div className="error-message">{error}</div>}

              <button className="lg-submit" type="submit" disabled={loading}>
                {loading ? 'Signing in…' : <><LogIn size={20} aria-hidden="true" /> Sign In</>}
              </button>
              <p className="lg-new">New to NessaHub? <Link to="/#care" className="lg-link">Create account</Link></p>
            </form>
            )}
          </div>
          <ul className="lg-trust">
            <li><ShieldCheck size={24} aria-hidden="true" /> Private</li>
            <li><KeyRound size={24} aria-hidden="true" /> Two-step sign-in</li>
            <li><BadgeCheck size={24} aria-hidden="true" /> Verified professionals</li>
          </ul>
      </div>
    </main>
  );
}

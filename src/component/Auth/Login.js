import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { signInWithEmailOrUsername, completeTwoFactorSignIn } from './authService';
import { logAction, A } from '../../utils/auditLogger';
import { ensureHomeCareIntent, homeCarePatientLandingPath } from '../../utils/homeCarePatientIntent';
import { getStoredUserIntent, setUserIntent } from '../../utils/patientSessionIntent';
import { resolveCoupleLandingPath } from '../../services/coupleTherapyService';
import './Login.css';
import './LoginGlass.css';
import { Mail, Lock, Eye, EyeOff, Heart } from 'lucide-react';
import HeartLogo from '../Common/HeartLogo';
import clinic from '../../assets/login-hero-bg.jpg';
import doctor from '../../assets/login-doctor.webp';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [id, setId] = useState('');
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
    <div className="lg-page">

      {/* The clinic and the doctor: beside the form on a computer, above it on a phone. */}
      <div className="lg-hero" style={{ backgroundImage: `url(${clinic})` }}>
        <div className="lg-hero-text">
          <HeartLogo width={250} />
          <h1>Welcome Back!</h1>
          <p>Sign in to access your health services <Heart size={17} aria-hidden="true" /></p>
        </div>
        <img src={doctor} alt="" className="lg-doctor" />
      </div>

      <div className="lg-form">
          <div className="lg-card">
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
              <div className="lg-group">
                <label className="lg-label" htmlFor="login-id"><i><Mail size={16} /></i>Email or Username</label>
                <input
                  id="login-id"
                  className="lg-input"
                  placeholder="you@example.com"
                  value={id}
                  onChange={e => setId(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
              <div className="lg-group">
                <div className="lg-label-row">
                  <label className="lg-label" htmlFor="login-password"><i><Lock size={16} /></i>Password</label>
                  <Link to="/reset-password" className="lg-link">Forgot password?</Link>
                </div>
                <div className="lg-password">
                <input
                  id="login-password"
                  className="lg-input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
                </div>
              </div>

              {error && <div className="error-message">{error}</div>}

              <button className="lg-submit" type="submit" disabled={loading}>
                {loading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
            )}
          </div>
      </div>
    </div>
  );
}

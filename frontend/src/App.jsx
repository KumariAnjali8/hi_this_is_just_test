import { useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import SubscriptionDashboard from './SubscriptionDashboard.jsx';
import AnalyticsDashboard from './AnalyticsDashboard.jsx';
import SettingsPage from './SettingsPage.jsx';
import LandingPage from './LandingPage.jsx';

function AuthForm({ mode }) {
  const { authenticate } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === 'register';

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await authenticate(mode, values);
      navigate('/subscriptions', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <section className="auth-card" aria-labelledby="form-title">
      <div className="card-mark" aria-hidden="true">S</div>
      <p className="eyebrow">YOUR MONEY, IN RHYTHM</p>
      <h1 id="form-title">{isRegister ? 'Start tracking smarter.' : 'Welcome back.'}</h1>
      <p className="subheading">{isRegister ? 'One calm place for all your subscriptions.' : 'Your subscriptions are right where you left them.'}</p>

      <div className="form-tabs" role="tablist" aria-label="Account action">
        <button type="button" role="tab" aria-selected={!isRegister} className={!isRegister ? 'active' : ''} onClick={() => navigate('/login')}>Sign in</button>
        <button type="button" role="tab" aria-selected={isRegister} className={isRegister ? 'active' : ''} onClick={() => navigate('/register')}>Create account</button>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        {isRegister && (
          <label>
            Full name
            <input autoComplete="name" name="name" value={values.name} onChange={update} placeholder="e.g. Alex Morgan" required maxLength={100} />
          </label>
        )}
        <label>
          Email address
          <input autoComplete="email" name="email" type="email" value={values.email} onChange={update} placeholder="you@example.com" required maxLength={254} />
        </label>
        <label>
          Password
          <input autoComplete={isRegister ? 'new-password' : 'current-password'} name="password" type="password" value={values.password} onChange={update} placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'} required minLength={isRegister ? 8 : undefined} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="submit-button" type="submit" disabled={submitting}>
          {submitting ? 'Please wait…' : isRegister ? 'Create your account' : 'Sign in'}
          {!submitting && <span aria-hidden="true">→</span>}
        </button>
      </form>
      <p className="secure-note"><span aria-hidden="true">✦</span> Your account is encrypted and private</p>
    </section>
  );
}

function AuthPage({ mode }) {
  const { user, loading } = useAuth();
  return (
    <main className="page-shell">
      <header className="topbar"><a className="brand" href="/" aria-label="SubTrack home"><span className="brand-icon">S</span> subtrack</a><span className="topbar-note">A clearer view of your recurring life</span></header>
      <div className="content-grid">
        <aside className="intro-panel">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <p className="eyebrow">LESS OVERLAP. MORE OVERVIEW.</p>
          <h2>Subscriptions,<br />under <em>control.</em></h2>
          <p className="intro-copy">Keep every recurring payment in one place. Make room for the things you actually love.</p>
          <div className="mini-card" aria-hidden="true">
            <div className="mini-card-head"><span>MONTHLY OVERVIEW</span><span className="mini-dots">•••</span></div>
            <div className="mini-total">$48.97 <small>/ month</small></div>
            <div className="mini-rule"><span /></div>
            <div className="mini-services"><i className="service-icon violet">N</i><i className="service-icon green">S</i><i className="service-icon pink">♫</i><span>+ 4 more</span></div>
          </div>
          <div className="floating-note"><span>↗</span> Know what’s renewing</div>
        </aside>
        <div className="form-area">
          {loading ? <div className="loading-card" role="status">Checking your session…</div> : user ? <Navigate to="/subscriptions" replace /> : <AuthForm mode={mode} />}
        </div>
      </div>
      <footer className="page-footer"><span>© 2026 SubTrack</span><span>Built for a little more clarity <b>✳</b></span></footer>
    </main>
  );
}

function ProtectedSubscriptions() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-card" role="status">Checking your session…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <SubscriptionDashboard />;
}

function ProtectedPage({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-card" role="status">Checking your session…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/subscriptions/*" element={<ProtectedSubscriptions />} />
      <Route path="/dashboard" element={<ProtectedPage><AnalyticsDashboard /></ProtectedPage>} />
      <Route path="/notifications" element={<ProtectedPage><SettingsPage page="notifications" /></ProtectedPage>} />
      <Route path="/settings" element={<ProtectedPage><SettingsPage page="settings" /></ProtectedPage>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
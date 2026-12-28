import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, LogIn, LogOut } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { OnlineProjectsManager } from './OnlineProjectsManager';
import { OnlineCertificateManager } from './OnlineCertificateManager';

function getErrorMessage(error) {
  return error?.message || 'Authentication failed.';
}

export function OnlineAdminDashboard() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState('projects');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const isAdmin = session?.user?.app_metadata?.portfolio_admin === true;

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) throw sessionError;
      if (!data.session) {
        setSession(null);
        setAuthLoading(false);
        return;
      }
      return supabase.auth.getUser().then(({ data: userData, error: userError }) => {
        if (userError) throw userError;
        if (active) setSession({ ...data.session, user: userData.user });
      });
    }).then(() => {
      if (active) setAuthLoading(false);
    }).catch((sessionError) => {
      if (!active) return;
      setSession(null);
      setAuthError(getErrorMessage(sessionError));
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (_event === 'INITIAL_SESSION') return;
      setSession(nextSession);
      setAuthLoading(false);
      setAuthError('');
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleLogin = async (event) => {
    event.preventDefault();
    setAuthError('');
    if (!supabase) return;

    try {
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });
      if (loginError) {
        setAuthError(getErrorMessage(loginError));
        return;
      }
      if (data.user?.app_metadata?.portfolio_admin !== true) {
        const { error: logoutError } = await supabase.auth.signOut();
        setAuthError(
          logoutError
            ? `This account is not authorized, and sign out failed: ${logoutError.message}`
            : 'This account is not authorized to manage portfolio content.'
        );
        return;
      }
      setSession(data.session);
      setPassword('');
    } catch (loginError) {
      setAuthError(getErrorMessage(loginError));
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    try {
      const { error: logoutError } = await supabase.auth.signOut();
      if (logoutError) {
        setAuthError(getErrorMessage(logoutError));
        return;
      }
      setSession(null);
    } catch (logoutError) {
      setAuthError(getErrorMessage(logoutError));
    }
  };

  if (authLoading) {
    return (
      <div className="graph-paper" style={{ minHeight: '100vh' }}>
        <main className="container section-block"><p>Checking admin session...</p></main>
      </div>
    );
  }

  if (!isSupabaseConfigured || !supabase) {
    return (
      <div className="graph-paper" style={{ minHeight: '100vh' }}>
        <div className="paper-grain" aria-hidden="true" />
        <main className="container section-block">
          <div className="admin-panel online-admin-notice">
            <h1 className="admin-panel-title">ONLINE ADMIN NOT CONFIGURED</h1>
            <p>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in your environment, then run <code>supabase/certificates.sql</code> and <code>supabase/projects.sql</code>.</p>
            <Link to="/" className="btn-editorial btn-secondary"><ArrowLeft size={14} /> Return to portfolio</Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="graph-paper online-certificate-manager" style={{ minHeight: '100vh', paddingBottom: '4rem' }}>
      <div className="paper-grain" aria-hidden="true" />
      <header className="site-header">
        <div className="container nav-inner">
          <Link to="/" className="brand-mark" aria-label="Return to Apoorvaa GJ portfolio">
            <span className="brand-stamp" aria-hidden="true">A</span>
            <span>PORTFOLIO ADMIN DASHBOARD</span>
          </Link>
          <div className="online-manager-header-actions">
            {isAdmin && <span className="tech-tag">ADMIN SESSION</span>}
            {isAdmin ? (
              <>
                <Link to="/" className="btn-editorial btn-secondary"><ArrowLeft size={14} /> Portfolio</Link>
                <button type="button" className="btn-editorial btn-secondary" onClick={handleLogout}>
                  <LogOut size={14} /> Sign out
                </button>
              </>
            ) : (
              <Link to="/" className="btn-editorial btn-secondary"><ArrowLeft size={14} /> Portfolio</Link>
            )}
          </div>
        </div>
      </header>

      <main className="container online-manager-main">
        {!session ? (
          <section className="admin-panel online-admin-login">
            <span className="kicker"><span className="kicker-dot" />Private Access</span>
            <h1 className="admin-panel-title">ADMIN SIGN IN</h1>
            <p>Sign in with your authorized portfolio admin account to manage projects and certificates.</p>
            {authError && <div className="form-feedback error" role="alert"><AlertCircle size={16} />{authError}</div>}
            <form className="admin-form-grid online-login-form" onSubmit={handleLogin}>
              <div className="form-field span-2">
                <label htmlFor="online-admin-email">Email</label>
                <input
                  id="online-admin-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
              <div className="form-field span-2">
                <label htmlFor="online-admin-password">Password</label>
                <input
                  id="online-admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-editorial btn-primary span-2">
                <LogIn size={15} /> Sign in
              </button>
            </form>
          </section>
        ) : !isAdmin ? (
          <section className="admin-panel online-admin-notice" role="alert">
            <AlertCircle size={24} />
            <div>
              <h1 className="admin-panel-title">ADMIN ACCESS REQUIRED</h1>
              <p>This account does not have the protected portfolio admin claim. No management controls are available.</p>
              {authError && <p className="form-feedback error">{authError}</p>}
              <button type="button" className="btn-editorial btn-secondary" onClick={handleLogout}>
                <LogOut size={14} /> Sign out
              </button>
            </div>
          </section>
        ) : (
          <>
            <nav className="manager-section-nav" aria-label="Admin dashboard sections">
              {[
                ['projects', 'Projects Manager'],
                ['certificates', 'Certificates Manager']
              ].map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  className={`filter-pill ${activeTab === id ? 'active' : ''}`}
                  aria-current={activeTab === id ? 'page' : undefined}
                  onClick={() => setActiveTab(id)}
                >
                  {label}
                </button>
              ))}
            </nav>

            {activeTab === 'projects' && (
              <OnlineProjectsManager session={session} />
            )}
            {activeTab === 'certificates' && (
              <OnlineCertificateManager embedded session={session} />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default OnlineAdminDashboard;

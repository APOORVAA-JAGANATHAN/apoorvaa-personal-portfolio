import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export function AdminLogin({ onSuccess }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter your admin email/username and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { identifier: identifier.trim(), password }
      });
      if (res?.data?.user) {
        onSuccess(res.data.user);
      } else {
        throw new Error('Unexpected response from authentication server.');
      }
    } catch (err) {
      setError(
        err?.message ||
          'Sign in failed. Please check your credentials and ensure the backend + MySQL database are running.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="graph-paper admin-login-page">
      <div className="paper-grain" aria-hidden="true" />
      <div className="admin-login-card">
        <div className="admin-login-top">
          <div className="brand-mark">
            <span className="brand-stamp" aria-hidden="true">A</span>
            <span>APOORVAA GJ</span>
          </div>
          <span className="kicker">
            <ShieldCheck size={14} color="#d92323" />
            Protected
          </span>
        </div>

        <h1 className="admin-login-title">
          ADMIN <span style={{ color: 'var(--red)' }}>CONSOLE</span>
        </h1>
        <p className="admin-login-sub">
          Owner-only access to manage personal portfolio projects, categories, uploaded screenshots, and profile details.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-field" style={{ marginBottom: '1rem' }}>
            <label htmlFor="admin-identifier">Email or Username</label>
            <input
              id="admin-identifier"
              type="text"
              autoComplete="username"
              placeholder="you@domain.com"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>

          <div className="form-field" style={{ marginBottom: '1.2rem' }}>
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter admin password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div className="form-feedback error" role="alert" style={{ marginBottom: '1rem' }}>
              <div className="form-feedback-head">
                <AlertCircle size={16} />
                <span>Authentication Error</span>
              </div>
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn-editorial btn-primary"
            style={{ width: '100%' }}
            disabled={loading}
          >
            {loading ? <Loader2 size={16} className="spin-icon" /> : <LogIn size={16} />}
            {loading ? 'Signing In...' : 'Sign In to Dashboard'}
          </button>
        </form>

        <div className="admin-login-foot">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--ink-muted)' }}>
            <Lock size={13} />
            <span>Initialize first admin via <code>npm run admin:create</code></span>
          </div>
          <Link to="/" className="admin-back-link">
            <ArrowLeft size={14} />
            Back to Portfolio
          </Link>
        </div>
      </div>
    </div>
  );
}

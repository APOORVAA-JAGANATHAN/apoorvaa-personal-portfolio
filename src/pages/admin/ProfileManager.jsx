import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Save } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export function ProfileManager() {
  const [form, setForm] = useState(null);
  const [interestsText, setInterestsText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    apiRequest('/api/admin/profile')
      .then((res) => {
        const p = res?.data;
        if (p) {
          setForm({
            full_name: p.full_name || 'Apoorvaa GJ',
            greeting_title: p.greeting_title || "Hello, I'm Apoorvaa.",
            designation: p.designation || 'Developer | Creative Technologist | Project Builder',
            education_summary: p.education_summary || '',
            bio_short: p.bio_short || '',
            bio_long: p.bio_long || '',
            public_email: p.public_email || '',
            location: p.location || 'Coimbatore, Tamil Nadu, India'
          });
          setInterestsText((p.interests || []).join(', '));
        }
      })
      .catch((err) => setError(err.message || 'Unable to load profile record.'))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const interests = interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await apiRequest('/api/admin/profile', {
        method: 'PUT',
        body: {
          ...form,
          interests: interests.length ? interests : ['Web Development', 'Creative Technology']
        }
      });
      setSuccess('Personal profile saved successfully.');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="admin-panel">
        <p style={{ color: 'var(--ink-muted)' }}>Loading personal profile...</p>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="admin-panel">
        <div className="form-feedback error">
          <span>{error || 'No profile row found in database. Run npm run db:seed first.'}</span>
        </div>
      </div>
    );
  }

  return (
    <form className="admin-panel" onSubmit={handleSubmit}>
      <div className="admin-panel-head">
        <div>
          <span className="kicker">
            <span className="kicker-dot" />
            Personal Information
          </span>
          <h2 className="admin-panel-title">PROFILE MANAGEMENT</h2>
        </div>
      </div>

      <div className="admin-form-grid">
        <div className="form-field">
          <label htmlFor="pf-name">Full Name</label>
          <input id="pf-name" name="full_name" value={form.full_name} onChange={handleChange} required />
        </div>
        <div className="form-field">
          <label htmlFor="pf-greeting">Greeting Title</label>
          <input id="pf-greeting" name="greeting_title" value={form.greeting_title} onChange={handleChange} required />
        </div>
        <div className="form-field span-2">
          <label htmlFor="pf-desig">Professional Title</label>
          <input
            id="pf-desig"
            name="designation"
            placeholder="Developer | Creative Technologist | Project Builder"
            value={form.designation}
            onChange={handleChange}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="pf-email">Personal Email (Displayed in Contact when set)</label>
          <input
            id="pf-email"
            name="public_email"
            type="email"
            placeholder="yourname@example.com"
            value={form.public_email}
            onChange={handleChange}
          />
        </div>
        <div className="form-field">
          <label htmlFor="pf-loc">Location</label>
          <input id="pf-loc" name="location" value={form.location} onChange={handleChange} />
        </div>
        <div className="form-field span-2">
          <label htmlFor="pf-edu">Education Summary</label>
          <input id="pf-edu" name="education_summary" value={form.education_summary} onChange={handleChange} required />
        </div>
        <div className="form-field span-2">
          <label htmlFor="pf-short">Short Introduction</label>
          <textarea id="pf-short" name="bio_short" rows={2} value={form.bio_short} onChange={handleChange} required />
        </div>
        <div className="form-field span-2">
          <label htmlFor="pf-long">About Me Bio</label>
          <textarea id="pf-long" name="bio_long" rows={4} value={form.bio_long} onChange={handleChange} required />
        </div>
        <div className="form-field span-2">
          <label htmlFor="pf-interests">Interests (comma-separated)</label>
          <input id="pf-interests" value={interestsText} onChange={(e) => setInterestsText(e.target.value)} />
        </div>
      </div>

      {error && (
        <div className="form-feedback error" role="alert">
          <div className="form-feedback-head"><AlertCircle size={15} /><span>{error}</span></div>
        </div>
      )}
      {success && (
        <div className="form-feedback success" role="status">
          <div className="form-feedback-head"><CheckCircle2 size={15} /><span>{success}</span></div>
        </div>
      )}

      <div className="form-submit-row">
        <span className="form-note">Stored securely in the MySQL <code>profile</code> table.</span>
        <button type="submit" className="btn-editorial btn-primary" disabled={saving}>
          {saving ? <Loader2 size={15} className="spin-icon" /> : <Save size={15} />}
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </div>
    </form>
  );
}

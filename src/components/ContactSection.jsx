import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Github,
  Linkedin,
  MapPin,
  Send
} from 'lucide-react';
import { PROFILE } from '../data/portfolioData';

const INITIAL_FORM = {
  name: '',
  email: '',
  subject: '',
  message: ''
};

export function ContactSection() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [status, setStatus] = useState({ type: 'idle', message: '' });
  const [copiedKey, setCopiedKey] = useState('');

  const externalEndpoint = (import.meta.env.VITE_CONTACT_ENDPOINT || '').trim();

  const handleCopy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // Clipboard unavailable in some restricted contexts
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    const trimmedSubject = form.subject.trim();
    const trimmedMessage = form.message.trim();

    if (trimmedName.length < 2) {
      setStatus({ type: 'error', message: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStatus({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    if (trimmedSubject.length < 3) {
      setStatus({ type: 'error', message: 'Please enter a subject (at least 3 characters).' });
      return;
    }
    if (trimmedMessage.length < 10) {
      setStatus({ type: 'error', message: 'Please write a message of at least 10 characters.' });
      return;
    }

    if (!externalEndpoint) {
      setStatus({
        type: 'error',
        message:
          'No form endpoint is configured yet for this static site. Please reach out via GitHub or LinkedIn, or set VITE_CONTACT_ENDPOINT (e.g., Formspree / Web3Forms) in your environment variables before deploying to Vercel.'
      });
      return;
    }

    setStatus({ type: 'submitting', message: 'Sending your message...' });
    try {
      const response = await fetch(externalEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          subject: trimmedSubject,
          message: trimmedMessage
        })
      });

      if (!response.ok) {
        throw new Error(`Submission failed with status ${response.status}.`);
      }

      setStatus({
        type: 'success',
        message: 'Thank you! Your message has been sent successfully.'
      });
      setForm(INITIAL_FORM);
    } catch (err) {
      setStatus({
        type: 'error',
        message: err?.message || 'Could not send message right now. Please try again later.'
      });
    }
  };

  return (
    <section id="contact" className="section-block contact-section">
      <div className="container">
        <div className="section-header-row">
          <div>
            <span className="kicker">
              <span className="kicker-dot pulse" />
              Get in Touch
            </span>
            <h2 className="section-title">
              LET&apos;S BUILD <span className="red-word">SOMETHING</span><br />
              <span className="serif-italic">together.</span>
            </h2>
          </div>
          <span className="section-index-giant" aria-hidden="true">06</span>
        </div>

        <div className="contact-grid">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
          >
            <p className="contact-lead">
              Open to software developer opportunities, creative technology projects, and thoughtful collaborations. Connect with me directly through GitHub, LinkedIn, or the message form.
            </p>

            <div className="channel-list">
              <div className="channel-item">
                <a
                  href={PROFILE.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="channel-left"
                >
                  <span className="channel-icon" aria-hidden="true">
                    <Github size={18} />
                  </span>
                  <span>
                    <span className="channel-label">GitHub</span>
                    <span className="channel-value" style={{ display: 'block' }}>
                      {PROFILE.githubHandle}
                    </span>
                  </span>
                </a>
                <button
                  type="button"
                  className="copy-mini-btn"
                  onClick={() => handleCopy('gh', PROFILE.githubHandle)}
                  aria-label="Copy GitHub username"
                >
                  {copiedKey === 'gh' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedKey === 'gh' ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="channel-item">
                <div className="channel-left">
                  <span className="channel-icon" aria-hidden="true">
                    <Linkedin size={18} />
                  </span>
                  <span>
                    <span className="channel-label">LinkedIn</span>
                    <span className="channel-value" style={{ display: 'block' }}>
                      {PROFILE.linkedinLabel}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  className="copy-mini-btn"
                  onClick={() => handleCopy('li', PROFILE.linkedinLabel)}
                  aria-label="Copy LinkedIn profile name"
                >
                  {copiedKey === 'li' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedKey === 'li' ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="channel-item">
                <div className="channel-left">
                  <span className="channel-icon" aria-hidden="true">
                    <MapPin size={18} />
                  </span>
                  <span>
                    <span className="channel-label">Location</span>
                    <span className="channel-value" style={{ display: 'block' }}>
                      {PROFILE.location}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="contact-form-card"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: 0.08 }}
          >
            <div className="contact-form-title">
              <span>MESSAGE FORM</span>
              <span style={{ color: 'var(--red)' }}>
                {externalEndpoint ? 'CONNECTED' : 'STATIC MODE'}
              </span>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="contact-name">Name *</label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    required
                    value={form.name}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="contact-email">Email *</label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    value={form.email}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-field full">
                  <label htmlFor="contact-subject">Subject *</label>
                  <input
                    id="contact-subject"
                    name="subject"
                    type="text"
                    placeholder="Role opportunity, collaboration, or message"
                    required
                    value={form.subject}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-field full">
                  <label htmlFor="contact-message">Message *</label>
                  <textarea
                    id="contact-message"
                    name="message"
                    placeholder="Write your message here..."
                    required
                    value={form.message}
                    onChange={handleChange}
                  />
                </div>
              </div>

              {status.type === 'success' && (
                <div className="form-feedback success" role="status">
                  <div className="form-feedback-head">
                    <CheckCircle2 size={17} />
                    <span>Message Sent</span>
                  </div>
                  <span>{status.message}</span>
                </div>
              )}

              {status.type === 'error' && (
                <div className="form-feedback error" role="alert">
                  <div className="form-feedback-head">
                    <AlertCircle size={17} />
                    <span>Unable to Send</span>
                  </div>
                  <span>{status.message}</span>
                </div>
              )}

              <div className="form-submit-row">
                <span className="form-note">
                  {externalEndpoint
                    ? 'Submits directly via configured endpoint.'
                    : 'Set VITE_CONTACT_ENDPOINT (Formspree/Web3Forms) for live email delivery.'}
                </span>
                <button
                  type="submit"
                  className="btn-editorial btn-primary"
                  disabled={status.type === 'submitting'}
                >
                  {status.type === 'submitting' ? 'Sending...' : 'Send Message'}
                  <Send size={15} />
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

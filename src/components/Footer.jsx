import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-inner">
          <div>
            <div className="footer-brand">
              APOORVAA <span>GJ.</span>
            </div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.7rem',
                letterSpacing: '0.1em',
                color: 'rgba(255,255,255,0.68)',
                marginTop: '0.35rem',
                textTransform: 'uppercase'
              }}
            >
              {PROFILE.titleLine}
            </div>
          </div>

          <div className="footer-links">
            <a href="/#about">About</a>
            <a href="/#skills">Skills</a>
            <a href="/#projects">Works</a>
            <a href="/#experience">Journey</a>
            <a href="/#certifications">Certifications</a>
            <a href="/#contact">Contact</a>
            {import.meta.env.DEV && (
              <Link to="/manage" style={{ color: '#ef3333' }}>Local Manager</Link>
            )}
          </div>

          <a
            href="#top"
            className="btn-editorial btn-ghost-dark"
            aria-label="Back to top"
            style={{ padding: '0.6rem 0.95rem' }}
          >
            Top
            <ArrowUp size={14} />
          </a>
        </div>

        <div className="footer-bottom">
          <span>&copy; {PROFILE.year} {PROFILE.name} &mdash; Personal Portfolio.</span>
          <span>{PROFILE.location}</span>
        </div>
      </div>
    </footer>
  );
}

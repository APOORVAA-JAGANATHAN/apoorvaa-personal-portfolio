import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Asterisk } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';

export function HeroSection() {
  return (
    <section id="top" className="hero-section">
      <div className="container">
        {/* Top Masthead Label Strip */}
        <motion.div
          className="hero-meta-strip"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <span className="kicker">
            <span className="kicker-dot pulse" />
            {PROFILE.topLabel}
          </span>
          <div className="hero-meta-right">
            <span>{PROFILE.location}</span>
            <span className="hero-year-tag">ED. {PROFILE.year}</span>
          </div>
        </motion.div>

        {/* Oversized Editorial PORTFOLIO Title */}
        <div className="hero-masthead">
          <div className="hero-title-wrap">
            <motion.h1
              className="hero-oversized-title"
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              PORTFOLIO<span className="hero-title-period">.</span>
            </motion.h1>

            {/* Decorative Spinning Editorial Stamp */}
            <div className="stamp-badge stamp-badge-hero" aria-hidden="true">
              <svg className="stamp-ring" viewBox="0 0 120 120">
                <defs>
                  <path
                    id="stampCircle"
                    d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
                  />
                </defs>
                <text
                  fill="#0f0f0f"
                  fontSize="9.2"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  letterSpacing="2.2"
                >
                  <textPath href="#stampCircle">
                    DEVELOPER • CREATIVE TECHNOLOGIST •
                  </textPath>
                </text>
              </svg>
              <div className="stamp-center">
                <Asterisk size={20} strokeWidth={2.6} />
              </div>
            </div>
          </div>

          <div className="hero-name-bar">
            <span className="hero-name-badge">{PROFILE.fullUpper}</span>
            <span className="hero-reg-marks">
              + PERSONAL PORTFOLIO &nbsp;&bull;&nbsp; ISSUE {PROFILE.year}
            </span>
          </div>
        </div>

        {/* Main Asymmetrical Hero Split */}
        <div className="hero-grid">
          {/* LEFT: Portrait inside Design-Software Selection Frame */}
          <motion.div
            className="hero-photo-col"
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="selection-frame-outer">
              <span className="sel-rotate-stem" aria-hidden="true" />
              <span className="sel-label-top" aria-hidden="true">APOORVAA_PORTRAIT.JPG</span>
              <div className="tape-strip hero-tape" aria-hidden="true" />

              <div className="selection-frame-box">
                {/* 8 Selection Corner & Edge Handles */}
                <span className="sel-handle tl" aria-hidden="true" />
                <span className="sel-handle tr" aria-hidden="true" />
                <span className="sel-handle bl" aria-hidden="true" />
                <span className="sel-handle br" aria-hidden="true" />
                <span className="sel-handle tm" aria-hidden="true" />
                <span className="sel-handle bm" aria-hidden="true" />
                <span className="sel-handle ml" aria-hidden="true" />
                <span className="sel-handle mr" aria-hidden="true" />

                <div className="hero-fullbody-stage hero-portrait-stage">
                  <img
                    src="/images/apoorvaa-portrait.jpg"
                    alt="Portrait of Apoorvaa GJ, Developer, Creative Technologist and Project Builder"
                    className="hero-frame-portrait-img"
                    fetchPriority="high"
                  />
                </div>

                <div className="hero-frame-caption">
                  <span><strong>FIG 01.</strong> {PROFILE.name}</span>
                  <span>Coimbatore, IN</span>
                </div>
              </div>

              <span className="sel-dimension-tag" aria-hidden="true">420 &times; 560 PX</span>
            </div>
          </motion.div>

          {/* RIGHT: Editorial Greeting, Title & Compact Skills */}
          <motion.div
            className="hero-info-col"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.65, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 className="hero-hello-heading">
              HELLO, I&apos;M<br />
              <span className="serif-accent">Apoorvaa.</span>
            </h2>

            <p className="hero-intro-text">
              &ldquo;{PROFILE.tagline}&rdquo;
            </p>

            {/* Professional Title Pillars */}
            <div className="hero-roles-grid hero-roles-three" aria-label="Professional title">
              {PROFILE.roles.map((role, idx) => (
                <div className="hero-role-cell" key={role}>
                  <span className="role-idx">0{idx + 1}</span>
                  <span>{role}</span>
                </div>
              ))}
            </div>

            {/* Compact Technical Skills Strip */}
            <div className="hero-skills-strip">
              <div className="hero-skills-label">CORE TOOLKIT //</div>
              <div className="hero-skills-pills">
                {PROFILE.heroCompactSkills.map((skill, idx) => (
                  <span
                    key={skill}
                    className={`tech-tag ${idx === 0 || idx === 1 ? 'tech-tag-dark' : ''}`}
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            {/* CTA Buttons */}
            <div className="hero-actions">
              <a href="#projects" className="btn-editorial btn-primary">
                View Personal Projects
                <ArrowDownRight size={16} />
              </a>
              <a href="#contact" className="btn-editorial btn-secondary">
                Get in Touch
                <ArrowUpRight size={16} />
              </a>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

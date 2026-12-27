import React from 'react';
import { motion } from 'framer-motion';
import { ABOUT_PARAGRAPHS, PROFILE } from '../data/portfolioData';

export function AboutSection() {
  return (
    <section id="about" className="section-block">
      <div className="container">
        <div className="section-header-row">
          <div>
            <span className="kicker">
              <span className="kicker-dot" />
              Personal Profile
            </span>
            <h2 className="section-title">
              A LITTLE <span className="serif-italic">about</span> ME
            </h2>
          </div>
          <span className="section-index-giant" aria-hidden="true">01</span>
        </div>

        <div className="about-spread">
          {/* Left Narrative Column */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6 }}
          >
            <blockquote className="about-pullquote">
              &ldquo;Building meaningful digital experiences through thoughtful code, creativity, and continuous learning.&rdquo;
            </blockquote>

            <div className="about-copy">
              {ABOUT_PARAGRAPHS.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            <div className="about-facts-row">
              <div className="about-fact-card">
                <div className="about-fact-label">Focus</div>
                <div className="about-fact-value">Web &amp; Software Development</div>
              </div>
              <div className="about-fact-card">
                <div className="about-fact-label">Education</div>
                <div className="about-fact-value">MCA Final Year · KGiSL IIM</div>
              </div>
              <div className="about-fact-card">
                <div className="about-fact-label">Base</div>
                <div className="about-fact-value">Coimbatore, Tamil Nadu</div>
              </div>
            </div>
          </motion.div>

          {/* Right Polaroid / Avatar Card */}
          <motion.div
            className="about-photo-stack"
            initial={{ opacity: 0, y: 28, rotate: 1 }}
            whileInView={{ opacity: 1, y: 0, rotate: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65, delay: 0.1 }}
          >
            <div className="about-photo-bg-plate" aria-hidden="true" />
            <div className="about-photo-frame">
              <div className="tape-strip about-tape" aria-hidden="true" />
              <img
                src="/images/apoorvaa-avatar-stylized.jpg"
                alt="Stylized 3D avatar portrait of Apoorvaa GJ"
                loading="lazy"
                decoding="async"
              />
              <div className="about-polaroid-caption">
                <span><strong>FIG 02.</strong> {PROFILE.name}</span>
                <span>DEVELOPER AVATAR</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

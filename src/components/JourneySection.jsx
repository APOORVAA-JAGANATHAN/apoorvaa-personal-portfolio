import React from 'react';
import { motion } from 'framer-motion';
import { Briefcase, GraduationCap } from 'lucide-react';
import { EXPERIENCE_EDUCATION } from '../data/portfolioData';
import { TornEdge } from './TornEdge';

const TYPE_ICONS = {
  EXPERIENCE: Briefcase,
  EDUCATION: GraduationCap
};

export function JourneySection() {
  return (
    <section id="experience" className="journey-wrapper">
      <TornEdge variant="top" topColor="#0f0f0f" />

      <div className="journey-section section-block">
        <div className="container">
          <div className="section-header-row">
            <div>
              <span className="kicker">
                <span className="kicker-dot" />
                Experience &bull; Education
              </span>
              <h2 className="section-title">
                THE <span className="red-word">JOURNEY</span>
              </h2>
            </div>
            <span className="section-index-giant" aria-hidden="true">04</span>
          </div>

          <div className="journey-list">
            {EXPERIENCE_EDUCATION.map((item, idx) => {
              const IconComp = TYPE_ICONS[item.type] || Briefcase;
              const isHighlight = item.accent === 'red';
              return (
                <motion.div
                  key={`${item.role}-${idx}`}
                  className={`journey-row ${isHighlight ? 'is-highlight' : ''}`}
                  initial={{ opacity: 0, x: -18 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.48, delay: idx * 0.06 }}
                >
                  <div>
                    <span className="journey-type-pill">
                      <IconComp size={13} />
                      {item.type}
                    </span>
                  </div>

                  <div>
                    <h3 className="journey-role">{item.role}</h3>
                    <div className="journey-org">{item.org}</div>
                    <p className="journey-summary">{item.summary}</p>
                  </div>

                  <div className="journey-period">{item.period}</div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      <TornEdge variant="bottom" topColor="#0f0f0f" bottomColor="#f6f6f3" />
    </section>
  );
}

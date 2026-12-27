import React from 'react';
import { motion } from 'framer-motion';
import {
  Atom,
  Braces,
  Cloud,
  Code2,
  Cpu,
  Database,
  FileText,
  GitBranch,
  Globe,
  Layers,
  Palette,
  PenTool,
  Route,
  Server,
  Shield,
  Smartphone,
  Sparkles,
  Table,
  Terminal,
  Wrench
} from 'lucide-react';
import skillsData from '../data/skills.json';

const ICON_MAP = {
  Code2,
  Palette,
  Braces,
  Atom,
  Server,
  Route,
  Database,
  PenTool,
  Smartphone,
  Cpu,
  FileText,
  Table,
  Layers,
  GitBranch,
  Terminal,
  Cloud,
  Shield,
  Sparkles,
  Wrench,
  Globe
};

export function SkillsSection() {
  const skillGroups = (Array.isArray(skillsData) ? skillsData : []).filter(
    (group) => Array.isArray(group.skills) && group.skills.length > 0
  );

  return (
    <section id="skills" className="section-block skills-section">
      <div className="container">
        <div className="section-header-row">
          <div>
            <span className="kicker">
              <span className="kicker-dot" />
              Technical &amp; Creative Stack
            </span>
            <h2 className="section-title">
              CORE <span className="red-word">SKILLS</span>
            </h2>
          </div>
          <span className="section-index-giant" aria-hidden="true">02</span>
        </div>

        <div className="skills-board">
          {skillGroups.map((group, gIdx) => {
            const isWide = group.title === 'Other' || group.title === 'Frontend';
            const isSingle = group.skills.length === 1;
            const displayIndex = group.index || String(gIdx + 1).padStart(2, '0');
            return (
              <motion.div
                key={group.id || group.title}
                className={`skill-group-card ${isWide ? 'span-wide' : ''} ${isSingle ? 'is-single' : ''}`}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.38, delay: gIdx * 0.05 }}
              >
                <div className="skill-group-head">
                  <div className="skill-group-title-wrap">
                    <span className="skill-group-idx">{displayIndex}</span>
                    <h3 className="skill-group-title">{group.title}</h3>
                  </div>
                  {group.subtitle && <span className="skill-group-sub">{group.subtitle}</span>}
                </div>

                <div className="skill-tiles-grid">
                  {group.skills.map((skill) => {
                    const IconComp = ICON_MAP[skill.icon] || Code2;
                    return (
                      <div className="skill-tile" key={skill.id || skill.name}>
                        <div className="skill-tile-top">
                          <span className="skill-icon-box" aria-hidden="true">
                            <IconComp size={19} strokeWidth={2} />
                          </span>
                          <span className="skill-code">{skill.code}</span>
                        </div>
                        <div className="skill-name">{skill.name}</div>
                        {skill.note && <div className="skill-note">{skill.note}</div>}
                        {skill.proficiency && (
                          <span className="skill-proficiency">{skill.proficiency}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

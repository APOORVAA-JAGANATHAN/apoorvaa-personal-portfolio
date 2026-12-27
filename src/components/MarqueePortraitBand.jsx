import React from 'react';
import { motion } from 'framer-motion';
import { MARQUEE_WORDS, PROFILE } from '../data/portfolioData';
import { TornEdge } from './TornEdge';

function MarqueeRow({ words, className, layerClass }) {
  // Duplicate array twice inside one track so translateX(-50%) loops seamlessly with zero jump
  const doubled = [...words, ...words];

  return (
    <div className={`marquee-track-outer ${layerClass}`} aria-hidden="true">
      <div className={`marquee-track ${className}`}>
        {doubled.map((word, idx) => (
          <span className="marquee-word" key={`${word}-${idx}`}>
            <span>{word}</span>
            <span className="marquee-sep" />
          </span>
        ))}
      </div>
    </div>
  );
}

export function MarqueePortraitBand() {
  const rowTwoWords = [...MARQUEE_WORDS.slice(2), ...MARQUEE_WORDS.slice(0, 2)];
  const rowThreeWords = [...MARQUEE_WORDS].reverse();

  return (
    <section
      className="torn-band-section"
      aria-label="Featured Portrait and Roles Marquee"
    >
      <TornEdge variant="top" topColor="#0f0f0f" />

      <div className="torn-band-body">
        <span className="band-corner-tag band-corner-tl">
          // PERSONAL PORTFOLIO
        </span>

        {/* Infinite Multi-Layer Automated Background Typography (behind portrait) */}
        <div className="marquee-backdrop">
          <MarqueeRow
            words={MARQUEE_WORDS}
            className="marquee-left-fast"
            layerClass="marquee-layer-1"
          />
          <MarqueeRow
            words={rowTwoWords}
            className="marquee-right-mid"
            layerClass="marquee-layer-2"
          />
          <MarqueeRow
            words={rowThreeWords}
            className="marquee-left-slow"
            layerClass="marquee-layer-3"
          />
        </div>

        {/* Dramatic Overlapping Portrait with Red Die-Cut Outline */}
        <motion.div
          className="band-portrait-anchor"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="band-portrait-backdrop-shape" aria-hidden="true" />
          <img
            src="/images/apoorvaa-fullbody-cutout.png"
            alt="Portrait cutout of Apoorvaa GJ framed against bold animated typography"
            className="band-portrait-img"
            width={896}
            height={1200}
            loading="lazy"
            decoding="async"
          />
        </motion.div>

        <span className="band-corner-tag band-corner-br">
          EST. {PROFILE.year} — COIMBATORE
        </span>
      </div>

      <TornEdge variant="bottom" topColor="#0f0f0f" bottomColor="#f6f6f3" />
    </section>
  );
}

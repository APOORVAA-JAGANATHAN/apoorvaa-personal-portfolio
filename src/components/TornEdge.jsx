import React from 'react';

/**
 * Organic torn-paper SVG divider transitioning between paper (#f6f6f3) and ink (#0f0f0f).
 */
export function TornEdge({ variant = 'top', bottomColor = '#f6f6f3', topColor = '#0f0f0f' }) {
  if (variant === 'top') {
    return (
      <div className="torn-edge torn-edge-top" aria-hidden="true">
        <svg viewBox="0 0 1440 72" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
          {/* Subtle paper fiber shadow edge */}
          <path
            d="M0,48 L36,42 L74,52 L116,38 L158,47 L204,28 L244,44 L288,33 L334,49 L378,24 L426,39 L472,29 L518,46 L562,21 L608,38 L652,25 L698,44 L742,19 L788,37 L832,27 L878,46 L922,22 L970,39 L1018,28 L1062,48 L1106,26 L1154,43 L1198,29 L1244,47 L1292,31 L1336,45 L1384,33 L1440,46 L1440,72 L0,72 Z"
            fill="rgba(217,35,35,0.28)"
            transform="translate(0, -3)"
          />
          <path
            d="M0,50 L36,44 L74,54 L116,40 L158,49 L204,31 L244,46 L288,36 L334,51 L378,27 L426,42 L472,32 L518,48 L562,24 L608,41 L652,28 L698,46 L742,22 L788,40 L832,30 L878,48 L922,25 L970,42 L1018,31 L1062,50 L1106,29 L1154,46 L1198,32 L1244,50 L1292,34 L1336,48 L1384,36 L1440,48 L1440,72 L0,72 Z"
            fill={topColor}
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="torn-edge torn-edge-bottom" aria-hidden="true">
      <svg viewBox="0 0 1440 72" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M0,0 L1440,0 L1440,26 L1392,40 L1344,24 L1296,44 L1250,27 L1202,46 L1156,28 L1110,48 L1064,30 L1016,45 L970,22 L922,42 L876,26 L828,49 L782,25 L736,44 L690,22 L644,46 L598,28 L552,48 L506,24 L458,45 L412,29 L366,47 L318,26 L272,46 L224,30 L178,48 L132,27 L84,44 L38,26 L0,40 Z"
          fill={topColor}
        />
        <path
          d="M0,40 L38,26 L84,44 L132,27 L178,48 L224,30 L272,46 L318,26 L366,47 L412,29 L458,45 L506,24 L552,48 L598,28 L644,46 L690,22 L736,44 L782,25 L828,49 L876,26 L922,42 L970,22 L1016,45 L1064,30 L1110,48 L1156,28 L1202,46 L1250,27 L1296,44 L1344,24 L1392,40 L1440,26 L1440,72 L0,72 Z"
          fill={bottomColor}
        />
      </svg>
    </div>
  );
}

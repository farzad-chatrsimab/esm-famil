import React, { useEffect, useRef, useState } from 'react';

/**
 * Animated retro 8-bit cabinet backdrop with twinkling pixel stars,
 * drifting pixel clouds, and a deep arcade skyline horizon (zero grid lines).
 */
export const ArcadeStageBackdrop: React.FC = () => {
  const stars = [
    { x: '7%', y: '11%', s: 4, d: '0s', c: '#f4b41b' },
    { x: '18%', y: '24%', s: 3, d: '0.7s', c: '#fdf6e3' },
    { x: '31%', y: '9%', s: 4, d: '1.3s', c: '#57c7b9' },
    { x: '46%', y: '18%', s: 3, d: '0.4s', c: '#fdf6e3' },
    { x: '62%', y: '10%', s: 4, d: '1.1s', c: '#f4b41b' },
    { x: '76%', y: '22%', s: 3, d: '1.8s', c: '#ff9fa7' },
    { x: '89%', y: '12%', s: 4, d: '0.9s', c: '#fdf6e3' },
    { x: '94%', y: '34%', s: 3, d: '1.5s', c: '#f4b41b' },
    { x: '12%', y: '48%', s: 3, d: '2.1s', c: '#57c7b9' },
    { x: '84%', y: '56%', s: 4, d: '0.3s', c: '#fdf6e3' },
    { x: '25%', y: '68%', s: 3, d: '1.6s', c: '#f4b41b' },
    { x: '69%', y: '72%', s: 3, d: '0.6s', c: '#57c7b9' },
  ];

  return (
    <div className="arcade-backdrop" aria-hidden="true">
      {stars.map((st, idx) => (
        <span
          key={idx}
          className="pixel-star"
          style={{
            left: st.x,
            top: st.y,
            width: st.s,
            height: st.s,
            backgroundColor: st.c,
            animationDelay: st.d,
          }}
        />
      ))}

      {/* Drifting 8-bit pixel clouds */}
      <svg
        className="pixel-cloud pixel-cloud-1"
        viewBox="0 0 24 10"
        shapeRendering="crispEdges"
      >
        <rect x="6" y="1" width="8" height="3" fill="#2d3e66" />
        <rect x="3" y="3" width="16" height="4" fill="#2d3e66" />
        <rect x="1" y="5" width="22" height="4" fill="#233256" />
        <rect x="7" y="2" width="6" height="1" fill="#3a4f80" />
      </svg>

      <svg
        className="pixel-cloud pixel-cloud-2"
        viewBox="0 0 24 10"
        shapeRendering="crispEdges"
      >
        <rect x="7" y="2" width="9" height="3" fill="#253459" />
        <rect x="2" y="4" width="19" height="4" fill="#253459" />
        <rect x="5" y="7" width="14" height="2" fill="#1c2947" />
      </svg>

      <svg
        className="pixel-cloud pixel-cloud-3"
        viewBox="0 0 24 10"
        shapeRendering="crispEdges"
      >
        <rect x="5" y="1" width="7" height="3" fill="#293860" />
        <rect x="11" y="2" width="7" height="3" fill="#293860" />
        <rect x="2" y="4" width="20" height="4" fill="#212e4f" />
      </svg>

      {/* Stepped pixel skyline horizon anchoring the cabinet floor */}
      <div className="pixel-skyline" />
    </div>
  );
};

interface MarqueeBulbStripProps {
  count?: number;
  mode?: 'normal' | 'fast' | 'alarm';
}

/**
 * Animated chasing arcade marquee lightbulbs along cabinet frames.
 */
export const MarqueeBulbStrip: React.FC<MarqueeBulbStripProps> = ({
  count = 16,
  mode = 'normal',
}) => {
  const palette =
    mode === 'alarm'
      ? ['#e63946', '#f4b41b']
      : ['#f4b41b', '#e63946', '#2a9d8f', '#5b86ea'];

  return (
    <div
      className={`marquee-bulbs marquee-bulbs-${mode}`}
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className={`marquee-bulb ${i % 2 === 0 ? 'bulb-even' : 'bulb-odd'}`}
          style={{
            backgroundColor: palette[i % palette.length],
          }}
        />
      ))}
    </div>
  );
};

interface PixelConfettiBurstProps {
  triggerKey: number | string;
  count?: number;
  continuous?: boolean;
}

const CONFETTI_COLORS = ['#f4b41b', '#e63946', '#2a9d8f', '#2b59c3', '#e76f51', '#fdf6e3'];

/**
 * Pure-CSS stepped 8-bit pixel confetti burst triggered on wins, letter lock, and +15 sole answers.
 */
export const PixelConfettiBurst: React.FC<PixelConfettiBurstProps> = ({
  triggerKey,
  count = 28,
  continuous = false,
}) => {
  const [visible, setVisible] = useState(Boolean(triggerKey));

  useEffect(() => {
    if (!triggerKey) return;
    setVisible(true);
    if (continuous) return;
    const t = window.setTimeout(() => setVisible(false), 1700);
    return () => window.clearTimeout(t);
  }, [triggerKey, continuous]);

  if (!visible) return null;

  return (
    <div
      key={String(triggerKey)}
      className={`pixel-confetti-layer ${continuous ? 'continuous' : ''}`}
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => {
        const left = ((i * 37) % 94) + 3;
        const dx = (((i * 29) % 160) - 80);
        const delayMs = continuous ? (i * 140) % 2400 : (i * 22) % 260;
        const size = i % 3 === 0 ? 10 : i % 2 === 0 ? 8 : 6;
        const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        return (
          <span
            key={i}
            className="pixel-confetti-piece"
            style={{
              left: `${left}%`,
              width: size,
              height: i % 4 === 0 ? size * 1.5 : size,
              backgroundColor: color,
              animationDelay: `${delayMs}ms`,
              ['--confetti-dx' as string]: `${dx}px`,
            }}
          />
        );
      })}
    </div>
  );
};

/**
 * Animated 8-bit pixel firework bursts for the Victory Podium.
 */
export const PixelFireworks: React.FC = () => (
  <div className="pixel-fireworks" aria-hidden="true">
    {[
      { left: '14%', top: '18%', delay: '0s', color: '#f4b41b' },
      { left: '84%', top: '20%', delay: '0.6s', color: '#2a9d8f' },
      { left: '50%', top: '10%', delay: '1.1s', color: '#e63946' },
      { left: '26%', top: '34%', delay: '1.6s', color: '#5b86ea' },
      { left: '74%', top: '36%', delay: '0.3s', color: '#e76f51' },
    ].map((fw, idx) => (
      <div
        key={idx}
        className="firework-ring"
        style={{
          left: fw.left,
          top: fw.top,
          animationDelay: fw.delay,
          ['--fw-color' as string]: fw.color,
        }}
      >
        <span className="fw-spark fw-n" />
        <span className="fw-spark fw-ne" />
        <span className="fw-spark fw-e" />
        <span className="fw-spark fw-se" />
        <span className="fw-spark fw-s" />
        <span className="fw-spark fw-sw" />
        <span className="fw-spark fw-w" />
        <span className="fw-spark fw-nw" />
      </div>
    ))}
  </div>
);

/**
 * Animated 8-bit wooden gavel that swings back and slams down with pixel impact sparks.
 */
export const AnimatedGavel: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <div className="gavel-slam-wrap" style={{ width: size, height: size }} aria-hidden="true">
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="gavel-slam-svg"
    >
      {/* Impact sparks */}
      <rect className="gavel-spark" x="1" y="10" width="2" height="1" fill="#f4b41b" />
      <rect className="gavel-spark" x="13" y="10" width="2" height="1" fill="#f4b41b" />
      <rect className="gavel-spark" x="3" y="8" width="1" height="2" fill="#fdf6e3" />
      {/* Gavel head & handle */}
      <g className="gavel-hammer">
        <rect x="4" y="2" width="7" height="4" fill="#f4b41b" />
        <rect x="3" y="2" width="1" height="4" fill="#141926" />
        <rect x="11" y="2" width="1" height="4" fill="#141926" />
        <rect x="5" y="3" width="4" height="1" fill="#ffe694" />
        <rect x="6" y="6" width="3" height="6" fill="#b45309" />
        <rect x="7" y="6" width="1" height="6" fill="#d97706" />
      </g>
      {/* Sound block */}
      <rect x="2" y="13" width="12" height="3" fill="#141926" />
      <rect x="3" y="13" width="10" height="1" fill="#475569" />
    </svg>
  </div>
);

interface AnimatedCounterProps {
  value: number;
  durationMs?: number;
  suffix?: string;
}

/**
 * Stepped 8-bit score odometer counter that smoothly ticks up to target score.
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  durationMs = 680,
  suffix = '',
}) => {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    const startVal = fromRef.current;
    if (startVal === value) {
      setDisplay(value);
      return;
    }

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Stepped ease-out curve for crisp arcade odometer feel
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (value - startVal) * eased);
      setDisplay(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      fromRef.current = value;
    };
  }, [value, durationMs]);

  return (
    <>
      {display}
      {suffix}
    </>
  );
};

import { useId } from 'react';
import type { TierKey } from '../../lib/progress';

/**
 * The emblem of a level tier.
 *
 * Drawn rather than borrowed: each tier is an object from the app's own sky,
 * growing more elaborate as the level climbs — a spark, an ember, a comet with
 * a tail, a star, a nova burst, a pulsar's beams, a nebula's cloud, a whole
 * spiral galaxy. The motion is slow and ambient, and stops entirely under
 * reduced motion.
 */
export function TierGlyph({ tier, size = 40, animate = true }: { tier: TierKey; size?: number; animate?: boolean }) {
  const raw = useId();
  const id = raw.replace(/[^a-zA-Z0-9]/g, '');
  const glow = `${id}-glow`;
  const core = `${id}-core`;

  const palette: Record<TierKey, [string, string, string]> = {
    spark: ['#fff7c2', '#ffc46b', '#ff8a3d'],
    ember: ['#ffe0b3', '#ff8a3d', '#e2451e'],
    comet: ['#e0fbff', '#7ce7ff', '#3a8bff'],
    star: ['#ffffff', '#ffe066', '#ffb020'],
    nova: ['#ffffff', '#ff9ef5', '#a64dff'],
    pulsar: ['#e8f4ff', '#7cc8ff', '#4b5bff'],
    nebula: ['#ffe8fb', '#c98bff', '#5b3fd6'],
    galaxy: ['#ffffff', '#a68bff', '#2b1f8f'],
  };
  const [light, mid, deep] = palette[tier];

  return (
    <svg
      className={`tier-glyph tier-glyph--${tier} ${animate ? 'is-animated' : ''}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden
    >
      <defs>
        <radialGradient id={glow} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={mid} stopOpacity="0.55" />
          <stop offset="100%" stopColor={deep} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={core} cx="40%" cy="38%" r="60%">
          <stop offset="0%" stopColor={light} />
          <stop offset="55%" stopColor={mid} />
          <stop offset="100%" stopColor={deep} />
        </radialGradient>
      </defs>

      <circle cx="32" cy="32" r="30" fill={`url(#${glow})`} className="tier-glyph__halo" />

      {tier === 'spark' && (
        <g className="tier-glyph__spin">
          <path d="M32 14 L35 29 L50 32 L35 35 L32 50 L29 35 L14 32 L29 29 Z" fill={`url(#${core})`} />
        </g>
      )}

      {tier === 'ember' && (
        <g>
          <path
            className="tier-glyph__flicker"
            d="M32 12 C40 22 46 28 44 38 C42 47 36 52 32 52 C26 52 20 46 20 38 C20 30 26 28 28 20 C30 26 34 26 32 12 Z"
            fill={`url(#${core})`}
          />
          <circle cx="32" cy="40" r="5" fill={light} opacity="0.85" />
        </g>
      )}

      {tier === 'comet' && (
        <g>
          <path d="M10 50 Q26 40 38 30" stroke={mid} strokeWidth="6" strokeLinecap="round" opacity="0.35" fill="none" />
          <path d="M14 52 Q28 42 39 32" stroke={light} strokeWidth="2.5" strokeLinecap="round" opacity="0.7" fill="none" />
          <circle className="tier-glyph__pulse" cx="42" cy="26" r="10" fill={`url(#${core})`} />
        </g>
      )}

      {tier === 'star' && (
        <g className="tier-glyph__spin">
          <path
            d="M32 8 L37.6 24.3 L54.8 24.6 L41 35 L46 51.6 L32 41.8 L18 51.6 L23 35 L9.2 24.6 L26.4 24.3 Z"
            fill={`url(#${core})`}
          />
        </g>
      )}

      {tier === 'nova' && (
        <g>
          <g className="tier-glyph__spin" opacity="0.9">
            {Array.from({ length: 12 }, (_, i) => (
              <line
                key={i}
                x1="32"
                y1="32"
                x2={32 + Math.cos((i / 12) * Math.PI * 2) * (i % 2 ? 22 : 28)}
                y2={32 + Math.sin((i / 12) * Math.PI * 2) * (i % 2 ? 22 : 28)}
                stroke={i % 2 ? mid : light}
                strokeWidth={i % 2 ? 1.5 : 2.5}
                strokeLinecap="round"
              />
            ))}
          </g>
          <circle className="tier-glyph__pulse" cx="32" cy="32" r="10" fill={`url(#${core})`} />
        </g>
      )}

      {tier === 'pulsar' && (
        <g>
          <g className="tier-glyph__spin">
            <path d="M32 32 L20 4 L44 4 Z" fill={mid} opacity="0.45" />
            <path d="M32 32 L20 60 L44 60 Z" fill={mid} opacity="0.45" />
          </g>
          <circle cx="32" cy="32" r="9" fill={`url(#${core})`} />
          <circle className="tier-glyph__ring" cx="32" cy="32" r="15" fill="none" stroke={light} strokeWidth="1.5" />
        </g>
      )}

      {tier === 'nebula' && (
        <g>
          <g className="tier-glyph__drift">
            <circle cx="24" cy="28" r="14" fill={mid} opacity="0.4" />
            <circle cx="40" cy="26" r="12" fill={deep} opacity="0.5" />
            <circle cx="34" cy="40" r="13" fill={mid} opacity="0.35" />
          </g>
          <circle cx="31" cy="31" r="6" fill={`url(#${core})`} />
          <circle cx="44" cy="40" r="1.6" fill={light} />
          <circle cx="20" cy="40" r="1.2" fill={light} />
          <circle cx="40" cy="18" r="1" fill={light} />
        </g>
      )}

      {tier === 'galaxy' && (
        <g>
          <g className="tier-glyph__spin-slow">
            {[0, 1].map((arm) => (
              <path
                key={arm}
                d="M32 32 C 40 24, 52 26, 54 36 C 56 46, 44 54, 34 50"
                transform={`rotate(${arm * 180} 32 32)`}
                stroke={arm ? mid : light}
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
                opacity="0.85"
              />
            ))}
          </g>
          <circle cx="32" cy="32" r="7" fill={`url(#${core})`} />
        </g>
      )}
    </svg>
  );
}

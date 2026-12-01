import { useId } from 'react';
import type { BossKey } from '../../lib/boss';

/**
 * The six bosses, drawn in SVG. Each is built from a few shapes so it reads
 * at 40px on the trophy shelf and at 120px on Today, and each has parts the
 * stylesheet can move: a body that bobs, eyes that blink, and one extra
 * that is its own — sleepy z's, swaying tentacles, drifting wisps.
 *
 * `state` drives the reactions: "hit" shakes and flashes it, "defeated"
 * knocks it over and crosses its eyes out.
 */
export function BossArt({ boss, size = 120, state = 'idle' }: { boss: BossKey; size?: number; state?: 'idle' | 'hit' | 'defeated' }) {
  const uid = useId().replace(/:/g, '');
  const g = (name: string) => `${uid}-${name}`;
  return (
    <svg
      className={`boss-art boss-art--${boss} is-${state}`}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden
    >
      <defs>
        <radialGradient id={g('glow')} cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="var(--boss-a)" stopOpacity="0.45" />
          <stop offset="100%" stopColor="var(--boss-a)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('skin')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--boss-a)" />
          <stop offset="100%" stopColor="var(--boss-b)" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="108" rx="34" ry="6" className="boss-art__shadow" />
      <circle cx="60" cy="60" r="56" fill={`url(#${g('glow')})`} />
      <g className="boss-art__body">{BODIES[boss](`url(#${g('skin')})`)}</g>
      {state === 'defeated' && <Knocked boss={boss} />}
    </svg>
  );
}

const Eye = ({ cx, cy, r = 5 }: { cx: number; cy: number; r?: number }) => (
  <g className="boss-art__eye" style={{ transformOrigin: `${cx}px ${cy}px` }}>
    <circle cx={cx} cy={cy} r={r} fill="#fff" />
    <circle cx={cx + r * 0.2} cy={cy + r * 0.15} r={r * 0.5} fill="#14112a" />
  </g>
);

const BODIES: Record<BossKey, (skin: string) => React.ReactNode> = {
  // Three heads, all asleep; the z's drift up from the middle one.
  snoozeHydra: (skin) => (
    <>
      <path d="M34 96 C34 74 86 74 86 96 Z" fill={skin} />
      <path d="M48 82 C40 66 30 58 32 44" className="boss-art__neck" stroke={skin} />
      <path d="M60 80 C60 62 60 50 60 34" className="boss-art__neck" stroke={skin} />
      <path d="M72 82 C80 66 90 58 88 44" className="boss-art__neck" stroke={skin} />
      {[[32, 40, 12], [60, 28, 14], [88, 40, 12]].map(([cx, cy, r]) => (
        <g key={cx}>
          <circle cx={cx} cy={cy} r={r} fill={skin} />
          <path d={`M${cx - r * 0.55} ${cy} q${r * 0.2} ${r * 0.25} ${r * 0.4} 0`} className="boss-art__lid" />
          <path d={`M${cx + r * 0.15} ${cy} q${r * 0.2} ${r * 0.25} ${r * 0.4} 0`} className="boss-art__lid" />
        </g>
      ))}
      <g className="boss-art__extra">
        <text x="74" y="16" className="boss-art__z">z</text>
        <text x="82" y="8" className="boss-art__z boss-art__z--2">z</text>
      </g>
    </>
  ),
  // Stacked boxes of things put off, with two embers for eyes.
  clutterGolem: (skin) => (
    <>
      <rect x="30" y="50" width="60" height="50" rx="8" fill={skin} />
      <rect x="40" y="24" width="40" height="30" rx="7" fill={skin} />
      <rect x="16" y="56" width="16" height="34" rx="6" fill={skin} />
      <rect x="88" y="56" width="16" height="34" rx="6" fill={skin} />
      <path d="M44 66 l8 6 l-4 8 M74 60 l-6 10 l6 6" className="boss-art__crack" />
      <g className="boss-art__eye" style={{ transformOrigin: '60px 38px' }}>
        <rect x="47" y="34" width="9" height="7" rx="2" fill="#ffb347" />
        <rect x="64" y="34" width="9" height="7" rx="2" fill="#ffb347" />
      </g>
      <g className="boss-art__extra">
        <rect x="38" y="12" width="16" height="13" rx="2" fill="#c99a5b" transform="rotate(-12 46 18)" />
        <rect x="58" y="8" width="20" height="16" rx="2" fill="#d9ad6c" transform="rotate(9 68 16)" />
        <path d="M60 12 h16 M68 8 v16" stroke="#9c7440" strokeWidth="1.5" transform="rotate(9 68 16)" />
      </g>
    </>
  ),
  // A ghost with an hourglass for a heart.
  deadlineWraith: (skin) => (
    <>
      <path
        d="M30 98 L30 50 C30 24 90 24 90 50 L90 98 L80 90 L70 98 L60 90 L50 98 L40 90 Z"
        fill={skin}
        className="boss-art__cloak"
      />
      <g className="boss-art__eye" style={{ transformOrigin: '60px 48px' }}>
        <ellipse cx="49" cy="48" rx="6" ry="8" fill="#0c1a22" />
        <ellipse cx="71" cy="48" rx="6" ry="8" fill="#0c1a22" />
        <circle cx="50" cy="46" r="1.8" fill="#bffcf2" />
        <circle cx="72" cy="46" r="1.8" fill="#bffcf2" />
      </g>
      <path d="M52 64 h16 l-8 10 l8 10 h-16 l8 -10 Z" fill="#0c1a22" opacity="0.75" />
      <path d="M56 80 h8 l-4 -4 Z" fill="#ffd36b" className="boss-art__sand" />
      <g className="boss-art__extra">
        <path d="M24 60 q-10 -6 -6 -16" className="boss-art__wisp" />
        <path d="M96 60 q10 -6 6 -16" className="boss-art__wisp" />
      </g>
    </>
  ),
  // Big eyes, many arms, and two of them holding letters.
  inboxKraken: (skin) => (
    <>
      <g className="boss-art__extra">
        {[-50, -30, -10, 10, 30, 50].map((dx, i) => (
          <path
            key={dx}
            d={`M${60 + dx * 0.4} 66 C${60 + dx * 0.8} 84 ${60 + dx} 88 ${60 + dx * 1.1} 104`}
            className="boss-art__tentacle"
            stroke={skin}
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </g>
      <circle cx="60" cy="46" r="30" fill={skin} />
      <Eye cx={48} cy={46} r={8} />
      <Eye cx={72} cy={46} r={8} />
      <path d="M52 62 q8 5 16 0" className="boss-art__mouth" />
      <g>
        <rect x="10" y="88" width="20" height="14" rx="2" fill="#f4f1ff" />
        <path d="M10 88 l10 8 l10 -8" stroke="#8a86b8" strokeWidth="1.5" fill="none" />
        <rect x="90" y="84" width="20" height="14" rx="2" fill="#f4f1ff" />
        <path d="M90 84 l10 8 l10 -8" stroke="#8a86b8" strokeWidth="1.5" fill="none" />
      </g>
    </>
  ),
  // A cloud that cannot decide, with question marks for eyes.
  fogOfMaybe: (skin) => (
    <>
      <g fill={skin}>
        <circle cx="40" cy="66" r="22" />
        <circle cx="62" cy="52" r="26" />
        <circle cx="84" cy="68" r="20" />
        <rect x="26" y="66" width="72" height="28" rx="14" />
      </g>
      <g className="boss-art__eye" style={{ transformOrigin: '60px 62px' }}>
        <text x="46" y="70" className="boss-art__q">?</text>
        <text x="66" y="70" className="boss-art__q">?</text>
      </g>
      <path d="M50 82 q5 -4 10 0 q5 4 10 0" className="boss-art__mouth" />
      <g className="boss-art__extra">
        <circle cx="18" cy="40" r="6" className="boss-art__puff" />
        <circle cx="104" cy="36" r="5" className="boss-art__puff" />
      </g>
    </>
  ),
  // A dragon guarding a calendar that only says "someday".
  somedayDragon: (skin) => (
    <>
      <path d="M22 70 L8 44 L34 58 Z" fill={skin} className="boss-art__wing" />
      <path d="M98 70 L112 44 L86 58 Z" fill={skin} className="boss-art__wing" />
      <path d="M30 100 C26 70 40 46 60 46 C80 46 94 70 90 100 Z" fill={skin} />
      <path d="M40 30 L46 12 L52 28 Z M68 28 L74 12 L80 30 Z" fill="var(--boss-b)" />
      <ellipse cx="60" cy="40" rx="24" ry="18" fill={skin} />
      <g className="boss-art__eye" style={{ transformOrigin: '60px 38px' }}>
        <ellipse cx="50" cy="38" rx="5" ry="6" fill="#ffe27a" />
        <ellipse cx="70" cy="38" rx="5" ry="6" fill="#ffe27a" />
        <rect x="49" y="33" width="2" height="10" rx="1" fill="#2a0c06" />
        <rect x="69" y="33" width="2" height="10" rx="1" fill="#2a0c06" />
      </g>
      <circle cx="54" cy="50" r="1.6" fill="#2a0c06" />
      <circle cx="66" cy="50" r="1.6" fill="#2a0c06" />
      <g transform="translate(46 70)">
        <rect width="28" height="24" rx="3" fill="#fff6ea" />
        <rect width="28" height="7" rx="3" fill="#e2451e" />
        <path d="M6 13 h16 M6 18 h10" stroke="#c9b8a8" strokeWidth="2" />
      </g>
      <g className="boss-art__extra">
        <circle cx="40" cy="18" r="3" className="boss-art__smoke" />
        <circle cx="80" cy="16" r="4" className="boss-art__smoke boss-art__smoke--2" />
      </g>
    </>
  ),
};

/** Crossed-out eyes, drawn over whatever the boss's eyes were. */
function Knocked({ boss }: { boss: BossKey }) {
  const eyes: Record<BossKey, Array<[number, number]>> = {
    snoozeHydra: [[56, 28], [64, 28]],
    clutterGolem: [[51, 37], [69, 37]],
    deadlineWraith: [[49, 48], [71, 48]],
    inboxKraken: [[48, 46], [72, 46]],
    fogOfMaybe: [[51, 64], [71, 64]],
    somedayDragon: [[50, 38], [70, 38]],
  };
  return (
    <g className="boss-art__knocked">
      {eyes[boss].map(([x, y]) => (
        <path key={x} d={`M${x - 4} ${y - 4} l8 8 M${x + 4} ${y - 4} l-8 8`} />
      ))}
    </g>
  );
}

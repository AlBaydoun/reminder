import { useId } from 'react';

/**
 * Small drawings for screens with nothing on them yet.
 *
 * An empty screen is a first impression, and a lone grey icon makes it look
 * broken. Each drawing says what the screen is for — a bell asleep, a garden
 * with one sprout, a deck dealt down to its last card — in the app's own
 * accent colours, so it follows the theme. They bob slowly and a few sparks
 * twinkle; under reduced motion they hold still.
 */

export type EmptyArtKind = 'clear' | 'target' | 'bell' | 'loop' | 'cards' | 'sprout' | 'bin' | 'folder' | 'calendar' | 'chart';

const Spark = ({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) => (
  <path
    className="empty-art__spark"
    style={{ animationDelay: `${delay}s`, transformOrigin: `${x}px ${y}px` }}
    d={`M${x} ${y - 6 * s} Q${x + 1.2 * s} ${y - 1.2 * s} ${x + 6 * s} ${y} Q${x + 1.2 * s} ${y + 1.2 * s} ${x} ${y + 6 * s} Q${x - 1.2 * s} ${y + 1.2 * s} ${x - 6 * s} ${y} Q${x - 1.2 * s} ${y - 1.2 * s} ${x} ${y - 6 * s} Z`}
  />
);

export function EmptyArt({ kind }: { kind: EmptyArtKind }) {
  const uid = useId().replace(/:/g, '');
  const grad = `url(#${uid}-g)`;
  return (
    <svg className={`empty-art empty-art--${kind}`} viewBox="0 0 180 124" width="180" height="124" aria-hidden>
      <defs>
        <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--accent-2)" />
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="112" rx="52" ry="6" className="empty-art__shadow" />
      <g className="empty-art__float">{SCENES[kind](grad)}</g>
      <Spark x={34} y={30} s={0.9} />
      <Spark x={150} y={22} s={1.1} delay={0.9} />
      <Spark x={158} y={74} s={0.6} delay={1.7} />
    </svg>
  );
}

const SCENES: Record<EmptyArtKind, (grad: string) => React.ReactNode> = {
  // Nothing due: the sun up over the hills, ticked.
  clear: (grad) => (
    <>
      <circle cx="90" cy="54" r="26" fill={grad} />
      <path d="M78 54 l8 8 l16 -17" className="empty-art__ink" />
      <path d="M20 104 C 50 70, 80 96, 106 84 S 150 70, 164 104 Z" className="empty-art__soft" />
      <path d="M30 104 C 60 88, 92 100, 120 94 S 150 92, 158 104 Z" className="empty-art__mid" />
    </>
  ),
  // Nothing to focus on: a target, and the arrow already in it.
  target: (grad) => (
    <>
      <circle cx="86" cy="62" r="38" className="empty-art__soft" />
      <circle cx="86" cy="62" r="26" className="empty-art__mid" />
      <circle cx="86" cy="62" r="13" fill={grad} />
      <path d="M86 62 L132 22" className="empty-art__line" />
      <path d="M132 22 l-13 2 M132 22 l-2 13" className="empty-art__line" />
      <circle cx="86" cy="62" r="3.5" className="empty-art__dot" />
    </>
  ),
  // No alarms: a bell, asleep.
  bell: (grad) => (
    <>
      <g transform="rotate(-10 90 60)">
        <path d="M62 80 C66 74 68 66 68 54 a22 22 0 0 1 44 0 C112 66 114 74 118 80 Z" fill={grad} />
        <rect x="58" y="80" width="64" height="8" rx="4" className="empty-art__mid" />
        <circle cx="90" cy="95" r="6" className="empty-art__mid" />
        <path d="M80 58 q4 4 8 0 M94 58 q4 4 8 0" className="empty-art__ink empty-art__ink--thin" />
      </g>
      <text x="122" y="36" className="empty-art__z">z</text>
      <text x="134" y="24" className="empty-art__z empty-art__z--small">z</text>
    </>
  ),
  // No habits yet: a loop waiting for something to go round it.
  loop: (grad) => (
    <>
      <path d="M52 62 a38 38 0 0 1 66 -25" className="empty-art__line empty-art__line--grad" style={{ stroke: grad }} />
      <path d="M118 37 l-13 -1 M118 37 l1 -13" className="empty-art__line" />
      <path d="M128 62 a38 38 0 0 1 -66 25" className="empty-art__line empty-art__line--grad" style={{ stroke: grad }} />
      <path d="M62 87 l13 1 M62 87 l-1 13" className="empty-art__line" />
      <path d="M90 78 V58" className="empty-art__line" />
      <path d="M90 62 C 78 62, 74 52, 76 46 C 86 46, 90 54, 90 62 Z" className="empty-art__leaf" />
      <path d="M90 56 C 100 56, 106 48, 104 40 C 94 42, 90 48, 90 56 Z" className="empty-art__leaf" />
    </>
  ),
  // The deck is dealt out: the last card, done.
  cards: (grad) => (
    <>
      <rect x="52" y="30" width="62" height="78" rx="10" className="empty-art__soft" transform="rotate(-10 83 69)" />
      <rect x="62" y="26" width="62" height="78" rx="10" className="empty-art__mid" transform="rotate(4 93 65)" />
      <rect x="59" y="22" width="62" height="78" rx="10" fill={grad} />
      <path d="M76 62 l10 10 l19 -22" className="empty-art__ink" />
    </>
  ),
  // The garden before the first session: one sprout on the island.
  sprout: (grad) => (
    <>
      <path d="M40 78 L90 108 L140 78 Z" className="empty-art__soft" />
      <ellipse cx="90" cy="78" rx="52" ry="14" className="empty-art__mid" />
      <ellipse cx="90" cy="76" rx="44" ry="10" fill={grad} opacity="0.55" />
      <path d="M90 76 V52" className="empty-art__line" />
      <path d="M90 60 C 76 60, 70 48, 73 40 C 85 41, 90 50, 90 60 Z" className="empty-art__leaf" />
      <path d="M90 54 C 102 54, 110 44, 108 34 C 96 36, 90 44, 90 54 Z" className="empty-art__leaf" />
      <path d="M118 74 l4 -12 l5 3 l-2 10 Z" className="empty-art__ghost" />
    </>
  ),
  // The trash, empty and shining.
  bin: (grad) => (
    <>
      <path d="M62 44 H118 L112 102 a6 6 0 0 1 -6 5 H74 a6 6 0 0 1 -6 -5 Z" fill={grad} />
      <path d="M80 56 V94 M90 56 V94 M100 56 V94" className="empty-art__ink empty-art__ink--thin" />
      <g transform="rotate(-14 90 34)">
        <rect x="56" y="30" width="68" height="9" rx="4.5" className="empty-art__mid" />
        <rect x="80" y="22" width="20" height="9" rx="4" className="empty-art__mid" />
      </g>
    </>
  ),
  // Nothing in the list: an open folder, a world rising out of it.
  folder: (grad) => (
    <>
      <path d="M44 50 a6 6 0 0 1 6 -6 h22 l8 8 h50 a6 6 0 0 1 6 6 v42 a6 6 0 0 1 -6 6 H50 a6 6 0 0 1 -6 -6 Z" className="empty-art__mid" />
      <path d="M36 66 a5 5 0 0 1 5 -6 h98 a5 5 0 0 1 5 6 l-8 36 a6 6 0 0 1 -6 4 H50 a6 6 0 0 1 -6 -4 Z" fill={grad} />
      <circle cx="96" cy="34" r="12" className="empty-art__soft" />
      <ellipse cx="96" cy="34" rx="20" ry="5" className="empty-art__line empty-art__line--thin" transform="rotate(-18 96 34)" />
    </>
  ),
  // A clear stretch of days.
  calendar: (grad) => (
    <>
      <rect x="48" y="30" width="84" height="74" rx="10" className="empty-art__mid" />
      <path d="M48 40 a10 10 0 0 1 10 -10 h64 a10 10 0 0 1 10 10 v10 H48 Z" fill={grad} />
      <path d="M68 24 v12 M112 24 v12" className="empty-art__line" />
      {[0, 1, 2, 3].map((c) => [0, 1, 2].map((r) => <circle key={`${c}${r}`} cx={63 + c * 18} cy={62 + r * 14} r="3.6" className={c === 2 && r === 1 ? 'empty-art__dot' : 'empty-art__ghost'} />))}
    </>
  ),
  // Charts that have not filled in yet.
  chart: (grad) => (
    <>
      <path d="M44 104 H138" className="empty-art__line" />
      <rect x="54" y="78" width="14" height="26" rx="4" className="empty-art__soft" />
      <rect x="76" y="62" width="14" height="42" rx="4" className="empty-art__mid" />
      <rect x="98" y="48" width="14" height="56" rx="4" fill={grad} />
      <rect x="120" y="70" width="14" height="34" rx="4" className="empty-art__ghost" />
      <path d="M50 70 L74 52 L98 36 L126 28" className="empty-art__line empty-art__line--dotted" />
    </>
  ),
};

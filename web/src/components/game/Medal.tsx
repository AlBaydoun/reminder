import {
  Award, CalendarHeart, CircleCheckBig, Crown, Flame, Footprints, Gem, Infinity as InfinityIcon,
  ListChecks, Lock, ScrollText, Sparkles, Medal as MedalIcon, Moon, Mountain, RotateCcw, Sunrise, Target, Timer, TrendingUp, Trophy, Waves,
  type LucideIcon,
} from 'lucide-react';
import { useId, useRef } from 'react';
import type { Achievement, AchievementId } from '../../lib/progress';
import { useCalm } from '../../lib/useCalm';

const ICONS: Record<AchievementId, LucideIcon> = {
  firstStep: Footprints,
  tenDown: ListChecks,
  fifty: MedalIcon,
  century: Trophy,
  thousand: Crown,
  streak3: Flame,
  streak7: Flame,
  streak30: Flame,
  streak100: Flame,
  deepDive: Waves,
  earlyBird: Sunrise,
  nightOwl: Moon,
  firstFocus: Target,
  focus10h: Timer,
  focus50h: InfinityIcon,
  weekend: CalendarHeart,
  goalWeek: CircleCheckBig,
  comeback: RotateCcw,
  level5: TrendingUp,
  level10: Mountain,
  level20: Gem,
  questSweep: Sparkles,
  quest25: ScrollText,
};

export const iconForAchievement = (id: AchievementId) => ICONS[id] ?? Award;

/**
 * The edge of a medal, by rank: a plain disc for bronze, a gently fluted one
 * for silver, a scalloped one for gold — so rank reads from the outline as
 * well as from the metal.
 */
function rimPath(tier: Achievement['tier']): string {
  const lobes = tier === 'gold' ? 18 : tier === 'silver' ? 12 : 0;
  if (!lobes) return 'M50 2 A48 48 0 1 1 49.99 2 Z';
  const base = tier === 'gold' ? 44.5 : 46.5;
  const chord = 2 * base * Math.sin(Math.PI / lobes);
  // Deep scallops for gold, shallow flutes for silver.
  const bump = chord * (tier === 'gold' ? 0.56 : 0.95);
  const point = (i: number) => {
    const a = (i / lobes) * Math.PI * 2 - Math.PI / 2;
    return `${(50 + Math.cos(a) * base).toFixed(2)} ${(50 + Math.sin(a) * base).toFixed(2)}`;
  };
  let d = `M${point(0)}`;
  for (let i = 1; i <= lobes; i++) d += ` A${bump.toFixed(2)} ${bump.toFixed(2)} 0 0 1 ${point(i)}`;
  return `${d} Z`;
}

/**
 * An achievement, as a medal.
 *
 * Locked ones are not hidden: they show what they are and how close you are,
 * as a ring that fills. A goal you cannot see is not a goal. Earned ones are
 * struck in metal — and under a mouse they tip toward the pointer and catch
 * the light, because something you earned should be worth picking up.
 */
export function Medal({ achievement, size = 64 }: { achievement: Achievement; size?: number }) {
  const Icon = ICONS[achievement.id] ?? Award;
  const radius = size / 2 - 3;
  const circumference = 2 * Math.PI * radius;
  const ref = useRef<HTMLDivElement>(null);
  const calm = useCalm();
  const uid = useId().replace(/:/g, '');
  const live = achievement.unlocked && !calm;

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!live || !el || event.pointerType !== 'mouse') return;
    const box = el.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    // Written straight to the element: a tilt per pointer move must not re-render anything.
    el.style.setProperty('--tilt-x', `${(-y * 26).toFixed(1)}deg`);
    el.style.setProperty('--tilt-y', `${(x * 26).toFixed(1)}deg`);
    el.style.setProperty('--shine-x', `${((x + 0.5) * 100).toFixed(0)}%`);
    el.style.setProperty('--shine-y', `${((y + 0.5) * 100).toFixed(0)}%`);
  };
  const onPointerLeave = () => {
    const el = ref.current;
    if (!el) return;
    for (const name of ['--tilt-x', '--tilt-y', '--shine-x', '--shine-y']) el.style.removeProperty(name);
  };

  return (
    <div
      ref={ref}
      className={`medal medal--${achievement.tier} ${achievement.unlocked ? 'is-unlocked' : 'is-locked'}`}
      style={{ width: size, height: size }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {achievement.unlocked ? (
        <svg className="medal__rim" viewBox="0 0 100 100" aria-hidden>
          <defs>
            <linearGradient id={`${uid}-metal`} x1="0.15" y1="0" x2="0.85" y2="1">
              <stop offset="0%" stopColor="var(--medal-hi)" />
              <stop offset="45%" stopColor="var(--medal)" />
              <stop offset="100%" stopColor="var(--medal-lo)" />
            </linearGradient>
          </defs>
          <path d={rimPath(achievement.tier)} fill={`url(#${uid}-metal)`} />
          <circle cx="50" cy="50" r="37.5" className="medal__groove" />
        </svg>
      ) : (
        <svg className="medal__ring" width={size} height={size} aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={radius} className="medal__track" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            className="medal__fill"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - achievement.progress)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
      )}
      <span className="medal__face">
        {achievement.unlocked ? <Icon size={size * 0.36} strokeWidth={2} /> : <Lock size={size * 0.28} strokeWidth={1.8} />}
      </span>
      {achievement.unlocked && <span className="medal__shine" aria-hidden />}
    </div>
  );
}

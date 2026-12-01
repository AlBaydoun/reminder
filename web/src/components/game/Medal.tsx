import {
  Award, CalendarHeart, CircleCheckBig, Crown, Flame, Footprints, Gem, Infinity as InfinityIcon,
  ListChecks, Lock, ScrollText, Sparkles, Medal as MedalIcon, Moon, Mountain, RotateCcw, Sunrise, Target, Timer, TrendingUp, Trophy, Waves,
  type LucideIcon,
} from 'lucide-react';
import type { Achievement, AchievementId } from '../../lib/progress';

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
 * An achievement, as a medal.
 *
 * Locked ones are not hidden: they show what they are and how close you are,
 * as a ring that fills. A goal you cannot see is not a goal.
 */
export function Medal({ achievement, size = 64 }: { achievement: Achievement; size?: number }) {
  const Icon = ICONS[achievement.id] ?? Award;
  const radius = size / 2 - 3;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      className={`medal medal--${achievement.tier} ${achievement.unlocked ? 'is-unlocked' : 'is-locked'}`}
      style={{ width: size, height: size }}
    >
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
      <span className="medal__face">
        {achievement.unlocked ? <Icon size={size * 0.38} strokeWidth={1.8} /> : <Lock size={size * 0.28} strokeWidth={1.8} />}
      </span>
    </div>
  );
}

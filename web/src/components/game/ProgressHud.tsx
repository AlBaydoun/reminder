import { motion } from 'framer-motion';
import { Flame, Snowflake } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProgress } from '../../store/progress';
import { useTranslation } from '../../store/ui';
import { TierGlyph } from './TierGlyph';

/**
 * Level, streak and today's goal, in one glanceable strip.
 *
 * Three numbers, because each answers a different question: how far have I
 * come (level), am I keeping it up (streak), and is today a good day yet
 * (goal). It is a button — tapping it opens the full picture.
 */
export function ProgressHud() {
  const { dict } = useTranslation();
  const progress = useProgress((s) => s.progress);
  const navigate = useNavigate();
  if (!progress) return null;

  const levelFraction = progress.levelSpan > 0 ? progress.levelInto / progress.levelSpan : 0;
  const goalFraction = Math.min(1, progress.today.completed / progress.today.goal);
  const ringRadius = 15;
  const ringLength = 2 * Math.PI * ringRadius;

  return (
    <button className="progress-hud glass" onClick={() => navigate('/progress')} aria-label={dict.progress.title}>
      <span className="progress-hud__level">
        <TierGlyph tier={progress.tier.key} size={38} />
        <span className="progress-hud__level-text">
          <strong>{dict.progress.level.replace('{n}', String(progress.level))}</strong>
          <span className="progress-hud__bar" aria-hidden>
            <motion.span
              className="progress-hud__bar-fill"
              initial={false}
              animate={{ width: `${Math.max(3, levelFraction * 100)}%` }}
              transition={{ type: 'spring', duration: 0.6, bounce: 0.15 }}
            />
          </span>
          <span className="progress-hud__sub faint">
            {dict.progress.toNext
              .replace('{n}', String(Math.max(0, progress.levelSpan - progress.levelInto)))
              .replace('{level}', String(progress.level + 1))}
          </span>
        </span>
      </span>

      <span className={`progress-hud__streak ${progress.streak.todayDone ? 'is-lit' : ''}`}>
        <Flame size={20} className="progress-hud__flame" />
        <strong className="mono">{progress.streak.current}</strong>
        {progress.streak.freezes > 0 && (
          <span className="progress-hud__freeze" title={dict.progress.freezes.replace('{n}', String(progress.streak.freezes))}>
            <Snowflake size={11} />
            {progress.streak.freezes}
          </span>
        )}
      </span>

      <span className="progress-hud__goal" title={dict.progress.goal.replace('{done}', String(progress.today.completed)).replace('{goal}', String(progress.today.goal))}>
        <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
          <circle cx="20" cy="20" r={ringRadius} className="progress-hud__ring-track" />
          <motion.circle
            cx="20"
            cy="20"
            r={ringRadius}
            className={`progress-hud__ring ${goalFraction >= 1 ? 'is-complete' : ''}`}
            strokeDasharray={ringLength}
            initial={false}
            animate={{ strokeDashoffset: ringLength * (1 - goalFraction) }}
            transition={{ type: 'spring', duration: 0.7, bounce: 0.1 }}
            transform="rotate(-90 20 20)"
          />
        </svg>
        <span className="progress-hud__goal-count mono">
          {progress.today.completed}/{progress.today.goal}
        </span>
      </span>
    </button>
  );
}

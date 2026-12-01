import { motion } from 'framer-motion';
import { Flame, Play, Snowflake } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Medal } from '../components/game/Medal';
import { TierGlyph } from '../components/game/TierGlyph';
import { YearHeatmap } from '../components/game/YearHeatmap';
import { BossShelf } from '../components/game/BossCard';
import { TIERS, type Achievement } from '../lib/progress';
import { useProgress } from '../store/progress';
import { useStories } from '../store/stories';
import { useTranslation } from '../store/ui';

const Companion = lazy(() => import('../three/Companion').then((m) => ({ default: m.Companion })));

/**
 * The whole picture: level, streak, totals and every achievement.
 *
 * Locked achievements are shown with how close they are, because a goal you
 * cannot see is not a goal, and a trophy cabinet full of question marks is a
 * puzzle rather than an encouragement.
 */
export function ProgressView() {
  const { dict, locale } = useTranslation();
  const progress = useProgress((s) => s.progress);
  const timeZone = useProgress((s) => s.timeZone);
  const [selected, setSelected] = useState<Achievement | null>(null);

  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
    [locale],
  );

  if (!progress) {
    return (
      <div className="view view--progress">
        <div className="centered-spinner" />
      </div>
    );
  }

  const unlocked = progress.achievements.filter((a) => a.unlocked).length;
  const nextTier = TIERS.find((t) => t.from > progress.level);
  const tierName = dict.progress.tier[progress.tier.key];
  const levelFraction = progress.levelSpan > 0 ? progress.levelInto / progress.levelSpan : 0;

  return (
    <div className="view view--progress">
      <header className="view__head">
        <div className="grow">
          <h1 className="view__title">{dict.progress.title}</h1>
          <p className="view__sub muted">{dict.progress.subtitle}</p>
        </div>
        <button className="btn recap-open" onClick={() => useStories.getState().openRecap()}>
          <span className="recap-open__ring" aria-hidden>
            <Play size={12} />
          </span>
          {dict.recap.open}
        </button>
      </header>

      <section className="progress-hero glass">
        <div className="progress-hero__glyph">
          {/* The 2D glyph stands in while the 3D companion loads, so the hero
              never has a hole in it. */}
          <Suspense fallback={<TierGlyph tier={progress.tier.key} size={132} />}>
            <Companion tier={progress.tier.key} size={168} />
          </Suspense>
        </div>
        <div className="progress-hero__body">
          <p className="progress-hero__tier">{tierName}</p>
          <h2 className="progress-hero__level">{dict.progress.level.replace('{n}', String(progress.level))}</h2>
          <div className="progress-hero__bar" aria-hidden>
            <motion.div
              className="progress-hero__bar-fill"
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(2, levelFraction * 100)}%` }}
              transition={{ type: 'spring', duration: 0.9, bounce: 0.1 }}
            />
          </div>
          <p className="faint mono">
            {progress.levelInto} / {progress.levelSpan} XP ·{' '}
            {dict.progress.xp.replace('{n}', progress.xp.toLocaleString(locale))}
          </p>
          {nextTier && (
            <p className="faint progress-hero__next">
              <TierGlyph tier={nextTier.key} size={18} animate={false} /> {dict.progress.tier[nextTier.key]} ·{' '}
              {dict.progress.level.replace('{n}', String(nextTier.from))}
            </p>
          )}
        </div>
      </section>

      <section className="progress-stats">
        <Stat
          icon={<Flame size={18} />}
          value={String(progress.streak.current)}
          label={progress.streak.current ? dict.progress.streak.replace('{n}', String(progress.streak.current)) : dict.progress.streakNone}
          tone={progress.streak.todayDone ? 'lit' : undefined}
        />
        <Stat value={String(progress.streak.longest)} label={dict.progress.longest} />
        <Stat value={progress.totals.completed.toLocaleString(locale)} label={dict.progress.totalDone} />
        <Stat
          value={dict.progress.hours.replace('{n}', (Math.round(progress.totals.focusMinutes / 6) / 10).toLocaleString(locale))}
          label={dict.progress.focusTime}
        />
        <Stat value={String(progress.totals.activeDays)} label={dict.progress.activeDays} />
        <Stat
          icon={<Snowflake size={16} />}
          value={String(progress.streak.freezes)}
          label={dict.progress.freezes.replace('{n}', String(progress.streak.freezes))}
          hint={dict.progress.freezeHint}
        />
      </section>

      <YearHeatmap progress={progress} timeZone={timeZone} />

      <BossShelf />

      <section className="progress-achievements">
        <header className="progress-achievements__head">
          <h2>{dict.progress.achievements}</h2>
          <span className="faint">
            {dict.progress.unlockedOf.replace('{n}', String(unlocked)).replace('{total}', String(progress.achievements.length))}
          </span>
        </header>
        <div className="medal-grid">
          {progress.achievements.map((achievement, index) => {
            const copy = dict.progress.badge[achievement.id];
            return (
              <motion.button
                key={achievement.id}
                className={`medal-card ${selected?.id === achievement.id ? 'is-selected' : ''}`}
                onClick={() => setSelected(selected?.id === achievement.id ? null : achievement)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                // A one-off page entrance: a short wave that finishes well
                // under half a second however many medals there are.
                transition={{ delay: Math.min(index, 8) * 0.03, type: 'spring', duration: 0.45, bounce: 0.1 }}
              >
                <Medal achievement={achievement} size={60} />
                <span className="medal-card__name">{copy.name}</span>
                <span className="medal-card__body faint">
                  {achievement.unlocked && achievement.unlockedAt
                    ? dict.progress.unlockedOn.replace('{when}', dateFormat.format(new Date(achievement.unlockedAt)))
                    : copy.body}
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Stat({
  icon,
  value,
  label,
  hint,
  tone,
}: {
  icon?: React.ReactNode;
  value: string;
  label: string;
  hint?: string;
  tone?: 'lit';
}) {
  return (
    <div className={`progress-stat glass ${tone ? `is-${tone}` : ''}`} title={hint}>
      <span className="progress-stat__value mono">
        {icon}
        {value}
      </span>
      <span className="progress-stat__label faint">{label}</span>
    </div>
  );
}

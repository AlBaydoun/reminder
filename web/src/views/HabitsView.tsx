import { motion } from 'framer-motion';
import { Check, Flame, Repeat } from 'lucide-react';
import { useMemo } from 'react';
import { EmptyState } from '../components/ui';
import { intlTag } from '../i18n';
import { describeRecurrence } from '../lib/format';
import { habitItems, habitStats, type DayState, type HabitStats } from '../lib/habits';
import { playCue } from '../lib/audio/player';
import { dayKeyOf } from '../lib/progress';
import { useCalm } from '../lib/useCalm';
import { useData } from '../store/data';
import { useProgress } from '../store/progress';
import { useTranslation, useUi } from '../store/ui';

/**
 * Repeating tasks, shown as habits: a ring for how often this month, the
 * week as seven dots, and twelve weeks as a strip — so a habit you keep looks
 * kept, and one slipping looks it, at a glance.
 */
export function HabitsView() {
  const { dict } = useTranslation();
  const t = dict.habits;
  const items = useData((s) => s.items);
  const progress = useProgress((s) => s.progress);
  const timeZone = useProgress((s) => s.timeZone);

  const habits = useMemo(() => {
    if (!progress) return [];
    return habitItems(items)
      .map((item) => habitStats(item, progress, { timeZone }))
      .filter((h): h is HabitStats => h !== null)
      // Due and not yet done first: that is what the screen is for.
      .sort(
        (a, b) =>
          Number(b.dueToday && !b.doneToday) - Number(a.dueToday && !a.doneToday) ||
          b.streak - a.streak ||
          a.item.title.localeCompare(b.item.title),
      );
  }, [items, progress, timeZone]);

  const dueCount = habits.filter((h) => h.dueToday && !h.doneToday).length;
  const today = dayKeyOf(new Date(), timeZone);

  return (
    <div className="view view--habits">
      <header className="view__head">
        <div className="grow">
          <h1 className="view__title">{t.title}</h1>
          <p className="view__sub muted">{t.subtitle}</p>
        </div>
        {habits.length > 0 && (
          <span className="chip">{t.summary.replace('{n}', String(habits.length)).replace('{due}', String(dueCount))}</span>
        )}
      </header>

      {habits.length === 0 ? (
        <EmptyState art="loop" icon={<Repeat size={34} />} title={t.empty} hint={t.emptyHint} />
      ) : (
        <div className="habit-grid">
          {habits.map((h, i) => (
            <HabitCard key={h.item.id} habit={h} index={i} today={today} />
          ))}
        </div>
      )}
    </div>
  );
}

function HabitCard({ habit, index, today }: { habit: HabitStats; index: number; today: string }) {
  const { dict, locale } = useTranslation();
  const t = dict.habits;
  const calm = useCalm();
  const toggleComplete = useData((s) => s.toggleComplete);
  const openDetail = useUi((s) => s.openDetail);
  const tag = intlTag(locale);
  const { item } = habit;

  const r = 27;
  const circumference = 2 * Math.PI * r;
  const rate = habit.rate ?? 0;
  const label = (state: DayState) =>
    ({ done: t.done, missed: t.missed, due: t.due, upcoming: t.upcoming, rest: t.rest, extra: t.extra })[state];
  const dayName = (key: string, style: 'narrow' | 'long') =>
    new Date(`${key}T12:00:00Z`).toLocaleDateString(tag, { weekday: style, timeZone: 'UTC' });
  const finish = async () => {
    playCue('tick');
    await toggleComplete(item.id, true);
  };
  const canFinish = habit.dueToday && !habit.doneToday;

  return (
    <motion.article
      className={`habit-card glass ${canFinish ? 'is-due' : ''}`}
      initial={calm ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      // A short wave on first paint; the screen is opened a few times a day,
      // so it stays well under a third of a second in all.
      transition={{ duration: 0.35, delay: calm ? 0 : Math.min(index, 5) * 0.04, ease: [0.16, 1, 0.3, 1] }}
      style={item.color ? ({ ['--habit' as string]: item.color } as React.CSSProperties) : undefined}
    >
      <div className="habit-card__top">
        <div
          className="habit-ring"
          role="img"
          aria-label={habit.rate === null ? t.fresh : t.rate.replace('{n}', String(Math.round(rate * 100)))}
        >
          <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden>
            <circle cx="32" cy="32" r={r} className="habit-ring__track" />
            <motion.circle
              cx="32"
              cy="32"
              r={r}
              className="habit-ring__fill"
              strokeDasharray={circumference}
              initial={calm ? false : { strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: circumference * (1 - rate) }}
              transition={{ type: 'spring', duration: 0.9, bounce: 0, delay: 0.1 }}
              transform="rotate(-90 32 32)"
            />
          </svg>
          <span className="habit-ring__icon">{item.icon || <Repeat size={18} />}</span>
        </div>

        <div className="habit-card__text grow">
          <button className="habit-card__title" onClick={() => openDetail(item.id)}>
            {item.title}
          </button>
          <span className="faint">{describeRecurrence(item.recurrence, dict, locale)}</span>
          <span className="habit-card__meta">
            <span className={`habit-card__streak ${habit.streak > 0 ? 'is-lit' : ''}`}>
              <Flame size={14} />
              {t.inARow.replace('{n}', String(habit.streak))}
            </span>
            <span className="faint">{t.best.replace('{n}', String(habit.best))}</span>
            <span className="faint">
              {habit.rate === null ? t.fresh : t.rate.replace('{n}', String(Math.round(rate * 100)))}
            </span>
          </span>
        </div>
      </div>

      <ol className="habit-week" aria-label={t.title}>
        {habit.week.map((d) => {
          const content = (
            <>
              <span className="habit-week__day">{dayName(d.date, 'narrow')}</span>
              <span className={`habit-dot is-${d.state}`}>
                {(d.state === 'done' || d.state === 'extra') && <Check size={12} strokeWidth={3} />}
              </span>
            </>
          );
          const title = `${dayName(d.date, 'long')}: ${label(d.state)}`;
          return (
            <li key={d.date} className={`habit-week__cell ${d.date === today ? 'is-today' : ''}`} title={title}>
              {d.state === 'due' ? (
                <button className="habit-week__button" onClick={finish} aria-label={`${t.markDone} — ${title}`}>
                  {content}
                </button>
              ) : (
                <span aria-label={title} role="img">
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <div className="habit-strip" role="img" aria-label={`${t.last12}: ${habit.strip.filter((s) => s.state === 'done').length} ${t.done}`}>
        {habit.strip.map((s) => (
          <span key={s.date} className={`habit-strip__cell is-${s.state}`} title={`${s.date}: ${label(s.state)}`} />
        ))}
      </div>

      <div className="habit-card__foot">
        <span className="faint">{t.last12}</span>
        {canFinish ? (
          <button className="btn btn-primary btn-sm" onClick={finish}>
            <Check size={14} />
            {t.markDone}
          </button>
        ) : habit.doneToday ? (
          <span className="chip habit-card__done">
            <Check size={13} />
            {t.doneToday}
          </span>
        ) : null}
      </div>
    </motion.article>
  );
}

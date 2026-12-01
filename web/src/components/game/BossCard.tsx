import { AnimatePresence, motion } from 'framer-motion';
import { Swords, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { intlTag } from '../../i18n';
import { pastBosses, weeklyBoss } from '../../lib/boss';
import { plural } from '../../lib/plural';
import { useCalm } from '../../lib/useCalm';
import { useProgress } from '../../store/progress';
import { useTranslation } from '../../store/ui';
import { BossArt } from './BossArt';

/**
 * This week's boss, on Today.
 *
 * Finishing something lands a hit while you watch: the boss flinches and the
 * damage floats off it. That only happens when the number actually went up
 * here — opening the app on a week already half-won shows the health bar
 * where it is, without replaying the fight.
 */
export function BossCard() {
  const { dict, locale } = useTranslation();
  const t = dict.boss;
  const calm = useCalm();
  const progress = useProgress((s) => s.progress);
  const timeZone = useProgress((s) => s.timeZone);
  const dailyGoal = useProgress((s) => s.dailyGoal);
  const boss = useMemo(() => (progress ? weeklyBoss(progress, { timeZone, dailyGoal }) : null), [progress, timeZone, dailyGoal]);

  const last = useRef<{ from: string; damage: number } | null>(null);
  const [hit, setHit] = useState(false);
  const [chips, setChips] = useState<Array<{ id: number; amount: number }>>([]);

  useEffect(() => {
    if (!boss) return;
    const before = last.current;
    last.current = { from: boss.from, damage: boss.damage };
    if (!before || before.from !== boss.from || boss.damage <= before.damage) return;
    const amount = boss.damage - before.damage;
    const id = Date.now();
    setChips((list) => [...list.slice(-3), { id, amount }]);
    window.setTimeout(() => setChips((list) => list.filter((c) => c.id !== id)), 1200);
    if (!calm) {
      setHit(true);
      window.setTimeout(() => setHit(false), 450);
    }
  }, [boss, calm]);

  if (!boss) return null;
  const name = t.names[boss.key];
  const share = boss.hp ? boss.remaining / boss.hp : 0;
  const dayName = (key: string) =>
    new Date(`${key}T12:00:00Z`).toLocaleDateString(intlTag(locale), { weekday: 'long', timeZone: 'UTC' });

  return (
    <section className={`boss-card glass boss--${boss.key} ${boss.defeated ? 'is-defeated' : ''}`} aria-labelledby="boss-name">
      <div className="boss-card__art">
        <BossArt boss={boss.key} size={112} state={boss.defeated ? 'defeated' : hit ? 'hit' : 'idle'} />
        <AnimatePresence>
          {chips.map((chip) => (
            <motion.span
              key={chip.id}
              className="boss-card__hit mono"
              initial={{ opacity: 0, y: 0, scale: 0.8 }}
              animate={{ opacity: [0, 1, 1, 0], y: -40, scale: 1 }}
              transition={{ duration: 1.1, times: [0, 0.15, 0.7, 1], ease: [0.16, 1, 0.3, 1] }}
            >
              {t.hit.replace('{n}', String(chip.amount))}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      <div className="boss-card__text">
        <span className="boss-card__eyebrow">
          <Swords size={13} /> {t.title}
        </span>
        <h2 id="boss-name" className="boss-card__name">{name}</h2>
        <p className="boss-card__taunt faint">{t.taunts[boss.key]}</p>

        <div
          className="boss-card__bar"
          role="progressbar"
          aria-label={name}
          aria-valuemin={0}
          aria-valuemax={boss.hp}
          aria-valuenow={boss.remaining}
        >
          <motion.span
            className="boss-card__fill"
            initial={false}
            animate={{ scaleX: share }}
            transition={calm ? { duration: 0 } : { type: 'spring', duration: 0.7, bounce: 0 }}
          />
        </div>
        <div className="boss-card__meta">
          <span className="mono">{t.hp.replace('{n}', String(boss.remaining)).replace('{total}', String(boss.hp))}</span>
          {boss.defeated ? (
            <span className="boss-card__won">
              <Trophy size={13} /> {t.defeatedOn.replace('{day}', dayName(boss.defeatedOn ?? boss.from))}
            </span>
          ) : (
            <span className="faint">
              {boss.daysLeft === 0 ? t.lastDay : plural(locale, boss.daysLeft, t.daysLeft).replace('{n}', String(boss.daysLeft))}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

/** The last twelve weeks' bosses, beaten in colour, the ones that got away in grey. */
export function BossShelf() {
  const { dict, locale } = useTranslation();
  const t = dict.boss;
  const progress = useProgress((s) => s.progress);
  const timeZone = useProgress((s) => s.timeZone);
  const dailyGoal = useProgress((s) => s.dailyGoal);
  const weeks = useMemo(() => (progress ? pastBosses(progress, { timeZone, dailyGoal, weeks: 12 }) : []), [progress, timeZone, dailyGoal]);
  const beaten = weeks.filter((w) => w.defeated).length;
  const date = (key: string) =>
    new Date(`${key}T12:00:00Z`).toLocaleDateString(intlTag(locale), { day: 'numeric', month: 'short', timeZone: 'UTC' });

  return (
    <section className="panel glass boss-shelf" aria-labelledby="boss-shelf-title">
      <header className="boss-shelf__head">
        <h2 id="boss-shelf-title">{t.shelf}</h2>
        {weeks.length > 0 && (
          <span className="faint">{t.shelfCount.replace('{n}', String(beaten)).replace('{total}', String(weeks.length))}</span>
        )}
      </header>
      {weeks.length === 0 ? (
        <p className="faint boss-shelf__empty">{t.shelfEmpty}</p>
      ) : (
        <ol className="boss-shelf__list">
          {weeks.map((w) => (
            <li
              key={w.from}
              className={`boss-shelf__item boss--${w.key} ${w.defeated ? 'is-beaten' : 'is-escaped'}`}
              title={`${t.names[w.key]} · ${date(w.from)} · ${w.defeated ? t.defeated : t.escaped}`}
            >
              <BossArt boss={w.key} size={52} state={w.defeated ? 'defeated' : 'idle'} />
              <span className="boss-shelf__date">{date(w.from)}</span>
              <span className="boss-shelf__result">{w.defeated ? t.defeated : t.escaped}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

import { motion } from 'framer-motion';
import { Check, Gift, Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { QUEST_XP, SWEEP_XP } from '../../lib/quests';
import { useCalm } from '../../lib/useCalm';
import { useProgress } from '../../store/progress';
import { useTranslation } from '../../store/ui';
import { QuestIcon } from './QuestIcon';

/**
 * Today's three quests, on Today.
 *
 * Each row fills as the day goes, and a row that has just been finished pops
 * its check once — on the change, never on a page that loads already done,
 * because the second time you see a finished quest it is information, not
 * news.
 */
export function QuestBoard() {
  const { dict } = useTranslation();
  const t = dict.quests;
  const calm = useCalm();
  const quests = useProgress((s) => s.progress?.quests);
  const seenDone = useRef<Set<string> | null>(null);

  // What was already done when the board first appeared does not animate.
  const justDone = new Set<string>();
  if (quests) {
    const done = quests.list.filter((q) => q.done).map((q) => `${quests.day}:${q.id}`);
    if (seenDone.current === null) seenDone.current = new Set(done);
    for (const key of done) if (!seenDone.current.has(key)) justDone.add(key);
  }
  useEffect(() => {
    if (!quests) return;
    for (const q of quests.list) if (q.done) seenDone.current?.add(`${quests.day}:${q.id}`);
  });

  if (!quests) return null;
  const doneCount = quests.list.filter((q) => q.done).length;

  return (
    <section className={`quest-board glass ${quests.swept ? 'is-swept' : ''}`} aria-labelledby="quest-title">
      <header className="quest-board__head">
        <h2 id="quest-title">{t.title}</h2>
        <span className="quest-board__count mono" aria-label={`${doneCount} / ${quests.list.length}`}>
          {doneCount}/{quests.list.length}
        </span>
      </header>

      <ol className="quest-board__list">
        {quests.list.map((q) => {
          const key = `${quests.day}:${q.id}`;
          const fresh = justDone.has(key) && !calm;
          return (
            <li key={key} className={`quest ${q.done ? 'is-done' : ''}`}>
              <motion.span
                className="quest__icon"
                initial={false}
                animate={fresh ? { scale: [1, 1.3, 1], rotate: [0, -12, 0] } : { scale: 1, rotate: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              >
                {q.done ? <Check size={18} strokeWidth={3} /> : <QuestIcon id={q.id} />}
              </motion.span>
              <span className="quest__body">
                <span className="quest__name">{t.names[q.id]}</span>
                <span
                  className="quest__track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={q.target}
                  aria-valuenow={q.value}
                  aria-label={t.names[q.id]}
                >
                  <motion.span
                    className="quest__fill"
                    initial={false}
                    animate={{ scaleX: q.target ? q.value / q.target : 0 }}
                    transition={calm ? { duration: 0 } : { type: 'spring', duration: 0.6, bounce: 0 }}
                  />
                </span>
              </span>
              <span className="quest__reward mono">
                {q.target > 1 && !q.done ? `${q.value}/${q.target}` : t.reward.replace('{n}', String(QUEST_XP))}
              </span>
            </li>
          );
        })}
      </ol>

      <footer className="quest-board__foot">
        {quests.swept ? (
          <>
            <Sparkles size={15} />
            <span>{t.swept}</span>
            <span className="faint quest-board__later">{t.newTomorrow}</span>
          </>
        ) : (
          <>
            <Gift size={15} />
            <span>{t.sweepHint.replace('{n}', String(SWEEP_XP))}</span>
            <span className="quest-board__pips" aria-hidden>
              {quests.list.map((q) => (
                <span key={q.id} className={`quest-board__pip ${q.done ? 'is-on' : ''}`} />
              ))}
            </span>
          </>
        )}
      </footer>
    </section>
  );
}

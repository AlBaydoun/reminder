import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CircleCheckBig, Flame, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playCue, vibrate } from '../../lib/audio/player';
import { burst, recentPointer, shower } from '../../lib/particles';
import { type Celebration, useProgress } from '../../store/progress';
import { useStories } from '../../store/stories';
import { useTranslation } from '../../store/ui';
import { Medal } from './Medal';
import { QuestIcon } from './QuestIcon';
import { BossArt } from './BossArt';
import { TierGlyph } from './TierGlyph';

/**
 * Where finishing things feels good.
 *
 * Feedback is scaled to what happened, because uniform fanfare is noise: a
 * task gets a small burst from the exact spot that was tapped and a "+XP" that
 * floats away; a goal, a streak or an achievement gets a card; a new level
 * gets the whole screen. Nothing here blocks anything — the small things never
 * cover the interface, and the large ones close at a tap.
 */

type Chip = { id: string; x: number; y: number; amount: number };

/** The latest value of something, readable from a timer set long before it changed. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
type Card = Exclude<Celebration, { kind: 'xp' }>;

const TIER_COLORS: Record<string, string[]> = {
  spark: ['#fff7c2', '#ffc46b', '#ff8a3d'],
  ember: ['#ffe0b3', '#ff8a3d', '#e2451e'],
  comet: ['#e0fbff', '#7ce7ff', '#3a8bff'],
  star: ['#ffffff', '#ffe066', '#ffb020'],
  nova: ['#ffffff', '#ff9ef5', '#a64dff'],
  pulsar: ['#e8f4ff', '#7cc8ff', '#4b5bff'],
  nebula: ['#ffe8fb', '#c98bff', '#5b3fd6'],
  galaxy: ['#ffffff', '#a68bff', '#7ce7ff'],
};

export function CelebrationLayer() {
  const celebrations = useProgress((s) => s.celebrations);
  const dismiss = useProgress((s) => s.dismiss);
  const [chips, setChips] = useState<Chip[]>([]);
  const handled = useRef(new Set<string>());

  // XP is fire-and-forget: a burst and a floating number, straight away.
  useEffect(() => {
    for (const c of celebrations) {
      if (c.kind !== 'xp' || handled.current.has(c.id)) continue;
      handled.current.add(c.id);

      const at = recentPointer() ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.35 };
      burst(at.x, at.y, { count: Math.min(26, 10 + Math.round(c.amount / 4)), power: 380 });
      playCue('complete');
      vibrate(12);
      setChips((list) => [...list.slice(-5), { id: c.id, x: at.x, y: at.y, amount: c.amount }]);
      window.setTimeout(() => setChips((list) => list.filter((chip) => chip.id !== c.id)), 1100);
      dismiss(c.id);
    }
  }, [celebrations, dismiss]);

  // Cards play one at a time, in the order they were earned — and wait while
  // the introduction or a recap is on screen, so a medal never lands on top
  // of a story. They stay queued and play when it closes.
  const storyOpen = useStories((s) => s.onboarding || s.recap !== null);
  const card = storyOpen ? undefined : celebrations.find((c): c is Card => c.kind !== 'xp');

  return (
    <>
      <div className="xp-chips" aria-hidden>
        <AnimatePresence>
          {chips.map((chip) => (
            <motion.span
              key={chip.id}
              className="xp-chip"
              style={{ left: chip.x, top: chip.y }}
              initial={{ opacity: 0, y: 0, scale: 0.7 }}
              animate={{ opacity: [0, 1, 1, 0], y: -64, scale: 1 }}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], times: [0, 0.15, 0.7, 1] }}
            >
              +{chip.amount} XP
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait">
        {card && (card.kind === 'level' ? (
          <LevelUp key={card.id} card={card} onDone={() => dismiss(card.id)} />
        ) : (
          <CardToast key={card.id} card={card} onDone={() => dismiss(card.id)} />
        ))}
      </AnimatePresence>
    </>
  );
}

/** Goals, streaks and achievements: a card from the top that leaves the way it came. */
function CardToast({ card, onDone }: { card: Card; onDone(): void }) {
  const { dict } = useTranslation();
  const reduced = useReducedMotion();
  const fired = useRef(false);
  const done = useLatest(onDone);

  useEffect(() => {
    // Sound and burst once, even under StrictMode's double mount.
    if (!fired.current) {
      fired.current = true;
      const big = card.kind === 'achievement' || card.kind === 'sweep' || card.kind === 'boss';
      playCue(big ? 'achievement' : 'goal');
      vibrate(big ? 240 : 120);
      // All three quests in a day is rare enough to earn the whole screen's confetti.
      if ((card.kind === 'sweep' || card.kind === 'boss') && !reduced) window.setTimeout(() => shower(), 200);
      // The burst lands with the card's arrival, from where the card sits.
      window.setTimeout(() => burst(window.innerWidth / 2, 92, { count: 28, power: 520, angle: Math.PI / 2, spread: Math.PI * 1.4 }), 180);
    }
    // Mount-only, and outside the guard. Depending on `onDone` here — a new
    // function on every parent render — cleared the timer whenever anything
    // re-rendered, and the guard stopped it being set again: cards hung, and
    // everything queued behind them, a level-up included, never appeared.
    const timer = window.setTimeout(() => done.current(), 3800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  let icon: React.ReactNode;
  let eyebrow: string;
  let title: string;
  let body: string;

  if (card.kind === 'achievement') {
    const copy = dict.progress.badge[card.achievement.id];
    icon = <Medal achievement={card.achievement} size={56} />;
    eyebrow = dict.progress.celebrate.achievement;
    title = copy.name;
    body = copy.body;
  } else if (card.kind === 'goal') {
    icon = <span className="celebration-card__icon is-goal"><CircleCheckBig size={28} /></span>;
    eyebrow = dict.progress.goalSet;
    title = dict.progress.celebrate.goal;
    body = dict.progress.celebrate.goalBody.replace('{n}', String(card.goal));
  } else if (card.kind === 'quest') {
    icon = <span className="celebration-card__icon is-quest"><QuestIcon id={card.questId} size={26} /></span>;
    eyebrow = dict.quests.complete;
    title = dict.quests.names[card.questId];
    body = dict.quests.reward.replace('{n}', String(card.xp));
  } else if (card.kind === 'boss') {
    icon = <span className="celebration-card__icon is-boss"><BossArt boss={card.boss} size={56} state="defeated" /></span>;
    eyebrow = dict.boss.title;
    title = dict.boss.celebrate;
    body = dict.boss.celebrateBody.replace('{name}', dict.boss.names[card.boss]);
  } else if (card.kind === 'sweep') {
    icon = <span className="celebration-card__icon is-sweep"><Sparkles size={28} /></span>;
    eyebrow = dict.quests.title;
    title = dict.quests.sweepTitle;
    body = dict.quests.reward.replace('{n}', String(card.xp));
  } else {
    icon = <span className="celebration-card__icon is-streak"><Flame size={28} /></span>;
    eyebrow = dict.progress.title;
    title = dict.progress.celebrate.streak.replace('{n}', String((card as { days: number }).days));
    body = dict.progress.celebrate.streakBody;
  }

  return (
    <motion.div
      className="celebration-card glass"
      role="status"
      aria-live="polite"
      // Enters from the top; dragging it back up dismisses it, so the gesture
      // reverses the entrance and needs no explaining.
      drag={reduced ? false : 'y'}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.6, bottom: 0.12 }}
      onDragEnd={(_, info) => {
        if (info.offset.y < -40 || info.velocity.y < -400) onDone();
      }}
      onClick={onDone}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: -90, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -90, transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
      transition={{ type: 'spring', duration: 0.55, bounce: 0.22 }}
    >
      <motion.span
        className="celebration-card__media"
        initial={reduced ? false : { scale: 0.4, rotate: -25 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', duration: 0.6, bounce: 0.45, delay: 0.08 }}
      >
        {icon}
      </motion.span>
      <span className="celebration-card__text">
        <span className="celebration-card__eyebrow">{eyebrow}</span>
        <strong className="celebration-card__title">{title}</strong>
        <span className="celebration-card__body faint">{body}</span>
      </span>
    </motion.div>
  );
}

/** A new level: the one moment that gets the whole screen, and gives it back at a tap. */
function LevelUp({ card, onDone }: { card: Extract<Celebration, { kind: 'level' }>; onDone(): void }) {
  const { dict } = useTranslation();
  const reduced = useReducedMotion();
  const fired = useRef(false);
  const colors = TIER_COLORS[card.tierKey] ?? undefined;
  const done = useLatest(onDone);

  useEffect(() => {
    if (!fired.current) {
      fired.current = true;
      playCue('levelup');
      vibrate([40, 60, 80, 60, 120]);
      // Particles land on the glyph's impact, not at the start of its flight.
      window.setTimeout(() => {
        burst(window.innerWidth / 2, window.innerHeight * 0.42, { count: 60, power: 760, colors, life: 1.3, size: 10 });
        if (card.tierChanged) shower({ count: 120, colors });
      }, 260);
    }
    const timer = window.setTimeout(() => done.current(), card.tierChanged ? 4600 : 3400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tierName = dict.progress.tier[card.tierKey as keyof typeof dict.progress.tier] ?? card.tierKey;

  return (
    <motion.div
      className="levelup"
      role="dialog"
      aria-label={dict.progress.celebrate.levelUp.replace('{n}', String(card.level))}
      onClick={onDone}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
      transition={{ duration: 0.2 }}
    >
      {!reduced && (
        <motion.div
          className="levelup__rays"
          aria-hidden
          initial={{ opacity: 0, rotate: 0, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 40, scale: 1 }}
          transition={{ opacity: { duration: 0.5 }, scale: { type: 'spring', duration: 0.9, bounce: 0.2 }, rotate: { duration: 6, ease: 'linear' } }}
        />
      )}

      <motion.div
        className="levelup__glyph"
        initial={reduced ? { opacity: 0 } : { scale: 0.3, rotate: -90, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', duration: 0.75, bounce: 0.35 }}
      >
        <TierGlyph tier={card.tierKey as never} size={168} />
      </motion.div>

      <motion.p
        className="levelup__title"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', duration: 0.55, bounce: 0.2, delay: 0.06 }}
      >
        {dict.progress.celebrate.levelUp.replace('{n}', String(card.level))}
      </motion.p>

      <motion.p
        className="levelup__tier"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', duration: 0.5, bounce: 0.15, delay: 0.14 }}
      >
        {card.tierChanged ? dict.progress.celebrate.tierUp.replace('{tier}', tierName) : tierName}
      </motion.p>

      <motion.p
        className="levelup__hint faint"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.4 }}
      >
        {dict.progress.celebrate.tapToClose}
      </motion.p>
    </motion.div>
  );
}

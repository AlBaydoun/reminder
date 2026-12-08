import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Layers, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Countdown } from '../components/Countdown';
import { EmptyState } from '../components/ui';
import { scoreItems } from '../lib/demo/engine';
import { formatDuration, PRIORITY_COLORS } from '../lib/format';
import { COMMIT_DISTANCE, decisionFromDrag, deckFrom, dueFor, type TriageAction } from '../lib/triage';
import type { Item } from '../lib/types';
import { useAuth } from '../store/auth';
import { itemPath, useData } from '../store/data';
import { useTranslation } from '../store/ui';

/**
 * Triage by swiping.
 *
 * A list asks you to decide about everything at once; a deck asks about one
 * thing. Up is done, right is today, left is tomorrow, down is next week —
 * four decisions, four directions, and every one of them is also a button and
 * a key, because a gesture nobody can see is a gesture nobody uses.
 */

const DIRECTION: Record<TriageAction, { x: number; y: number }> = {
  done: { x: 0, y: -1 },
  today: { x: 1, y: 0 },
  tomorrow: { x: -1, y: 0 },
  nextWeek: { x: 0, y: 1 },
};


interface Undo {
  action: TriageAction;
  item: Item;
}

export function CardsView() {
  const { dict } = useTranslation();
  const items = useData((s) => s.items);
  const updateItem = useData((s) => s.updateItem);
  const toggleComplete = useData((s) => s.toggleComplete);
  const user = useAuth((s) => s.user);

  // The deck is fixed when the view opens. Re-ranking under the user's thumb
  // as each decision changes the scores would shuffle the card they are about
  // to swipe.
  const [deckIds, setDeckIds] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const [undo, setUndo] = useState<Undo[]>([]);
  const [tally, setTally] = useState<Record<TriageAction, number>>({ done: 0, today: 0, tomorrow: 0, nextWeek: 0 });

  useEffect(() => {
    if (deckIds !== null || !items.length) return;
    const live = items.filter((i) => !i.deletedAt);
    setDeckIds(deckFrom(scoreItems(live), live).map((s) => s.item.id));
  }, [items, deckIds]);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const deck = (deckIds ?? []).map((id) => byId.get(id)).filter((i): i is Item => Boolean(i));
  const current = deck[index];

  const decide = useCallback(
    async (action: TriageAction, item: Item) => {
      setUndo((list) => [...list.slice(-19), { action, item }]);
      setTally((t) => ({ ...t, [action]: t[action] + 1 }));
      setIndex((i) => i + 1);
      if (action === 'done') await toggleComplete(item.id, true);
      else
        await updateItem(item.id, {
          dueAt: dueFor(action, item, new Date(), {
            workStartHour: user?.settings?.workStartHour,
            workEndHour: user?.settings?.workEndHour,
          }),
        });
    },
    [toggleComplete, updateItem, user],
  );

  const undoLast = useCallback(async () => {
    const last = undo[undo.length - 1];
    if (!last) return;
    setUndo((list) => list.slice(0, -1));
    setTally((t) => ({ ...t, [last.action]: Math.max(0, t[last.action] - 1) }));
    setIndex((i) => Math.max(0, i - 1));
    // Put back exactly what was there: the status, and the date — a repeating
    // task rolls its date forward when it is completed.
    if (last.action === 'done') await toggleComplete(last.item.id, false);
    await updateItem(last.item.id, { dueAt: last.item.dueAt });
  }, [undo, toggleComplete, updateItem]);

  // Arrow keys mirror the gestures; Backspace or Z undoes.
  const flingRef = useRef<((action: TriageAction) => void) | null>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, [contenteditable="true"]')) return;
      const map: Record<string, TriageAction> = {
        ArrowUp: 'done',
        ArrowRight: 'today',
        ArrowLeft: 'tomorrow',
        ArrowDown: 'nextWeek',
      };
      const action = map[event.key];
      if (action && flingRef.current) {
        event.preventDefault();
        flingRef.current(action);
      } else if (event.key === 'Backspace' || event.key.toLowerCase() === 'z') {
        event.preventDefault();
        void undoLast();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undoLast]);

  if (deckIds === null) return <div className="view view--cards" />;

  const remaining = deck.length - index;

  return (
    <div className="view view--cards">
      <header className="view__head">
        <div className="grow">
          <h1 className="view__title">{dict.cards.title}</h1>
          <p className="view__sub muted">{dict.cards.subtitle}</p>
        </div>
        {deck.length > 0 && (
          <span className="cards-count mono" aria-live="polite">
            {Math.min(index + 1, deck.length)} / {deck.length}
          </span>
        )}
      </header>

      <div className="cards-stage">
        {remaining > 0 && current ? (
          <div className="cards-deck">
            {/* Behind the top card, the next two, already in place. */}
            {deck.slice(index + 1, index + 3).reverse().map((item, i, arr) => {
              const depth = arr.length - i;
              return <BackCard key={item.id} item={item} depth={depth} />;
            })}
            <TopCard
              key={current.id}
              item={current}
              path={itemPath(items, current.id).slice(0, -1).map((p) => p.title)}
              onDecide={(action) => void decide(action, current)}
              registerFling={(fn) => {
                flingRef.current = fn;
              }}
            />
          </div>
        ) : (
          <EmptyState
            art="cards"
            icon={<Layers size={34} />}
            title={deck.length ? dict.cards.allDone : dict.cards.empty}
            hint={
              deck.length > 0
                ? dict.cards.summary
                    .replace('{done}', String(tally.done))
                    .replace('{today}', String(tally.today))
                    .replace('{later}', String(tally.tomorrow + tally.nextWeek))
                : undefined
            }
          />
        )}
      </div>

      {/* Every gesture, as a button. */}
      <div className="cards-actions" role="group" aria-label={dict.cards.title}>
        <button className="cards-action is-tomorrow" onClick={() => flingRef.current?.('tomorrow')} disabled={!current}>
          <ArrowLeft size={18} />
          <span>{dict.cards.tomorrow}</span>
        </button>
        <button className="cards-action is-next-week" onClick={() => flingRef.current?.('nextWeek')} disabled={!current}>
          <ArrowDown size={18} />
          <span>{dict.cards.nextWeek}</span>
        </button>
        <button className="cards-action is-done" onClick={() => flingRef.current?.('done')} disabled={!current}>
          <ArrowUp size={18} />
          <span>{dict.cards.done}</span>
        </button>
        <button className="cards-action is-today" onClick={() => flingRef.current?.('today')} disabled={!current}>
          <ArrowRight size={18} />
          <span>{dict.cards.today}</span>
        </button>
        <button className="cards-action is-undo" onClick={() => void undoLast()} disabled={!undo.length} aria-label={dict.cards.undo}>
          <Undo2 size={18} />
        </button>
      </div>
      <p className="faint cards-hint">{dict.cards.hint}</p>
    </div>
  );
}

/** A card waiting its turn: no gesture, just depth. */
function BackCard({ item, depth }: { item: Item; depth: number }) {
  return (
    <motion.div
      className="task-card is-back"
      initial={false}
      animate={{ scale: 1 - depth * 0.05, y: depth * 16 }}
      transition={{ type: 'spring', duration: 0.45, bounce: 0.15 }}
      aria-hidden
    >
      <CardFace item={item} path={[]} />
    </motion.div>
  );
}

function TopCard({
  item,
  path,
  onDecide,
  registerFling,
}: {
  item: Item;
  path: string[];
  onDecide(action: TriageAction): void;
  registerFling(fn: (action: TriageAction) => void): void;
}) {
  const { dict } = useTranslation();
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const leaving = useRef(false);

  // Everything else is derived from the one drag, so the stamp and the tilt
  // are always exactly as far along as the card — including mid-reversal.
  const rotate = useTransform(x, [-320, 0, 320], [-14, 0, 14]);
  const todayStamp = useTransform(x, [20, COMMIT_DISTANCE], [0, 1]);
  const tomorrowStamp = useTransform(x, [-20, -COMMIT_DISTANCE], [0, 1]);
  const doneStamp = useTransform(y, [-20, -COMMIT_DISTANCE], [0, 1]);
  const nextWeekStamp = useTransform(y, [20, COMMIT_DISTANCE], [0, 1]);

  const flyOut = useCallback(
    (action: TriageAction, velocity = { x: 0, y: 0 }) => {
      if (leaving.current) return;
      leaving.current = true;
      const dir = DIRECTION[action];
      const distance = Math.max(window.innerWidth, window.innerHeight) * 1.1;
      if (reduced) {
        // Still told which way it went, without the throw.
        onDecide(action);
        return;
      }
      // The card leaves at the speed it was thrown: the spring is seeded with
      // the release velocity, so a gentle push and a hard flick look different.
      const settle = { type: 'spring' as const, bounce: 0, duration: 0.45 };
      void animate(x, dir.x * distance, { ...settle, velocity: velocity.x });
      void animate(y, dir.y * distance, { ...settle, velocity: velocity.y });
      window.setTimeout(() => onDecide(action), 160);
    },
    [onDecide, reduced, x, y],
  );

  // Braces matter here. Written as an expression this returned whatever the
  // assignment returned — the fling function itself — which React then took
  // for this effect's cleanup and called with no arguments when the card
  // unmounted, crashing the view on every single decision.
  useEffect(() => {
    registerFling(flyOut);
  }, [registerFling, flyOut]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const { offset, velocity } = info;
    const action = decisionFromDrag(offset, velocity);
    if (action) {
      flyOut(action, velocity);
      return;
    }
    // Not a decision: back quickly, with a little of the throw left in it.
    const snap = { type: 'spring' as const, duration: 0.35, bounce: 0.25 };
    void animate(x, 0, { ...snap, velocity: velocity.x });
    void animate(y, 0, { ...snap, velocity: velocity.y });
  };

  return (
    <motion.div
      className="task-card is-top"
      style={{ x, y, rotate }}
      drag
      // The release is handed to our own spring, so momentum is off.
      dragMomentum={false}
      onDragEnd={onDragEnd}
      initial={reduced ? { opacity: 0 } : { scale: 0.95, y: 16, opacity: 0.6 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', duration: 0.4, bounce: 0.15 }}
      whileTap={{ cursor: 'grabbing' }}
      role="group"
      aria-roledescription={dict.cards.title}
      aria-label={item.title}
    >
      <motion.span className="task-card__stamp is-today" style={{ opacity: todayStamp }}>{dict.cards.today}</motion.span>
      <motion.span className="task-card__stamp is-tomorrow" style={{ opacity: tomorrowStamp }}>{dict.cards.tomorrow}</motion.span>
      <motion.span className="task-card__stamp is-done" style={{ opacity: doneStamp }}>
        <Check size={16} /> {dict.cards.done}
      </motion.span>
      <motion.span className="task-card__stamp is-next-week" style={{ opacity: nextWeekStamp }}>{dict.cards.nextWeek}</motion.span>
      <CardFace item={item} path={path} />
    </motion.div>
  );
}

function CardFace({ item, path }: { item: Item; path: string[] }) {
  const { dict } = useTranslation();
  return (
    <div className="task-card__face">
      <div className="task-card__top">
        <span className="task-card__icon" aria-hidden>{item.icon || '•'}</span>
        <span className="task-card__priority" style={{ background: PRIORITY_COLORS[item.priority] }} aria-hidden />
      </div>
      {path.length > 0 && <p className="task-card__path faint">{path.join(' › ')}</p>}
      <h2 className="task-card__title">{item.title}</h2>
      {item.notes && <p className="task-card__notes muted">{item.notes.slice(0, 180)}</p>}
      <div className="task-card__meta">
        {item.dueAt && <Countdown dueAt={item.dueAt} showDate size="tiny" />}
        {item.effortMinutes > 0 && <span className="chip chip--tiny">{formatDuration(item.effortMinutes, dict)}</span>}
      </div>
    </div>
  );
}

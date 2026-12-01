import { LayoutGroup, motion, type PanInfo } from 'framer-motion';
import { useMemo, useRef, useState } from 'react';
import { Countdown } from '../components/Countdown';
import { playCue } from '../lib/audio/player';
import { patchFor, QUADRANTS, sortIntoQuadrants, type Quadrant } from '../lib/matrix';
import { useCalm } from '../lib/useCalm';
import { useAuth } from '../store/auth';
import { useData } from '../store/data';
import { useTranslation, useUi } from '../store/ui';
import type { Item } from '../lib/types';

/**
 * Urgent against important, as four places to put things.
 *
 * Drag a card from one square to another: while the finger is down the card
 * is the finger, the square under it lights up, and on release it either
 * settles into its new square (the move is made, with an undo) or springs
 * back where it came from. Every card also carries a tiny 2×2 of buttons for
 * the same move without dragging.
 */

const SHOWN = 6;

export function MatrixView() {
  const { dict } = useTranslation();
  const t = dict.matrix;
  const items = useData((s) => s.items);
  const [now] = useState(() => new Date());
  const groups = useMemo(() => sortIntoQuadrants(items, now), [items, now]);
  const [over, setOver] = useState<Quadrant | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  return (
    <div className="view view--matrix">
      <header className="view__head">
        <div className="grow">
          <h1 className="view__title">{t.title}</h1>
          <p className="view__sub muted">{t.subtitle}</p>
        </div>
      </header>

      <LayoutGroup>
        <div className={`matrix ${dragging ? 'is-dragging' : ''}`}>
          {QUADRANTS.map((q) => (
            <QuadrantBox
              key={q}
              quadrant={q}
              items={groups[q]}
              now={now}
              lit={over === q && dragging !== null}
              onOver={setOver}
              onDragging={setDragging}
            />
          ))}
        </div>
      </LayoutGroup>
      <p className="faint matrix__hint">{t.hint}</p>
    </div>
  );
}

function QuadrantBox({
  quadrant,
  items,
  now,
  lit,
  onOver,
  onDragging,
}: {
  quadrant: Quadrant;
  items: Item[];
  now: Date;
  lit: boolean;
  onOver(q: Quadrant | null): void;
  onDragging(id: string | null): void;
}) {
  const { dict } = useTranslation();
  const t = dict.matrix;
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? items : items.slice(0, SHOWN);
  const hint = { doFirst: t.doFirstHint, schedule: t.scheduleHint, quick: t.quickHint, later: t.laterHint }[quadrant];

  return (
    <section className={`matrix__quadrant matrix__quadrant--${quadrant} ${lit ? 'is-lit' : ''}`} data-quadrant={quadrant} aria-label={`${t[quadrant]} — ${hint}`}>
      <header className="matrix__head">
        <span className="matrix__name">{t[quadrant]}</span>
        <span className="matrix__count mono">{items.length}</span>
        <span className="matrix__sub faint">{hint}</span>
      </header>
      {items.length === 0 ? (
        <p className="matrix__empty faint">{t.empty}</p>
      ) : (
        <ul className="matrix__list">
          {shown.map((item) => (
            <MatrixCard key={item.id} item={item} quadrant={quadrant} now={now} onOver={onOver} onDragging={onDragging} />
          ))}
        </ul>
      )}
      {items.length > SHOWN && (
        <button className="btn btn-ghost btn-sm matrix__more" onClick={() => setExpanded((e) => !e)}>
          {expanded ? '−' : `+${items.length - SHOWN}`}
        </button>
      )}
    </section>
  );
}

function quadrantAt(point: { x: number; y: number }): Quadrant | null {
  const stack = document.elementsFromPoint(point.x - window.scrollX, point.y - window.scrollY);
  const box = stack.find((el) => el instanceof HTMLElement && el.dataset.quadrant) as HTMLElement | undefined;
  return (box?.dataset.quadrant as Quadrant) ?? null;
}

function MatrixCard({
  item,
  quadrant,
  now,
  onOver,
  onDragging,
}: {
  item: Item;
  quadrant: Quadrant;
  now: Date;
  onOver(q: Quadrant | null): void;
  onDragging(id: string | null): void;
}) {
  const { dict } = useTranslation();
  const t = dict.matrix;
  const calm = useCalm();
  const updateItem = useData((s) => s.updateItem);
  const openDetail = useUi((s) => s.openDetail);
  const toast = useUi((s) => s.toast);
  const user = useAuth((s) => s.user);
  const lastOver = useRef<Quadrant | null>(null);
  const dragged = useRef(false);

  const move = (to: Quadrant) => {
    const patch = patchFor(item, to, now, {
      workStartHour: Number(user?.settings.workStartHour ?? 9),
      workEndHour: Number(user?.settings.workEndHour ?? 19),
    });
    if (!patch) return;
    const before: Partial<Item> = {};
    for (const key of Object.keys(patch) as Array<keyof Item>) (before as Record<string, unknown>)[key] = item[key];
    playCue('tick');
    void updateItem(item.id, patch);
    toast(t.moved.replace('{q}', t[to]), 'success', {
      action: { label: t.undo, run: () => void updateItem(item.id, before) },
    });
  };

  const onDrag = (_: unknown, info: PanInfo) => {
    const q = quadrantAt(info.point);
    if (q !== lastOver.current) {
      lastOver.current = q;
      onOver(q);
    }
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const q = quadrantAt(info.point);
    lastOver.current = null;
    onOver(null);
    onDragging(null);
    if (q && q !== quadrant) move(q);
    // Let the click that ends a drag fall through without opening the task.
    window.setTimeout(() => (dragged.current = false), 0);
  };

  const priorityName = dict.priority[`p${Math.max(0, Math.min(4, item.priority ?? 2))}` as 'p0'];

  return (
    <motion.li
      layout={!calm}
      layoutId={calm ? undefined : `matrix-${item.id}`}
      className="matrix-card"
      drag
      dragSnapToOrigin
      dragElastic={0.12}
      dragMomentum={false}
      // A quick, firm return when it is not dropped anywhere new — a slow
      // snap-back reads as the interface arguing.
      dragTransition={{ bounceStiffness: 600, bounceDamping: 36 }}
      whileDrag={{ scale: 1.04, zIndex: 40, boxShadow: '0 18px 40px rgba(0,0,0,0.35)', cursor: 'grabbing' }}
      onDragStart={() => {
        dragged.current = true;
        onDragging(item.id);
      }}
      onDrag={onDrag}
      onDragEnd={onDragEnd}
      transition={{ type: 'spring', stiffness: 420, damping: 36 }}
    >
      <span className={`matrix-card__priority p-${item.priority ?? 2}`} title={priorityName} aria-hidden />
      <button
        className="matrix-card__title"
        onClick={() => {
          if (!dragged.current) openDetail(item.id);
        }}
      >
        <span className="matrix-card__icon">{item.icon}</span>
        {item.title}
      </button>
      <span className="matrix-card__when">
        {item.dueAt ? <Countdown dueAt={item.dueAt} size="tiny" /> : <span className="faint">{t.noDate}</span>}
      </span>
      <span className="matrix-card__move" role="group" aria-label={t.moveTo.replace('{q}', '…')}>
        {QUADRANTS.map((q) => (
          <button
            key={q}
            className={`matrix-card__square matrix-card__square--${q} ${q === quadrant ? 'is-here' : ''}`}
            aria-label={t.moveTo.replace('{q}', t[q])}
            aria-pressed={q === quadrant}
            title={t.moveTo.replace('{q}', t[q])}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => move(q)}
            disabled={q === quadrant}
          />
        ))}
      </span>
    </motion.li>
  );
}

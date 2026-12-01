import { Snowflake, Table2 } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { intlTag } from '../../i18n';
import { addDays, dayKeyOf, type Progress } from '../../lib/progress';
import { useTranslation } from '../../store/ui';

/**
 * A year of days, one square each, darker for more finished.
 *
 * One hue, five steps, scaled to the daily goal so the third shade means "a
 * good day" for this person rather than for an average one. The colours are
 * validated for both themes (see --heat-* in app.css). Every value is also in
 * the tooltip, on hover and on keyboard focus, and in the table view, so
 * nothing depends on telling two shades apart.
 */

/** A cell plus its 2px surface gap: at least this, so a day is a target a finger can find. */
const MIN_STEP = 15;
/** And at most this, so a wide screen gets bigger squares rather than a lot of empty panel. */
const MAX_STEP = 20;
const LABEL_W = 30;
const TOP = 18;
const MIN_WEEKS = 13;
const MAX_WEEKS = 53;

const weekdayIndex = (key: string) => (new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0

export function levelFor(count: number, goal: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  const half = Math.max(1, Math.round(goal / 2));
  if (count < half) return 1;
  if (count < goal) return 2;
  if (count < goal * 2) return 3;
  return 4;
}

interface Cell {
  date: string;
  week: number;
  day: number;
  count: number;
  focus: number;
  level: 0 | 1 | 2 | 3 | 4;
  frozen: boolean;
}

export function YearHeatmap({ progress, timeZone }: { progress: Progress; timeZone: string }) {
  const { dict, locale, dir } = useTranslation();
  const t = dict.heatmap;
  const rtl = dir === 'rtl';
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [hover, setHover] = useState<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // As many weeks as fit, so a phone shows the last quarter at a readable
  // size rather than a year of specks.
  const STEP = Math.max(MIN_STEP, Math.min(MAX_STEP, Math.floor((width - LABEL_W) / MAX_WEEKS)));
  const CELL = STEP - 2;
  const weeks = Math.max(MIN_WEEKS, Math.min(MAX_WEEKS, Math.floor((width - LABEL_W) / STEP)));
  const goal = progress.today.goal;
  const today = dayKeyOf(new Date(), timeZone);

  const cells = useMemo(() => {
    const frozen = new Set(progress.streak.frozenDays);
    const first = addDays(today, -weekdayIndex(today) - (weeks - 1) * 7);
    const list: Cell[] = [];
    for (let w = 0; w < weeks; w++) {
      for (let d = 0; d < 7; d++) {
        const date = addDays(first, w * 7 + d);
        if (date > today) break;
        const bucket = progress.days[date];
        const count = bucket?.completed ?? 0;
        list.push({
          date,
          week: w,
          day: d,
          count,
          focus: bucket?.focusMinutes ?? 0,
          level: levelFor(count, goal),
          frozen: frozen.has(date),
        });
      }
    }
    return list;
  }, [progress, today, weeks, goal]);

  const x = (week: number) => (rtl ? (weeks - 1 - week) * STEP : LABEL_W + week * STEP);
  const y = (day: number) => TOP + day * STEP;
  const svgWidth = LABEL_W + weeks * STEP;
  const svgHeight = TOP + 7 * STEP;

  const tag = intlTag(locale);
  const monthName = (key: string, style: 'short' | 'long' = 'short') =>
    new Date(`${key}T12:00:00Z`).toLocaleDateString(tag, { month: style, timeZone: 'UTC' });
  const longDate = (key: string) =>
    new Date(`${key}T12:00:00Z`).toLocaleDateString(tag, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const weekdayLabel = (d: number) =>
    new Date(Date.UTC(2026, 0, 5 + d, 12)).toLocaleDateString(tag, { weekday: 'short', timeZone: 'UTC' });

  // A month's name over the first week that starts in it.
  const months = useMemo(() => {
    const labels: Array<{ week: number; text: string }> = [];
    let last = '';
    for (const c of cells) {
      if (c.day !== 0) continue;
      const month = c.date.slice(0, 7);
      if (month !== last) {
        if (last || c.week > 0) labels.push({ week: c.week, text: monthName(c.date) });
        last = month;
      }
    }
    return labels;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cells, tag]);

  const shown = hover ?? (focused ? active : null);
  const current = shown !== null ? cells[shown] : null;

  const total = cells.reduce((sum, c) => sum + c.count, 0);
  const activeDays = cells.filter((c) => c.count > 0).length;

  const cellAt = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top - TOP;
    const col = Math.floor((rtl ? px : px - LABEL_W) / STEP);
    const week = rtl ? weeks - 1 - col : col;
    const day = Math.floor(py / STEP);
    if (week < 0 || week >= weeks || day < 0 || day > 6) return null;
    const index = cells.findIndex((c) => c.week === week && c.day === day);
    return index >= 0 ? index : null;
  };

  const onKey = (event: React.KeyboardEvent) => {
    const from = active ?? cells.length - 1;
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
    const delta =
      event.key === forward ? 7 : event.key === backward ? -7 : event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (event.key === 'Home') setActive(0);
    else if (event.key === 'End') setActive(cells.length - 1);
    else if (delta) setActive(Math.max(0, Math.min(cells.length - 1, from + delta)));
    else return;
    event.preventDefault();
    setHover(null);
  };

  const describe = (c: Cell) =>
    [
      c.count ? t.finished.replace('{n}', String(c.count)) : t.nothing,
      longDate(c.date),
      c.focus ? t.focus.replace('{n}', String(c.focus)) : '',
      c.frozen ? t.freeze : '',
    ]
      .filter(Boolean)
      .join(' · ');

  // The table: the same numbers, by month, newest first.
  const table = useMemo(() => {
    const byMonth = new Map<string, { finished: number; active: number; focus: number; sample: string }>();
    for (const c of cells) {
      const key = c.date.slice(0, 7);
      const row = byMonth.get(key) ?? { finished: 0, active: 0, focus: 0, sample: c.date };
      row.finished += c.count;
      row.active += c.count > 0 ? 1 : 0;
      row.focus += c.focus;
      byMonth.set(key, row);
    }
    return [...byMonth.entries()].reverse();
  }, [cells]);

  return (
    <section className="panel glass heatmap" aria-labelledby="heatmap-title">
      <header className="heatmap__head">
        <div className="grow">
          <h2 id="heatmap-title">{t.title}</h2>
          <p className="faint">
            {t.total.replace('{n}', total.toLocaleString(tag))} · {t.activeDays} {activeDays}
          </p>
        </div>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setView(view === 'chart' ? 'table' : 'chart')}
          aria-pressed={view === 'table'}
        >
          <Table2 size={14} />
          {view === 'chart' ? t.table : t.chart}
        </button>
      </header>

      <div className="heatmap__body" ref={wrap}>
        {view === 'chart' ? (
          <>
            <div
              className="heatmap__plot"
              tabIndex={0}
              role="group"
              aria-label={`${t.label}. ${t.keys}`}
              onKeyDown={onKey}
              onFocus={() => {
                setFocused(true);
                setActive((a) => a ?? cells.length - 1);
              }}
              onBlur={() => setFocused(false)}
              style={{ width: svgWidth }}
            >
              <svg
                width={svgWidth}
                height={svgHeight}
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                aria-hidden
                onPointerMove={(e) => setHover(cellAt(e))}
                onPointerLeave={() => setHover(null)}
              >
                {months.map((m) => (
                  <text key={`${m.week}-${m.text}`} x={x(m.week) + (rtl ? CELL : 0)} y={11} className="heatmap__month" textAnchor={rtl ? 'end' : 'start'}>
                    {m.text}
                  </text>
                ))}
                {[0, 2, 4].map((d) => (
                  <text
                    key={d}
                    x={rtl ? svgWidth : LABEL_W - 6}
                    y={y(d) + CELL - 2}
                    className="heatmap__weekday"
                    textAnchor="end"
                  >
                    {weekdayLabel(d)}
                  </text>
                ))}
                {cells.map((c, i) => (
                  <rect
                    key={c.date}
                    x={x(c.week)}
                    y={y(c.day)}
                    width={CELL}
                    height={CELL}
                    rx={3}
                    className={`heatmap__cell heat-${c.level} ${c.frozen ? 'is-frozen' : ''} ${c.date === today ? 'is-today' : ''} ${i === shown ? 'is-lit' : ''}`}
                  />
                ))}
                {cells.filter((c) => c.frozen).map((c) => (
                  <circle key={`f${c.date}`} cx={x(c.week) + CELL / 2} cy={y(c.day) + CELL / 2} r={2.2} className="heatmap__freeze" />
                ))}
              </svg>
              {current && (
                <div
                  className="heatmap__tip"
                  role="status"
                  style={{
                    left: Math.min(Math.max(x(current.week) + CELL / 2, 70), svgWidth - 70),
                    top: y(current.day) - 8,
                  }}
                >
                  <strong>{current.count ? t.finished.replace('{n}', String(current.count)) : t.nothing}</strong>
                  <span>{current.date === today ? `${t.today} · ${longDate(current.date)}` : longDate(current.date)}</span>
                  {current.focus > 0 && <span>{t.focus.replace('{n}', String(current.focus))}</span>}
                  {current.frozen && (
                    <span className="heatmap__tip-freeze">
                      <Snowflake size={11} /> {t.freeze}
                    </span>
                  )}
                </div>
              )}
              {/* Read out what the keyboard lands on. */}
              <span className="sr-only" aria-live="polite">
                {focused && active !== null && cells[active] ? describe(cells[active]) : ''}
              </span>
            </div>

            <div className="heatmap__legend">
              <span>{t.less}</span>
              {[0, 1, 2, 3, 4].map((level) => (
                <span key={level} className={`heatmap__swatch heat-${level}`} aria-hidden />
              ))}
              <span>{t.more}</span>
              <span className="heatmap__legend-note">
                {t.goalShade}
                {cells.some((c) => c.frozen) && (
                  <span className="heatmap__legend-freeze">
                    <Snowflake size={11} /> {t.freeze}
                  </span>
                )}
              </span>
            </div>
          </>
        ) : (
          <div className="heatmap__table-wrap">
            <table className="heatmap__table">
              <thead>
                <tr>
                  <th scope="col">{t.month}</th>
                  <th scope="col">{t.finishedCol}</th>
                  <th scope="col">{t.activeDays}</th>
                  <th scope="col">{t.focusCol}</th>
                </tr>
              </thead>
              <tbody>
                {table.map(([key, row]) => (
                  <tr key={key}>
                    <th scope="row">
                      {monthName(row.sample, 'long')} {key.slice(0, 4)}
                    </th>
                    <td className="mono">{row.finished}</td>
                    <td className="mono">{row.active}</td>
                    <td className="mono">{dict.progress.hours.replace('{n}', String(Math.round((row.focus / 60) * 10) / 10))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

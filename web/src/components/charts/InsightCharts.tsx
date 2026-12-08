import { useLayoutEffect, useRef, useState } from 'react';
import { intlTag } from '../../i18n';
import { formatDuration } from '../../lib/format';
import { niceCeil, type PlaceShare, type Rhythm, type WeekTotal } from '../../lib/stats';
import { colorFromString } from '../../lib/text';
import { useTranslation } from '../../store/ui';

/**
 * The Insights charts.
 *
 * One hue throughout (the heatmap's validated ramp), with the brightest step
 * kept for the one thing each chart is pointing at: this week, the busiest
 * hour, the best day. Every value is reachable without colour and without a
 * mouse — on hover, on keyboard focus with the arrow keys, read out for a
 * screen reader, or printed beside the mark.
 */

/** Which mark the pointer or keyboard is on, shared by the charts below. */
function useCursor(count: number) {
  const [hover, setHover] = useState<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const shown = hover ?? (focused ? active : null);
  const step = (delta: number, from: number) => setActive(Math.max(0, Math.min(count - 1, (active ?? from) + delta)));
  return { hover, setHover, active, setActive, focused, setFocused, shown, step };
}

function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

// ── Twelve weeks ────────────────────────────────────────────────────────────

export function WeekBars({ weeks }: { weeks: WeekTotal[] }) {
  const { dict, locale, dir } = useTranslation();
  const t = dict.charts;
  const tag = intlTag(locale);
  const rtl = dir === 'rtl';
  const [wrap, width] = useWidth(640);
  const cursor = useCursor(weeks.length);

  const H = 196;
  const pad = { top: 22, bottom: 26, axis: 30 };
  const plotW = Math.max(120, width - pad.axis);
  const plotH = H - pad.top - pad.bottom;
  const slot = plotW / weeks.length;
  const barW = Math.min(34, Math.max(8, slot * 0.6));
  const top = niceCeil(Math.max(...weeks.map((w) => w.completed)));
  const best = weeks.reduce((b, w, i) => (w.completed > weeks[b].completed ? i : b), 0);
  // In a right-to-left layout time still runs toward the reading end: newest on the left.
  const xOf = (i: number) => (rtl ? plotW - (i + 0.5) * slot : pad.axis + (i + 0.5) * slot);
  const yOf = (value: number) => pad.top + plotH * (1 - value / top);
  const date = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString(tag, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const labelEvery = slot < 46 ? 3 : slot < 70 ? 2 : 1;
  const describe = (w: WeekTotal) =>
    [
      w.current ? t.thisWeek : t.weekOf.replace('{date}', date(w.from)),
      w.completed ? dict.heatmap.finished.replace('{n}', String(w.completed)) : dict.heatmap.nothing,
      w.focusMinutes ? dict.heatmap.focus.replace('{n}', String(w.focusMinutes)) : '',
    ]
      .filter(Boolean)
      .join(' · ');
  const current = cursor.shown !== null ? weeks[cursor.shown] : null;

  return (
    <div
      ref={wrap}
      className="chart chart--weeks"
      tabIndex={0}
      role="group"
      aria-label={`${t.weeksLabel}. ${t.keys}`}
      onFocus={() => {
        cursor.setFocused(true);
        cursor.setActive((a) => a ?? weeks.length - 1);
      }}
      onBlur={() => cursor.setFocused(false)}
      onKeyDown={(event) => {
        const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
        const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
        if (event.key === forward) cursor.step(1, weeks.length - 1);
        else if (event.key === backward) cursor.step(-1, weeks.length - 1);
        else return;
        event.preventDefault();
        cursor.setHover(null);
      }}
    >
      <svg
        width={width}
        height={H}
        aria-hidden
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const x = event.clientX - box.left;
          const i = Math.floor((rtl ? plotW - x : x - pad.axis) / slot);
          cursor.setHover(i >= 0 && i < weeks.length ? i : null);
        }}
        onPointerLeave={() => cursor.setHover(null)}
      >
        {[0, top / 2, top].map((tick) => (
          <g key={tick}>
            <line x1={rtl ? 0 : pad.axis} x2={rtl ? plotW : width} y1={yOf(tick)} y2={yOf(tick)} className="chart__grid" />
            <text x={rtl ? width - 4 : pad.axis - 8} y={yOf(tick) + 3.5} textAnchor="end" className="chart__tick">
              {tick}
            </text>
          </g>
        ))}
        {weeks.map((w, i) => {
          const x = xOf(i) - barW / 2;
          const y = yOf(w.completed);
          const h = Math.max(w.completed ? 3 : 1.5, pad.top + plotH - y);
          const r = Math.min(4, barW / 2, h);
          const lit = i === cursor.shown;
          return (
            <g key={w.from}>
              <path
                d={`M${x} ${pad.top + plotH} V${pad.top + plotH - h + r} Q${x} ${pad.top + plotH - h} ${x + r} ${pad.top + plotH - h} H${x + barW - r} Q${x + barW} ${pad.top + plotH - h} ${x + barW} ${pad.top + plotH - h + r} V${pad.top + plotH} Z`}
                className={`chart__bar ${w.current ? 'is-current' : i === best && w.completed > 0 ? 'is-best' : ''} ${lit ? 'is-lit' : ''} ${w.completed ? '' : 'is-empty'}`}
                style={{ ['--i' as string]: i }}
              />
              {/* The two bars the chart is about carry their numbers; the rest are a hover away. */}
              {(w.current || i === best) && w.completed > 0 && (
                <text x={xOf(i)} y={y - 6} textAnchor="middle" className="chart__value">
                  {w.completed}
                </text>
              )}
              {(w.current || (weeks.length - 1 - i) % labelEvery === 0) && (
                <text x={xOf(i)} y={H - 8} textAnchor="middle" className={`chart__tick ${w.current ? 'is-strong' : ''}`}>
                  {w.current ? t.thisWeek : date(w.from)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {current && cursor.shown !== null && (
        <div className="chart__tip" role="status" style={{ left: Math.min(Math.max(xOf(cursor.shown), 80), width - 80), top: yOf(current.completed) - 8 }}>
          <strong>{current.completed ? dict.heatmap.finished.replace('{n}', String(current.completed)) : dict.heatmap.nothing}</strong>
          <span>{current.current ? t.thisWeek : t.weekOf.replace('{date}', date(current.from))}</span>
          {current.focusMinutes > 0 && <span>{formatDuration(current.focusMinutes, dict)}</span>}
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {cursor.focused && cursor.active !== null ? describe(weeks[cursor.active]) : ''}
      </span>
    </div>
  );
}

// ── The day, as a clock ─────────────────────────────────────────────────────

const CX = 120;
const INNER = 40;
const OUTER = 92;

function sector(hour: number, outer: number): string {
  const gap = 0.012;
  const a0 = (hour / 24) * Math.PI * 2 - Math.PI / 2 + gap;
  const a1 = ((hour + 1) / 24) * Math.PI * 2 - Math.PI / 2 - gap;
  const p = (r: number, a: number) => `${(CX + Math.cos(a) * r).toFixed(2)} ${(CX + Math.sin(a) * r).toFixed(2)}`;
  return `M${p(INNER, a0)} L${p(outer, a0)} A${outer} ${outer} 0 0 1 ${p(outer, a1)} L${p(INNER, a1)} A${INNER} ${INNER} 0 0 0 ${p(INNER, a0)} Z`;
}

export function HourClock({ rhythm }: { rhythm: Rhythm }) {
  const { dict, locale } = useTranslation();
  const t = dict.charts;
  const cursor = useCursor(24);
  const max = Math.max(1, ...rhythm.hours);
  const clock = (hour: number) =>
    new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 1, hour % 24)));
  const shown = cursor.shown ?? rhythm.peakHour;
  const count = shown !== null ? rhythm.hours[shown] : 0;
  const describe = (hour: number) =>
    `${clock(hour)}–${clock(hour + 1)}: ${rhythm.hours[hour] ? dict.heatmap.finished.replace('{n}', String(rhythm.hours[hour])) : dict.heatmap.nothing}`;

  return (
    <div
      className="chart chart--clock"
      tabIndex={0}
      role="group"
      aria-label={`${t.clockLabel}. ${t.keys}`}
      onFocus={() => {
        cursor.setFocused(true);
        cursor.setActive((a) => a ?? rhythm.peakHour ?? 9);
      }}
      onBlur={() => cursor.setFocused(false)}
      onKeyDown={(event) => {
        // Round the dial: right and down go clockwise.
        const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
        if (!delta) return;
        event.preventDefault();
        cursor.setHover(null);
        cursor.setActive(((cursor.active ?? rhythm.peakHour ?? 9) + delta + 24) % 24);
      }}
    >
      <svg
        viewBox="0 0 240 240"
        aria-hidden
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const x = ((event.clientX - box.left) / box.width) * 240 - CX;
          const y = ((event.clientY - box.top) / box.height) * 240 - CX;
          const r = Math.hypot(x, y);
          if (r < INNER - 6 || r > OUTER + 16) return cursor.setHover(null);
          const turn = (Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
          cursor.setHover(Math.floor((turn / (Math.PI * 2)) * 24) % 24);
        }}
        onPointerLeave={() => cursor.setHover(null)}
      >
        <circle cx={CX} cy={CX} r={OUTER} className="chart__dial" />
        {Array.from({ length: 24 }, (_, hour) => {
          const value = rhythm.hours[hour];
          const outer = INNER + Math.max(value ? 6 : 2.5, (value / max) * (OUTER - INNER));
          return (
            <path
              key={hour}
              d={sector(hour, outer)}
              className={`chart__wedge ${hour === rhythm.peakHour && value > 0 ? 'is-current' : ''} ${hour === cursor.shown ? 'is-lit' : ''} ${value ? '' : 'is-empty'}`}
              style={{ ['--i' as string]: hour }}
            />
          );
        })}
        {[0, 6, 12, 18].map((hour) => {
          const a = (hour / 24) * Math.PI * 2 - Math.PI / 2;
          return (
            <text key={hour} x={CX + Math.cos(a) * 106} y={CX + Math.sin(a) * 106 + 3.5} textAnchor="middle" className="chart__tick">
              {String(hour).padStart(2, '0')}
            </text>
          );
        })}
        {shown !== null && rhythm.total > 0 ? (
          <>
            <text x={CX} y={CX - 2} textAnchor="middle" className="chart__centre">
              {clock(shown)}
            </text>
            <text x={CX} y={CX + 14} textAnchor="middle" className="chart__tick">
              {cursor.shown === null ? t.peak : count}
            </text>
          </>
        ) : (
          <text x={CX} y={CX + 4} textAnchor="middle" className="chart__tick">
            —
          </text>
        )}
      </svg>
      <span className="sr-only" aria-live="polite">
        {cursor.focused && cursor.active !== null ? describe(cursor.active) : ''}
      </span>
    </div>
  );
}

// ── The week, as seven bars ─────────────────────────────────────────────────

export function WeekdayBars({ rhythm }: { rhythm: Rhythm }) {
  const { dict, locale } = useTranslation();
  const max = Math.max(1, ...rhythm.weekdays);
  // 5 January 2026 is a Monday.
  const name = (i: number) => new Date(Date.UTC(2026, 0, 5 + i, 12)).toLocaleDateString(intlTag(locale), { weekday: 'short', timeZone: 'UTC' });
  return (
    <ol className="chart chart--weekdays" aria-label={dict.charts.weekdayLabel}>
      {rhythm.weekdays.map((value, i) => (
        <li key={i} className={`weekday-bar ${i === rhythm.peakWeekday && value > 0 ? 'is-current' : ''}`}>
          <span className="weekday-bar__name">{name(i)}</span>
          <span className="weekday-bar__track">
            <span className="weekday-bar__fill" style={{ width: `${(value / max) * 100}%`, ['--i' as string]: i }} />
          </span>
          <span className="weekday-bar__value mono">{value}</span>
        </li>
      ))}
    </ol>
  );
}

// ── Where it went ───────────────────────────────────────────────────────────

function arc(from: number, to: number, r: number): string {
  const a0 = from * Math.PI * 2 - Math.PI / 2;
  const a1 = to * Math.PI * 2 - Math.PI / 2;
  const large = to - from > 0.5 ? 1 : 0;
  return `M${(80 + Math.cos(a0) * r).toFixed(2)} ${(80 + Math.sin(a0) * r).toFixed(2)} A${r} ${r} 0 ${large} 1 ${(80 + Math.cos(a1) * r).toFixed(2)} ${(80 + Math.sin(a1) * r).toFixed(2)}`;
}

export function PlaceDonut({ places, total }: { places: PlaceShare[]; total: number }) {
  const { dict, locale } = useTranslation();
  const t = dict.charts;
  const [lit, setLit] = useState<number | null>(null);
  // A sliver of the surface between slices, so neighbours never touch.
  const gap = places.length > 1 ? 0.008 : 0;
  let turn = 0;
  const slices = places.map((place) => {
    const from = turn + gap;
    turn += place.share;
    return { place, from, to: Math.max(from + 0.002, turn - gap) };
  });
  // A category's colour is the person's own choice, so it cannot be relied on
  // to tell two apart: every slice is also named, with its number, beside the ring.
  const colour = (place: PlaceShare) => (place.id === null ? 'var(--text-faint)' : place.color || colorFromString(place.title));
  const percent = (share: number) => new Intl.NumberFormat(intlTag(locale), { style: 'percent', maximumFractionDigits: 0 }).format(share);

  return (
    <div className="chart chart--places">
      <svg viewBox="0 0 160 160" className="donut" role="img" aria-label={t.placesLabel}>
        <circle cx="80" cy="80" r="60" className="donut__track" />
        {slices.map(({ place, from, to }, i) => (
          <path
            key={place.id ?? 'other'}
            d={arc(from, to, 60)}
            className={`donut__slice ${lit === i ? 'is-lit' : lit !== null ? 'is-dim' : ''}`}
            style={{ stroke: colour(place) }}
            onPointerEnter={() => setLit(i)}
            onPointerLeave={() => setLit(null)}
          />
        ))}
        <text x="80" y="80" textAnchor="middle" className="chart__centre">
          {lit !== null ? places[lit].count : total}
        </text>
        <text x="80" y="96" textAnchor="middle" className="chart__tick">
          {lit !== null ? percent(places[lit].share) : t.finishedWord}
        </text>
      </svg>
      <ol className="donut-legend">
        {places.map((place, i) => (
          <li
            key={place.id ?? 'other'}
            className={`donut-legend__row ${lit === i ? 'is-lit' : ''}`}
            onPointerEnter={() => setLit(i)}
            onPointerLeave={() => setLit(null)}
          >
            <span className="donut-legend__key" style={{ background: colour(place) }} />
            <span className="donut-legend__name">
              {place.icon && <span aria-hidden>{place.icon} </span>}
              {place.id === null ? t.other : place.title}
            </span>
            <span className="donut-legend__count mono">{place.count}</span>
            <span className="donut-legend__share mono">{percent(place.share)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

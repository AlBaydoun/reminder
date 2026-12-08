import { motion } from 'framer-motion';
import { AlertTriangle, CalendarRange } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState } from '../components/ui';
import { formatDuration, formatTime, isOverdue } from '../lib/format';
import { colorFromString } from '../lib/text';
import { useData } from '../store/data';
import { useTranslation, useUi } from '../store/ui';

/**
 * A fortnight of workload at a glance. The bar is minutes of estimated effort
 * against the daily capacity from settings, so an overbooked day is visible
 * days before it arrives instead of on the morning it ruins.
 */
export function TimelineView() {
  const { dict, locale } = useTranslation();
  const overview = useData((s) => s.overview);
  const items = useData((s) => s.items);
  const openDetail = useUi((s) => s.openDetail);
  const [picked, setPicked] = useState<string | null>(null);

  const forecast = overview?.forecast ?? [];
  // Headroom above the tallest bar, so its label has somewhere to sit.
  const peak = Math.max(1, ...forecast.map((d) => Math.max(d.minutes, d.capacity))) * 1.14;
  const tag = locale === 'ar' ? 'ar' : locale === 'ru' ? 'ru-RU' : 'en-GB';

  const itemsByDay = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const item of items) {
      if (item.deletedAt || item.status !== 'open' || !item.dueAt) continue;
      const date = new Date(item.dueAt);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return map;
  }, [items]);

  if (!forecast.length) {
    return (
      <div className="view view--timeline">
        <EmptyState art="calendar" icon={<CalendarRange size={34} />} title={dict.common.empty} />
      </div>
    );
  }

  // Today is open to begin with: the chart says how much, the list under it says what.
  const selectedDate = picked ?? forecast[0].date;
  const dayItems = itemsByDay.get(selectedDate) ?? [];
  const capacity = forecast[0]?.capacity ?? 240;
  const planned = forecast.reduce((sum, d) => sum + d.minutes, 0);
  const busiest = forecast.reduce((best, d) => (d.minutes > best.minutes ? d : best), forecast[0]);
  const overDays = forecast.filter((d) => d.overloaded).length;
  const dayName = (key: string, style: 'short' | 'long') => new Date(`${key}T12:00:00`).toLocaleDateString(tag, { weekday: style });
  const hours = (minutes: number) => dict.common.hours.replace('{n}', String(Math.round((minutes / 60) * 10) / 10));

  return (
    <div className="view view--timeline">
      <header className="view__head">
        <div className="grow">
          <h1 className="view__title">{dict.timeline.title}</h1>
          <p className="view__sub muted">
            {dict.timeline.capacity}: {formatDuration(capacity, dict)} / {dict.common.days.replace('{n}', '1')}
          </p>
        </div>
      </header>

      <div className="workload-stats">
        <div className="workload-stat">
          <span className="workload-stat__value mono">{planned > 0 ? formatDuration(planned, dict) : '—'}</span>
          <span className="workload-stat__label">{dict.charts.planned}</span>
        </div>
        <div className="workload-stat">
          <span className="workload-stat__value">
            {busiest.minutes > 0 ? `${dayName(busiest.date, 'long')} · ${hours(busiest.minutes)}` : '—'}
          </span>
          <span className="workload-stat__label">{dict.charts.busiest}</span>
        </div>
        <div className={`workload-stat ${overDays > 0 ? 'is-over' : ''}`}>
          <span className="workload-stat__value mono">
            {overDays > 0 && <AlertTriangle size={15} aria-hidden />} {overDays}
          </span>
          <span className="workload-stat__label">{dict.charts.overDays}</span>
        </div>
      </div>

      <section className="panel glass workload" aria-label={dict.charts.workload}>
        <div className="workload__scroll">
          <div className="workload__plot">
            {/* One line across the whole fortnight: what a day can hold. */}
            <div className="workload__capacity" style={{ bottom: `calc(var(--plot) * ${capacity / peak} + var(--axis))` }} aria-hidden>
              <span>
                {dict.timeline.capacity} · {hours(capacity)}
              </span>
            </div>
            {forecast.map((day, index) => {
              const date = new Date(`${day.date}T12:00:00`);
              const weekend = date.getDay() === 0 || date.getDay() === 6;
              const within = Math.min(day.minutes, day.capacity) / peak;
              const over = Math.max(0, day.minutes - day.capacity) / peak;
              const label = [
                date.toLocaleDateString(tag, { weekday: 'long', day: 'numeric', month: 'long' }),
                day.minutes > 0 ? formatDuration(day.minutes, dict) : dict.timeline.noWork,
                day.overloaded ? dict.timeline.overloaded : '',
              ]
                .filter(Boolean)
                .join(', ');
              return (
                <button
                  key={day.date}
                  className={`workload__day ${selectedDate === day.date ? 'is-selected' : ''} ${index === 0 ? 'is-today' : ''} ${weekend ? 'is-weekend' : ''}`}
                  onClick={() => setPicked(day.date)}
                  aria-pressed={selectedDate === day.date}
                  aria-label={label}
                  title={label}
                >
                  <span className="workload__track">
                    {day.minutes > 0 && (
                      <span className="workload__value mono" style={{ bottom: `calc(${(within + over) * 100}% + ${over > 0 ? 8 : 5}px)` }}>
                        {hours(day.minutes)}
                      </span>
                    )}
                    {/* The part past capacity is hatched as well as red, so it reads without colour. */}
                    {over > 0 && (
                      <span className="workload__over" style={{ height: `${over * 100}%`, bottom: `calc(${within * 100}% + 2px)`, ['--i' as string]: index }} />
                    )}
                    <span className="workload__bar" style={{ height: `${Math.max(day.minutes > 0 ? 1.5 : 0.6, within * 100)}%`, ['--i' as string]: index }} />
                  </span>
                  <span className="workload__weekday">{index === 0 ? dict.heatmap.today : dayName(day.date, 'short')}</span>
                  <span className="workload__date mono">{date.getDate()}</span>
                  <span className="workload__count">
                    {day.overdue > 0 ? (
                      <span className="workload__overdue">
                        <AlertTriangle size={10} aria-hidden /> {day.overdue}
                      </span>
                    ) : day.count > 0 ? (
                      <span className="mono">{day.count}</span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {selectedDate && (
        <motion.section
          key={selectedDate}
          className="panel glass workload-day"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <header className="panel__head">
            <h2>
              {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(tag, { weekday: 'long', day: 'numeric', month: 'long' })}
            </h2>
          </header>
          {dayItems.length === 0 ? (
            <p className="muted">{dict.timeline.noWork}</p>
          ) : (
            dayItems
              .sort((a, b) => (a.dueAt ?? '').localeCompare(b.dueAt ?? ''))
              .map((item) => (
                <div
                  key={item.id}
                  className={`task-line ${isOverdue(item) ? 'is-overdue' : ''}`}
                  onClick={() => openDetail(item.id)}
                >
                  <span
                    className="task-line__dot"
                    style={{ background: item.color || colorFromString(item.title) }}
                  />
                  <span className="mono faint">{item.dueAt ? formatTime(item.dueAt, locale) : ''}</span>
                  <span className="grow truncate">
                    {item.icon} {item.title}
                  </span>
                  {item.effortMinutes > 0 && (
                    <span className="chip chip--tiny">{formatDuration(item.effortMinutes, dict)}</span>
                  )}
                </div>
              ))
          )}
        </motion.section>
      )}
    </div>
  );
}

import { motion } from 'framer-motion';
import { Activity, AlertTriangle, Copy, GitBranch, Info, Merge } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/ui';
import { api } from '../lib/api';
import type { DuplicateGroup } from '../lib/types';
import { useData } from '../store/data';
import { HourClock, PlaceDonut, WeekBars, WeekdayBars } from '../components/charts/InsightCharts';
import { intlTag } from '../i18n';
import { placeBreakdown, rhythm as rhythmOf, weeklyTotals } from '../lib/stats';
import { colorFromString } from '../lib/text';
import { useProgress } from '../store/progress';
import { useTranslation, useUi } from '../store/ui';

const SEVERITY_ICON = {
  info: Info,
  warn: AlertTriangle,
  urgent: AlertTriangle,
} as const;

/** Everything the reasoning engine noticed, with the evidence behind it. */
export function InsightsView() {
  const { dict, locale } = useTranslation();
  const overview = useData((s) => s.overview);
  const items = useData((s) => s.items);
  const deleteItem = useData((s) => s.deleteItem);
  const openDetail = useUi((s) => s.openDetail);
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([]);

  useEffect(() => {
    api.duplicates().then(setDuplicates).catch(() => setDuplicates([]));
  }, [items.length]);

  const insights = overview?.insights ?? [];
  // The progress engine's streak, so this matches Today and Progress exactly.
  const progress = useProgress((s) => s.progress);
  const timeZone = useProgress((s) => s.timeZone);
  const charts = useMemo(() => {
    if (!progress) return null;
    const byId = new Map(items.map((i) => [i.id, i]));
    // The top-level category a task sits in; a top-level task is its own place.
    const rootOf = (id: string) => {
      let node = byId.get(id);
      for (let guard = 0; node?.parentId && byId.has(node.parentId) && guard < 64; guard++) node = byId.get(node.parentId);
      return node ? { id: node.id, title: node.title, icon: node.icon, color: node.color || colorFromString(node.title) } : null;
    };
    return {
      weeks: weeklyTotals(progress, 12, timeZone),
      rhythm: rhythmOf(progress, 90, timeZone),
      places: placeBreakdown(progress, { timeZone, rootOf }),
    };
  }, [progress, items, timeZone]);
  // A date in an insight arrives as 2026-12-09; say it the way a person would.
  const say = (value: unknown) =>
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00Z`).toLocaleDateString(intlTag(locale), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
      : String(value);
  const cycles = overview?.dependencies.cycles ?? [];
  const titleFor = (id: string) => items.find((i) => i.id === id)?.title ?? id.slice(0, 6);

  return (
    <div className="view view--insights">
      <header className="view__head">
        <div className="grow">
          <h1 className="view__title">{dict.insight.title}</h1>
          <p className="view__sub muted">{dict.focus.subtitle}</p>
        </div>
      </header>

      {charts && progress && progress.totals.completed > 0 ? (
        <div className="chart-grid">
          <section className="panel glass chart-card chart-card--wide" aria-labelledby="chart-weeks">
            <header className="chart-card__head">
              <h2 id="chart-weeks">{dict.charts.weeksTitle}</h2>
            </header>
            <WeekBars weeks={charts.weeks} />
          </section>

          <section className="panel glass chart-card" aria-labelledby="chart-rhythm">
            <header className="chart-card__head">
              <h2 id="chart-rhythm">{dict.charts.rhythmTitle}</h2>
              <span className="faint">{dict.charts.rhythmSub}</span>
            </header>
            <div className="chart-rhythm">
              <HourClock rhythm={charts.rhythm} />
              <WeekdayBars rhythm={charts.rhythm} />
            </div>
          </section>

          <section className="panel glass chart-card" aria-labelledby="chart-places">
            <header className="chart-card__head">
              <h2 id="chart-places">{dict.charts.placesTitle}</h2>
              <span className="faint">{dict.charts.placesSub}</span>
            </header>
            {charts.places.total > 0 ? (
              <PlaceDonut places={charts.places.places} total={charts.places.total} />
            ) : (
              <p className="faint chart-card__empty">{dict.charts.empty}</p>
            )}
          </section>
        </div>
      ) : (
        progress && <p className="faint chart-card__empty panel glass">{dict.charts.empty}</p>
      )}

      {insights.length > 0 && <h2 className="insights-heading">{dict.charts.noticed}</h2>}

      {insights.length === 0 && duplicates.length === 0 ? (
        !progress || progress.totals.completed === 0 ? <EmptyState art="chart" icon={<Activity size={34} />} title={dict.insight.none} /> : null
      ) : (
        <div className="insight-grid">
          {insights.map((insight, index) => {
            const Icon = SEVERITY_ICON[insight.severity];
            const template = dict.insight[insight.code as keyof typeof dict.insight];
            const text =
              typeof template === 'string'
                ? Object.entries(insight.values).reduce(
                    (acc, [key, value]) => acc.replace(`{${key}}`, say(value)),
                    template,
                  )
                : insight.code;

            return (
              <motion.article
                key={insight.code}
                className={`insight-card glass is-${insight.severity}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
              >
                <Icon size={18} className="insight-card__icon" />
                <div className="grow">
                  <p className="insight-card__text">{text}</p>
                  {insight.itemIds && insight.itemIds.length > 0 && (
                    <div className="insight-card__items">
                      {insight.itemIds.slice(0, 6).map((id) => (
                        <button key={id} className="chip chip--action" onClick={() => openDetail(id)}>
                          {titleFor(id)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {cycles.length > 0 && (
        <section className="panel glass">
          <header className="panel__head" style={{ color: 'var(--warn)' }}>
            <GitBranch size={17} />
            <h2>{dict.insight.dependency_cycle.replace('{count}', String(cycles.length))}</h2>
          </header>
          {cycles.map((cycle, index) => (
            <p key={index} className="cycle-line">
              {cycle.map((id) => titleFor(id)).join(' → ')}
            </p>
          ))}
        </section>
      )}

      {duplicates.length > 0 && (
        <section className="panel glass">
          <header className="panel__head">
            <Copy size={17} />
            <h2>{dict.insight.possible_duplicates.replace('{count}', String(duplicates.length)).replace('{example}', '')}</h2>
          </header>
          {duplicates.map((group) => (
            <div key={group.ids.join()} className="duplicate-row">
              <Merge size={15} className="faint" />
              <div className="grow">
                {group.titles.map((title, index) => (
                  <button key={group.ids[index]} className="chip chip--action" onClick={() => openDetail(group.ids[index])}>
                    {title}
                  </button>
                ))}
              </div>
              <span className="mono faint">{Math.round(group.similarity * 100)}%</span>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => void deleteItem(group.ids[group.ids.length - 1])}
              >
                {dict.common.delete}
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

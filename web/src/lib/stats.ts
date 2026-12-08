import { addDays, dayKeyOf, hourOf, type Progress } from './progress';

/**
 * The numbers behind the Insights charts.
 *
 * All of it is read from the progress engine's ledger — the events that
 * counted — so a chart can never disagree with the XP bar, the heatmap or
 * the weekly recap about what was done and when.
 */

const weekdayIndex = (key: string) => (new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
const mondayOf = (key: string) => addDays(key, -weekdayIndex(key));

export interface WeekTotal {
  /** The Monday the week starts on. */
  from: string;
  completed: number;
  focusMinutes: number;
  xp: number;
  current: boolean;
}

/** The last `weeks` Monday-to-Sunday weeks, oldest first, the current one last. */
export function weeklyTotals(progress: Progress, weeks = 12, timeZone = 'UTC', now = new Date()): WeekTotal[] {
  const thisMonday = mondayOf(dayKeyOf(now, timeZone));
  return Array.from({ length: weeks }, (_, i) => {
    const from = addDays(thisMonday, -7 * (weeks - 1 - i));
    const total: WeekTotal = { from, completed: 0, focusMinutes: 0, xp: 0, current: i === weeks - 1 };
    for (let d = 0; d < 7; d++) {
      const day = progress.days[addDays(from, d)];
      if (!day) continue;
      total.completed += day.completed;
      total.focusMinutes += day.focusMinutes;
      total.xp += day.xp;
    }
    return total;
  });
}

export interface Rhythm {
  /** Completions in each hour of the day, 0–23, in the person's own time zone. */
  hours: number[];
  /** Completions on each weekday, Monday first. */
  weekdays: number[];
  total: number;
  /** The busiest hour and weekday, or null with nothing to go on. */
  peakHour: number | null;
  peakWeekday: number | null;
}

/** When things get finished, over the last `days` days. */
export function rhythm(progress: Progress, days = 90, timeZone = 'UTC', now = new Date()): Rhythm {
  const from = addDays(dayKeyOf(now, timeZone), -(days - 1));
  const hours = new Array<number>(24).fill(0);
  const weekdays = new Array<number>(7).fill(0);
  let total = 0;
  for (const entry of progress.ledger) {
    if (entry.kind === 'focus' || entry.day < from) continue;
    hours[hourOf(entry.at, timeZone)]++;
    weekdays[weekdayIndex(entry.day)]++;
    total++;
  }
  // Ties go to the earlier hour and day, so the answer does not flicker.
  const peak = (list: number[]) => (total === 0 ? null : list.indexOf(Math.max(...list)));
  return { hours, weekdays, total, peakHour: peak(hours), peakWeekday: peak(weekdays) };
}

export interface PlaceShare {
  /** The category's id, or null for "everything else". */
  id: string | null;
  title: string;
  icon: string;
  color: string;
  count: number;
  share: number;
}

export interface PlaceOptions {
  days?: number;
  timeZone?: string;
  now?: Date;
  /** At most this many named places; the rest are folded together. */
  limit?: number;
  /** The top-level category an item sits in (itself, if it is top-level). Null when the item is gone. */
  rootOf(itemId: string): { id: string; title: string; icon: string; color: string } | null;
}

/**
 * Where finished work went, by top-level category, biggest first. Small
 * categories past the limit are folded into one "everything else" — a ring
 * with a dozen slivers tells nobody anything.
 */
export function placeBreakdown(progress: Progress, options: PlaceOptions): { places: PlaceShare[]; total: number } {
  const { days = 30, timeZone = 'UTC', now = new Date(), limit = 5 } = options;
  const from = addDays(dayKeyOf(now, timeZone), -(days - 1));
  const counts = new Map<string, PlaceShare>();
  let total = 0;
  let gone = 0;
  for (const entry of progress.ledger) {
    if (entry.kind === 'focus' || entry.day < from) continue;
    total++;
    const root = entry.itemId ? options.rootOf(entry.itemId) : null;
    if (!root) {
      gone++;
      continue;
    }
    const place = counts.get(root.id) ?? { ...root, count: 0, share: 0 };
    place.count++;
    counts.set(root.id, place);
  }
  const ranked = [...counts.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
  const named = ranked.slice(0, limit);
  const rest = ranked.slice(limit).reduce((sum, p) => sum + p.count, 0) + gone;
  const places = rest > 0 ? [...named, { id: null, title: '', icon: '', color: '', count: rest, share: 0 }] : named;
  for (const place of places) place.share = total ? place.count / total : 0;
  return { places, total };
}

/**
 * A round number at or above `value` to top the axis with — and an even one,
 * so the gridline halfway up is a whole number of tasks too.
 */
export function niceCeil(value: number): number {
  if (value <= 4) return 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  for (const m of [1, 1.2, 1.4, 1.6, 1.8, 2, 3, 4, 5, 6, 8, 10]) {
    const top = Math.round(m * magnitude * 10) / 10;
    if (top >= value && top % 2 === 0) return top;
  }
  return 10 * magnitude;
}

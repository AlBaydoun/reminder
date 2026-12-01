import { addDays, dayKeyOf, type Progress } from './progress';
import type { Item, Recurrence } from './types';

/**
 * Repeating tasks, read as habits.
 *
 * A habit is only as good as how honestly it is scored, so the rules are
 * plain: each scheduled day is an occurrence; a completion covers one
 * occurrence, at most one period early or late; a streak is the run of
 * covered occurrences up to today, and today still being open never breaks
 * it. The counted completions come from the progress engine's ledger, so
 * ticking a habit, unticking and ticking again is one completion here too.
 */

export type DayState = 'done' | 'missed' | 'due' | 'upcoming' | 'rest' | 'extra';

export interface HabitStats {
  item: Item;
  /** Consecutive covered occurrences, ending with the latest one due. */
  streak: number;
  best: number;
  /** Share of the last 30 days' occurrences that were covered, 0..1. Null with none due yet. */
  rate: number | null;
  scheduled30: number;
  covered30: number;
  /** Monday to Sunday of this week. */
  week: Array<{ date: string; state: DayState }>;
  /** The last twelve weeks, oldest first, Monday-aligned, for the strip. */
  strip: Array<{ date: string; state: DayState }>;
  doneToday: boolean;
  dueToday: boolean;
}

const weekdayOf = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay(); // 0 = Sunday, as in Recurrence.byWeekday
const dayNumber = (key: string) => Math.round(Date.parse(`${key}T12:00:00Z`) / 86_400_000);
const parts = (key: string) => key.split('-').map(Number) as [number, number, number];
const lastDayOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Whether a repeat rule falls on a calendar day. `anchor` fixes the phase of every-other-week and the like. */
export function scheduledOn(rule: Recurrence, anchor: string, day: string): boolean {
  if (rule.exceptions?.includes(day)) return false;
  if (rule.until && day > rule.until.slice(0, 10)) return false;
  const interval = Math.max(1, rule.interval || 1);
  const mod = (n: number) => ((n % interval) + interval) % interval;
  const [ay, am, ad] = parts(anchor);
  const [y, m, d] = parts(day);

  switch (rule.freq) {
    case 'minutely':
    case 'hourly':
      return true;
    case 'daily':
      return mod(dayNumber(day) - dayNumber(anchor)) === 0;
    case 'weekly': {
      const weekdays = rule.byWeekday?.length ? rule.byWeekday : [weekdayOf(anchor)];
      if (!weekdays.includes(weekdayOf(day))) return false;
      // Weeks counted Monday to Sunday, so "every other week" keeps its phase.
      const monday = (key: string) => dayNumber(key) - ((weekdayOf(key) + 6) % 7);
      return mod(Math.round((monday(day) - monday(anchor)) / 7)) === 0;
    }
    case 'monthly': {
      if (mod((y - ay) * 12 + (m - am)) !== 0) return false;
      const last = lastDayOfMonth(y, m);
      const wanted = rule.byMonthDay?.length ? rule.byMonthDay : [ad];
      // "The 31st" in a 30-day month falls on its last day rather than vanishing.
      return wanted.some((w) => (w > 0 ? Math.min(w, last) === d : last + 1 + w === d));
    }
    case 'yearly': {
      if (mod(y - ay) !== 0) return false;
      const months = rule.byMonth?.length ? rule.byMonth : [am];
      if (!months.includes(m)) return false;
      const wanted = rule.byMonthDay?.length ? rule.byMonthDay : [ad];
      return wanted.some((w) => Math.min(w, lastDayOfMonth(y, m)) === d);
    }
    default:
      return false;
  }
}

export interface HabitOptions {
  timeZone?: string;
  now?: Date;
  /** How far back to look, in days. */
  horizon?: number;
}

export function habitStats(item: Item, progress: Progress, options: HabitOptions = {}): HabitStats | null {
  const rule = item.recurrence;
  if (!rule) return null;
  const timeZone = options.timeZone ?? 'UTC';
  const now = options.now ?? new Date();
  const horizon = options.horizon ?? 180;
  const today = dayKeyOf(now, timeZone);
  const anchor = dayKeyOf(item.dueAt ?? item.createdAt, timeZone);
  // Nothing was due before the habit existed: days before it was made are
  // not missed days.
  const created = dayKeyOf(item.createdAt, timeZone);
  const start = [addDays(today, -horizon), created].sort()[1];

  // Counted completions of this item, as day keys, oldest first.
  const completions = progress.ledger
    .filter((e) => e.itemId === item.id && e.kind !== 'focus')
    .map((e) => e.day)
    .filter((d) => d >= start && d <= today)
    .sort();
  const doneDays = new Set(completions);

  // Every scheduled day in the window, and a little past today for the week view.
  const until = addDays(today, 7);
  const occurrences: string[] = [];
  for (let d = start; d <= until; d = addDays(d, 1)) if (scheduledOn(rule, anchor, d)) occurrences.push(d);

  // Pair completions with occurrences. Each completion covers one occurrence,
  // the nearest uncovered one it can reach: from the day after the previous
  // occurrence up to the day before the next — early or late by at most a period.
  const covered = new Set<string>();
  const used = new Array<boolean>(completions.length).fill(false);
  occurrences.forEach((occ, i) => {
    if (occ > today) return;
    const from = i > 0 ? addDays(occurrences[i - 1], 1) : addDays(occ, -7);
    const to = i + 1 < occurrences.length ? addDays(occurrences[i + 1], -1) : occ;
    let pick = -1;
    let best = Infinity;
    completions.forEach((c, j) => {
      if (used[j] || c < from || c > to) return;
      const distance = Math.abs(dayNumber(c) - dayNumber(occ));
      if (distance < best) {
        best = distance;
        pick = j;
      }
    });
    if (pick >= 0) {
      used[pick] = true;
      covered.add(occ);
    }
  });

  const past = occurrences.filter((o) => o <= today);
  const dueToday = past[past.length - 1] === today;
  const todayCovered = covered.has(today);

  // The streak runs back from the latest occurrence; today still open does not break it.
  let streak = 0;
  for (let i = past.length - 1; i >= 0; i--) {
    if (past[i] === today && !todayCovered) continue;
    if (!covered.has(past[i])) break;
    streak++;
  }
  let best = 0;
  let run = 0;
  for (const occ of past) {
    if (occ === today && !todayCovered) continue;
    run = covered.has(occ) ? run + 1 : 0;
    best = Math.max(best, run);
  }

  const since30 = addDays(today, -29);
  const window30 = past.filter((o) => o >= since30 && !(o === today && !todayCovered));
  const covered30 = window30.filter((o) => covered.has(o)).length;

  const occurrenceSet = new Set(occurrences);
  const stateOf = (date: string): DayState => {
    const scheduled = occurrenceSet.has(date);
    if (date > today) return scheduled ? 'upcoming' : 'rest';
    if (scheduled) {
      if (covered.has(date)) return 'done';
      return date === today ? 'due' : 'missed';
    }
    return doneDays.has(date) ? 'extra' : 'rest';
  };

  const monday = addDays(today, -((weekdayOf(today) + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    return { date, state: stateOf(date) };
  });
  const stripStart = addDays(monday, -77);
  const strip = Array.from({ length: 84 }, (_, i) => {
    const date = addDays(stripStart, i);
    return { date, state: stateOf(date) };
  });

  return {
    item,
    streak,
    best,
    rate: window30.length ? covered30 / window30.length : null,
    scheduled30: window30.length,
    covered30,
    week,
    strip,
    doneToday: doneDays.has(today),
    dueToday,
  };
}

/** The repeating tasks worth showing as habits: open, and repeating by the day or slower. */
export function habitItems(items: Item[]): Item[] {
  const parents = new Set(items.map((i) => i.parentId).filter(Boolean));
  return items.filter(
    (i) => i.recurrence && i.status === 'open' && !i.deletedAt && !parents.has(i.id),
  );
}

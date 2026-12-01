import {
  addDays,
  computeProgress,
  dayKeyOf,
  hourOf,
  levelForXp,
  tierFor,
  type Achievement,
  type TierKey,
} from './progress';
import type { HistoryEvent } from './types';

/**
 * A week, told back as a story.
 *
 * Everything here comes from the progress engine's ledger — the events that
 * actually counted — so the recap can never disagree with the XP bar: a task
 * ticked, unticked and ticked again is one task here too.
 */

export interface RecapDay {
  date: string;
  /** 0 = Monday … 6 = Sunday. */
  weekday: number;
  completed: number;
  focusMinutes: number;
  xp: number;
}

export interface RecapPlace {
  id: string | null;
  title: string;
  icon: string;
  count: number;
}

export interface WeeklyRecap {
  from: string;
  to: string;
  days: RecapDay[];
  completed: number;
  /** The seven days before, for "more than last week". Null when there was no activity at all before. */
  previousCompleted: number | null;
  xp: number;
  focusMinutes: number;
  sessions: number;
  keptSessions: number;
  bestDay: RecapDay | null;
  /** The hour most things were finished in, or null with fewer than three to go on. */
  bestHour: number | null;
  /** Where the finished things lived: their top-level category. */
  places: RecapPlace[];
  achievements: Achievement[];
  levelFrom: number;
  levelTo: number;
  tierFrom: TierKey;
  tierTo: TierKey;
  streak: { current: number; longest: number };
  /** Nothing happened: the story would be all zeros, so it is not offered. */
  empty: boolean;
}

export interface RecapOptions {
  timeZone?: string;
  /** The last day of the week to tell, YYYY-MM-DD. Defaults to today. */
  endDay?: string;
  now?: Date;
  dailyGoal?: number;
  /** The top-level category an item sits in, so the recap can say where the work went. */
  rootOf?: (itemId: string) => { id: string; title: string; icon: string } | null;
}

const weekdayOf = (key: string) => (new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7;

/**
 * The last day of the most recent complete Monday–Sunday week: yesterday on a
 * Monday, last Sunday on any other day.
 */
export function lastFullWeekEnd(now = new Date(), timeZone = 'UTC'): string {
  const today = dayKeyOf(now, timeZone);
  return addDays(today, -(weekdayOf(today) + 1));
}

export function weeklyRecap(events: HistoryEvent[], options: RecapOptions = {}): WeeklyRecap {
  const timeZone = options.timeZone ?? 'UTC';
  const now = options.now ?? new Date();
  const to = options.endDay ?? dayKeyOf(now, timeZone);
  const from = addDays(to, -6);
  const previousFrom = addDays(from, -7);

  // Only what had happened by the end of the week counts, so a recap of last
  // week told on Wednesday does not include Monday and Tuesday.
  const endInstant = Math.min(now.getTime(), Date.parse(`${addDays(to, 1)}T00:00:00Z`) + 14 * 3600_000);
  const inScope = events.filter((e) => {
    const t = Date.parse(e.at);
    return Number.isFinite(t) && t <= endInstant && dayKeyOf(e.at, timeZone) <= to;
  });
  const progress = computeProgress(inScope, { timeZone, now: new Date(endInstant), dailyGoal: options.dailyGoal });
  const ledger = [...progress.ledger].reverse(); // oldest first

  const days: RecapDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(from, i);
    return { date, weekday: weekdayOf(date), completed: 0, focusMinutes: 0, xp: 0 };
  });
  const byDate = new Map(days.map((d) => [d.date, d]));

  let xpBefore = 0;
  let previousCompleted = 0;
  let anythingBefore = false;
  let sessions = 0;
  let keptSessions = 0;
  const hours = new Array<number>(24).fill(0);
  const places = new Map<string, RecapPlace>();

  for (const entry of ledger) {
    if (entry.day < from) {
      anythingBefore = true;
      if (entry.day >= previousFrom && entry.kind !== 'focus') previousCompleted++;
      continue;
    }
    const day = byDate.get(entry.day);
    if (!day) continue;
    if (entry.kind === 'focus') {
      sessions++;
      if (entry.finished) {
        keptSessions++;
        day.focusMinutes += Math.max(0, entry.minutes ?? 0);
      }
      continue;
    }
    day.completed++;
    hours[hourOf(entry.at, timeZone)]++;
    // Grouped by top-level category; a task with none is grouped by its name,
    // so five separate "Gym" tasks read as one place, not five.
    const root = entry.itemId ? options.rootOf?.(entry.itemId) : null;
    const key = root ? `root:${root.id}` : `name:${entry.title.trim().toLowerCase() || entry.itemId}`;
    const place = places.get(key) ?? {
      id: root?.id ?? entry.itemId,
      title: root?.title ?? entry.title,
      icon: root?.icon ?? entry.icon,
      count: 0,
    };
    place.count++;
    places.set(key, place);
  }

  const completed = days.reduce((sum, d) => sum + d.completed, 0);
  // XP by day comes from the engine's day totals, which include the bonus
  // quests paid — the events alone would come up short of the XP bar.
  for (const [date, bucket] of Object.entries(progress.days)) {
    if (date < from) {
      xpBefore += bucket.xp;
      continue;
    }
    const day = byDate.get(date);
    if (day) day.xp = bucket.xp;
  }
  const xp = days.reduce((sum, d) => sum + d.xp, 0);
  const focusMinutes = days.reduce((sum, d) => sum + d.focusMinutes, 0);

  // Ties go to the earlier day: "Tuesday" is a better story than "Sunday" when
  // they were equal, and it keeps the answer stable.
  const bestDay = days.reduce<RecapDay | null>((best, d) => (d.completed > (best?.completed ?? 0) ? d : best), null);

  let bestHour: number | null = null;
  if (completed >= 3) {
    let max = 0;
    hours.forEach((n, h) => {
      if (n > max) {
        max = n;
        bestHour = h;
      }
    });
  }

  const levelFrom = levelForXp(xpBefore);
  const levelTo = levelForXp(xpBefore + xp);
  const achievements = progress.achievements.filter(
    (a) => a.unlockedAt && dayKeyOf(a.unlockedAt, timeZone) >= from && dayKeyOf(a.unlockedAt, timeZone) <= to,
  );

  return {
    from,
    to,
    days,
    completed,
    previousCompleted: anythingBefore ? previousCompleted : null,
    xp,
    focusMinutes,
    sessions,
    keptSessions,
    bestDay,
    bestHour,
    places: [...places.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)).slice(0, 3),
    achievements,
    levelFrom,
    levelTo,
    tierFrom: tierFor(levelFrom).key,
    tierTo: tierFor(levelTo).key,
    streak: { current: progress.streak.current, longest: progress.streak.longest },
    empty: completed === 0 && sessions === 0,
  };
}

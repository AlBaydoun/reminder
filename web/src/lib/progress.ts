import { chooseQuests, measureQuests, QUEST_XP, SWEEP_XP, type QuestId, type QuestState } from './quests';
import type { HistoryEvent } from './types';

/**
 * Progress, derived — never stored.
 *
 * Everything here is a pure function of the activity log. There is no XP
 * column to drift, no streak counter to repair after a bug, nothing to
 * migrate: replay the log and the answer comes out the same on every device,
 * offline or on.
 *
 * The game exists to make the real thing — finishing what you meant to do —
 * feel good. So the rules reward the work rather than the clicking: a reopened
 * task takes its points back, a repeating task counts once a day however many
 * times it is ticked, and an abandoned focus session earns nothing.
 */

const DAY = 24 * 60 * 60_000;

// ── Levels ──────────────────────────────────────────────────────────────────

/** XP needed to *reach* a level. Level 1 is where everyone starts. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(60 * Math.pow(level - 1, 1.6));
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp && level < 999) level++;
  return level;
}

/**
 * The tiers the companion grows through. Named for the app's own sky rather
 * than for anyone else's game.
 */
export const TIERS = [
  { from: 1, key: 'spark' },
  { from: 3, key: 'ember' },
  { from: 6, key: 'comet' },
  { from: 10, key: 'star' },
  { from: 15, key: 'nova' },
  { from: 22, key: 'pulsar' },
  { from: 30, key: 'nebula' },
  { from: 40, key: 'galaxy' },
] as const;

export type TierKey = (typeof TIERS)[number]['key'];

export function tierFor(level: number): { key: TierKey; index: number } {
  let index = 0;
  TIERS.forEach((tier, i) => {
    if (level >= tier.from) index = i;
  });
  return { key: TIERS[index].key, index };
}

// ── XP ──────────────────────────────────────────────────────────────────────

/**
 * What finishing something is worth.
 *
 * Effort counts most, because a three-hour task and a thirty-second one
 * should not score the same; priority and difficulty nudge it. Every
 * completion is worth at least something — nothing you finish is worthless.
 */
export function xpForCompletion(event: Pick<HistoryEvent, 'effortMinutes' | 'priority' | 'energy'>): number {
  const base = 10;
  const effort = Math.min(30, Math.floor(Math.max(0, event.effortMinutes ?? 0) / 6));
  // Priority runs 0 (lowest) to 4 (critical) with 2 as the default, so the
  // default earns no adjustment either way. `??` rather than `||`: a genuine
  // priority of 0 must not be mistaken for "unset" and read as neutral.
  const priority = (Math.max(0, Math.min(4, event.priority ?? 2)) - 2) * 3;
  const hard = (event.energy ?? 3) >= 4 ? 5 : 0;
  return Math.max(5, base + effort + priority + hard);
}

/** A finished focus session: a point per two minutes, so an hour is worth a hard task. */
export function xpForFocus(minutes: number, finished: boolean): number {
  if (!finished) return 0;
  return Math.min(60, Math.floor(minutes / 2));
}

// ── Days, in the user's own time zone ──────────────────────────────────────

function dayFormatter(timeZone: string) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' });
  }
}

function hourFormatter(timeZone: string) {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' });
  } catch {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: '2-digit', hourCycle: 'h23' });
  }
}

const weekdayFormatter = (timeZone: string) => {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' });
  } catch {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' });
  }
};

/** The calendar day an instant falls on, in the given zone (YYYY-MM-DD). */
export function dayKeyOf(at: string | Date, timeZone = 'UTC'): string {
  return dayFormatter(timeZone).format(typeof at === 'string' ? new Date(at) : at);
}

/** The hour of the day (0–23) an instant falls on, in the given zone. */
export function hourOf(at: string | Date, timeZone = 'UTC'): number {
  return Number(hourFormatter(timeZone).format(typeof at === 'string' ? new Date(at) : at)) % 24;
}

/** Shift a YYYY-MM-DD key by whole days, without touching time zones again. */
export function addDays(key: string, days: number): string {
  const ms = Date.parse(`${key}T12:00:00Z`) + days * DAY;
  return new Date(ms).toISOString().slice(0, 10);
}

// ── Achievements ────────────────────────────────────────────────────────────

export type AchievementId =
  | 'firstStep' | 'tenDown' | 'fifty' | 'century' | 'thousand'
  | 'streak3' | 'streak7' | 'streak30' | 'streak100'
  | 'deepDive' | 'earlyBird' | 'nightOwl'
  | 'firstFocus' | 'focus10h' | 'focus50h'
  | 'weekend' | 'goalWeek' | 'comeback'
  | 'level5' | 'level10' | 'level20'
  | 'questSweep' | 'quest25';

export interface Achievement {
  id: AchievementId;
  unlocked: boolean;
  /** When the log crossed the line, so an unlock has a real date. */
  unlockedAt: string | null;
  /** 0..1, for the locked ones. */
  progress: number;
  /** Rarer ones glow differently. */
  tier: 'bronze' | 'silver' | 'gold';
}

export const ACHIEVEMENT_ORDER: Array<{ id: AchievementId; tier: Achievement['tier'] }> = [
  { id: 'firstStep', tier: 'bronze' },
  { id: 'tenDown', tier: 'bronze' },
  { id: 'fifty', tier: 'silver' },
  { id: 'century', tier: 'silver' },
  { id: 'thousand', tier: 'gold' },
  { id: 'streak3', tier: 'bronze' },
  { id: 'streak7', tier: 'silver' },
  { id: 'streak30', tier: 'gold' },
  { id: 'streak100', tier: 'gold' },
  { id: 'deepDive', tier: 'silver' },
  { id: 'earlyBird', tier: 'bronze' },
  { id: 'nightOwl', tier: 'bronze' },
  { id: 'firstFocus', tier: 'bronze' },
  { id: 'focus10h', tier: 'silver' },
  { id: 'focus50h', tier: 'gold' },
  { id: 'weekend', tier: 'bronze' },
  { id: 'goalWeek', tier: 'silver' },
  { id: 'comeback', tier: 'silver' },
  { id: 'level5', tier: 'bronze' },
  { id: 'level10', tier: 'silver' },
  { id: 'level20', tier: 'gold' },
  { id: 'questSweep', tier: 'silver' },
  { id: 'quest25', tier: 'gold' },
];

// ── The whole picture ───────────────────────────────────────────────────────

export interface Progress {
  xp: number;
  level: number;
  tier: { key: TierKey; index: number };
  /** XP earned since this level began, and how much this level needs in all. */
  levelInto: number;
  levelSpan: number;
  streak: {
    current: number;
    longest: number;
    /** Banked days that keep a streak alive through a miss. */
    freezes: number;
    /** Days a freeze was spent, so the heatmap can show them. */
    frozenDays: string[];
    /** Has today counted yet? An unfinished today does not break anything. */
    todayDone: boolean;
  };
  today: { completed: number; goal: number; xp: number; focusMinutes: number };
  totals: { completed: number; focusMinutes: number; focusSessions: number; activeDays: number; questsDone: number; sweeps: number };
  /** Today's three quests, how far along each is, and whether all three are done. */
  quests: { day: string; list: QuestState[]; swept: boolean };
  /** Every day with activity: completions, XP and whether a freeze held it. */
  days: Record<string, { completed: number; xp: number; focusMinutes: number }>;
  achievements: Achievement[];
  /** The counted events, newest first, with what each was worth. */
  ledger: Array<HistoryEvent & { xp: number; day: string }>;
}

export interface ProgressOptions {
  timeZone?: string;
  /** Completions a day that count as a good day. */
  dailyGoal?: number;
  now?: Date;
}

/** At most this many freezes can be banked; more would make streaks meaningless. */
const MAX_FREEZES = 2;
/** One freeze is earned for every this-many days of streak. */
const FREEZE_EVERY = 7;

export function computeProgress(events: HistoryEvent[], options: ProgressOptions = {}): Progress {
  const timeZone = options.timeZone ?? 'UTC';
  const goal = Math.max(1, options.dailyGoal ?? 3);
  const now = options.now ?? new Date();
  const toDay = dayFormatter(timeZone);
  const toHour = hourFormatter(timeZone);
  const toWeekday = weekdayFormatter(timeZone);
  const dayOf = (iso: string) => toDay.format(new Date(iso));
  const todayKey = toDay.format(now);

  // Oldest first: the rules below are about order.
  const sorted = [...events]
    .filter((e) => Number.isFinite(Date.parse(e.at)) && Date.parse(e.at) <= now.getTime())
    .sort((a, b) => a.at.localeCompare(b.at));

  // ── 1. Decide which events count ──────────────────────────────────────
  //
  // A reopen cancels the most recent uncancelled completion of the same item:
  // tick, untick, tick again is one completion, not three. A repeating task
  // counts once per item per day, however many times it is rolled forward.
  const counted = new Map<number, boolean>();
  const openCompletion = new Map<string, number[]>();
  const recurredOn = new Set<string>();

  sorted.forEach((event, index) => {
    if (event.kind === 'completed' && event.itemId) {
      counted.set(index, true);
      const stack = openCompletion.get(event.itemId) ?? [];
      stack.push(index);
      openCompletion.set(event.itemId, stack);
    } else if (event.kind === 'reopened' && event.itemId) {
      const stack = openCompletion.get(event.itemId);
      const last = stack?.pop();
      if (last !== undefined) counted.set(last, false);
    } else if (event.kind === 'recurred' && event.itemId) {
      const key = `${event.itemId}|${dayOf(event.at)}`;
      if (!recurredOn.has(key)) {
        recurredOn.add(key);
        counted.set(index, true);
      }
    } else if (event.kind === 'focus') {
      counted.set(index, true);
    }
  });

  // ── 2. Walk the log in order, accumulating everything ─────────────────
  const days: Progress['days'] = {};
  const ledger: Progress['ledger'] = [];
  const unlocks = new Map<AchievementId, string>();
  const unlock = (id: AchievementId, at: string) => {
    if (!unlocks.has(id)) unlocks.set(id, at);
  };

  let xp = 0;
  let completed = 0;
  let focusMinutes = 0;
  let focusSessions = 0;
  let lastActiveDay: string | null = null;
  let questsDone = 0;
  let sweeps = 0;
  const hourOfIso = (iso: string) => Number(toHour.format(new Date(iso))) % 24;
  const questDays = new Map<
    string,
    { ids: QuestId[]; done: Set<QuestId>; doneAt: Map<QuestId, string>; swept: boolean; events: Array<HistoryEvent & { day: string; hour: number }> }
  >();
  // The quests a day draws depend on the month before it; handing over only
  // that tail keeps a long history quick.
  const recentPrior = (day: string) => {
    const from = addDays(day, -31);
    let i = ledger.length;
    while (i > 0 && ledger[i - 1].day >= from) i--;
    return ledger.slice(i);
  };
  const weekendDays = new Map<string, Set<string>>();
  const goalDays = new Set<string>();

  sorted.forEach((event, index) => {
    if (!counted.get(index)) return;
    const day = dayOf(event.at);
    const bucket = (days[day] ??= { completed: 0, xp: 0, focusMinutes: 0 });

    let gained = 0;
    if (event.kind === 'focus') {
      const minutes = Math.max(0, event.minutes ?? 0);
      gained = xpForFocus(minutes, Boolean(event.finished));
      if (event.finished) {
        focusMinutes += minutes;
        focusSessions++;
        bucket.focusMinutes += minutes;
        unlock('firstFocus', event.at);
        if (focusMinutes >= 600) unlock('focus10h', event.at);
        if (focusMinutes >= 3000) unlock('focus50h', event.at);
      }
    } else {
      gained = xpForCompletion(event);
      completed++;
      bucket.completed++;

      // A gap of a week or more, then something finished: a comeback.
      if (lastActiveDay && Date.parse(`${day}T12:00:00Z`) - Date.parse(`${lastActiveDay}T12:00:00Z`) >= 7 * DAY) {
        unlock('comeback', event.at);
      }
      lastActiveDay = day;

      if (completed >= 1) unlock('firstStep', event.at);
      if (completed >= 10) unlock('tenDown', event.at);
      if (completed >= 50) unlock('fifty', event.at);
      if (completed >= 100) unlock('century', event.at);
      if (completed >= 1000) unlock('thousand', event.at);
      if ((event.effortMinutes || 0) >= 120) unlock('deepDive', event.at);

      const hour = Number(toHour.format(new Date(event.at)));
      // The small hours belong to the night before: finishing something at
      // half past midnight is staying up, not getting up early.
      if (hour >= 4 && hour < 7) unlock('earlyBird', event.at);
      if (hour >= 23 || hour < 4) unlock('nightOwl', event.at);

      // Both days of one weekend, keyed by that weekend's Saturday.
      const weekday = toWeekday.format(new Date(event.at));
      if (weekday === 'Sat' || weekday === 'Sun') {
        const saturday = weekday === 'Sat' ? day : addDays(day, -1);
        const seen = weekendDays.get(saturday) ?? new Set<string>();
        seen.add(weekday);
        weekendDays.set(saturday, seen);
        if (seen.size === 2) unlock('weekend', event.at);
      }

      if (bucket.completed >= goal && !goalDays.has(day)) {
        goalDays.add(day);
        if (goalDays.size >= 7) unlock('goalWeek', event.at);
      }
    }

    xp += gained;
    bucket.xp += gained;

    // The day's quests are drawn the first time the day is seen, from what
    // came before it; then every counted event may move them along.
    let quest = questDays.get(day);
    if (!quest) {
      quest = { ids: chooseQuests(day, recentPrior(day)), done: new Set(), doneAt: new Map(), swept: false, events: [] };
      questDays.set(day, quest);
    }
    ledger.push({ ...event, xp: gained, day });
    quest.events.push({ ...event, day, hour: hourOfIso(event.at) });
    for (const state of measureQuests(quest.ids, quest.events, hourOfIso)) {
      if (!state.done || quest.done.has(state.id)) continue;
      quest.done.add(state.id);
      quest.doneAt.set(state.id, event.at);
      xp += QUEST_XP;
      bucket.xp += QUEST_XP;
      questsDone++;
      if (questsDone >= 25) unlock('quest25', event.at);
    }
    if (!quest.swept && quest.done.size === quest.ids.length) {
      quest.swept = true;
      xp += SWEEP_XP;
      bucket.xp += SWEEP_XP;
      sweeps++;
      unlock('questSweep', event.at);
    }

    const level = levelForXp(xp);
    if (level >= 5) unlock('level5', event.at);
    if (level >= 10) unlock('level10', event.at);
    if (level >= 20) unlock('level20', event.at);
  });

  // ── 3. Streaks, with freezes ──────────────────────────────────────────
  //
  // A day "counts" when something was finished. Every seventh day of a run
  // banks a freeze (at most two); a missed day spends one instead of ending
  // the run. Today, until it is over, never breaks anything.
  const activeDays = Object.keys(days)
    .filter((d) => days[d].completed > 0)
    .sort();
  let current = 0;
  let longest = 0;
  let freezes = 0;
  const frozenDays: string[] = [];
  const streakUnlockAt = (length: number, dayKey: string) => {
    const at = `${dayKey}T23:59:59.000Z`;
    if (length >= 3) unlock('streak3', at);
    if (length >= 7) unlock('streak7', at);
    if (length >= 30) unlock('streak30', at);
    if (length >= 100) unlock('streak100', at);
  };

  if (activeDays.length) {
    const active = new Set(activeDays);
    for (let day = activeDays[0]; day <= todayKey; day = addDays(day, 1)) {
      if (active.has(day)) {
        current++;
        if (current % FREEZE_EVERY === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
        longest = Math.max(longest, current);
        streakUnlockAt(current, day);
      } else if (day === todayKey) {
        // Today is still happening.
      } else if (current > 0 && freezes > 0) {
        freezes--;
        frozenDays.push(day);
      } else {
        current = 0;
      }
    }
  }

  // ── 4. Achievements, with progress on the locked ones ─────────────────
  const level = levelForXp(xp);
  const progressFor: Record<AchievementId, number> = {
    firstStep: completed / 1,
    tenDown: completed / 10,
    fifty: completed / 50,
    century: completed / 100,
    thousand: completed / 1000,
    streak3: longest / 3,
    streak7: longest / 7,
    streak30: longest / 30,
    streak100: longest / 100,
    deepDive: 0,
    earlyBird: 0,
    nightOwl: 0,
    firstFocus: focusSessions / 1,
    focus10h: focusMinutes / 600,
    focus50h: focusMinutes / 3000,
    weekend: 0,
    goalWeek: goalDays.size / 7,
    comeback: 0,
    questSweep: sweeps / 1,
    quest25: questsDone / 25,
    level5: level / 5,
    level10: level / 10,
    level20: level / 20,
  };

  const achievements: Achievement[] = ACHIEVEMENT_ORDER.map(({ id, tier }) => {
    const unlockedAt = unlocks.get(id) ?? null;
    return {
      id,
      tier,
      unlocked: unlockedAt !== null,
      unlockedAt,
      progress: unlockedAt !== null ? 1 : Math.max(0, Math.min(0.99, progressFor[id])),
    };
  });

  const todayBucket = days[todayKey] ?? { completed: 0, xp: 0, focusMinutes: 0 };
  const todayQuest = questDays.get(todayKey);
  const todayIds = todayQuest?.ids ?? chooseQuests(todayKey, recentPrior(todayKey));
  const questList = measureQuests(todayIds, todayQuest?.events ?? [], hourOfIso).map((q) => ({
    ...q,
    doneAt: todayQuest?.doneAt.get(q.id) ?? null,
  }));
  const levelStart = xpForLevel(level);

  return {
    xp,
    level,
    tier: tierFor(level),
    levelInto: xp - levelStart,
    levelSpan: xpForLevel(level + 1) - levelStart,
    streak: {
      current,
      longest,
      freezes,
      frozenDays,
      todayDone: todayBucket.completed > 0,
    },
    today: {
      completed: todayBucket.completed,
      goal,
      xp: todayBucket.xp,
      focusMinutes: todayBucket.focusMinutes,
    },
    totals: { completed, focusMinutes, focusSessions, activeDays: activeDays.length, questsDone, sweeps },
    quests: { day: todayKey, list: questList, swept: todayQuest?.swept ?? false },
    days,
    achievements,
    ledger: ledger.reverse(),
  };
}

/**
 * What changed between two snapshots, for celebrating.
 *
 * Kept separate from the computation so the celebration layer only ever asks
 * "what is new", and an app opened on a second device does not replay a
 * fortnight of fanfare.
 */
export function diffProgress(before: Progress | null, after: Progress) {
  if (!before) {
    return { xpGained: 0, levelsGained: 0, newAchievements: [] as Achievement[], tierChanged: false, newQuests: [] as QuestState[], swept: false };
  }
  const sameDay = before.quests.day === after.quests.day;
  const wasDone = new Set(sameDay ? before.quests.list.filter((q) => q.done).map((q) => q.id) : []);
  const was = new Set(before.achievements.filter((a) => a.unlocked).map((a) => a.id));
  return {
    xpGained: Math.max(0, after.xp - before.xp),
    levelsGained: Math.max(0, after.level - before.level),
    newAchievements: after.achievements.filter((a) => a.unlocked && !was.has(a.id)),
    tierChanged: after.tier.index > before.tier.index,
    newQuests: after.quests.list.filter((q) => q.done && !wasDone.has(q.id)),
    swept: after.quests.swept && !(sameDay && before.quests.swept),
  };
}

/**
 * The last `n` days as keys in the user's own time zone, oldest first, each
 * with what was done. For grids and heatmaps, which need the empty days too.
 */
export function recentDays(progress: Progress, n: number, timeZone = 'UTC', now = new Date()) {
  const format = dayFormatter(timeZone);
  const today = format.format(now);
  const frozen = new Set(progress.streak.frozenDays);
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - (n - 1));
    const day = progress.days[date];
    return {
      date,
      completed: day?.completed ?? 0,
      xp: day?.xp ?? 0,
      focusMinutes: day?.focusMinutes ?? 0,
      frozen: frozen.has(date),
    };
  });
}

import { create } from 'zustand';
import { api } from '../lib/api';
import { computeProgress, diffProgress, type Achievement, type Progress } from '../lib/progress';
import { QUEST_XP, SWEEP_XP, type QuestId } from '../lib/quests';
import { weeklyBoss, type BossKey } from '../lib/boss';
import type { HistoryEvent, Item } from '../lib/types';

/**
 * Live progress, and the moments worth celebrating.
 *
 * Two lists feed the engine: what the server has confirmed, and what was done
 * here since the last fetch. The second exists so that ticking a task off
 * pays out *now* — a celebration that waits on a network round trip is not a
 * celebration — and it is dropped on the next fetch, because by then the
 * server's log includes it.
 */

export type Celebration =
  | { id: string; kind: 'xp'; amount: number; level: number; levelInto: number; levelSpan: number }
  | { id: string; kind: 'level'; level: number; tierKey: string; tierChanged: boolean }
  | { id: string; kind: 'achievement'; achievement: Achievement }
  | { id: string; kind: 'goal'; goal: number }
  | { id: string; kind: 'streak'; days: number }
  | { id: string; kind: 'quest'; questId: QuestId; xp: number }
  | { id: string; kind: 'sweep'; xp: number }
  | { id: string; kind: 'boss'; boss: BossKey };

const SEEN_KEY = 'nexus.seenAchievements';
const GOAL_KEY = 'nexus.goalCelebrated';

function readSeen(): Set<string> | null {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
}

function writeSeen(ids: Iterable<string>) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...ids]));
  } catch {
    /* fine — worst case an achievement is celebrated again on the next visit */
  }
}

/** A card per quest finished, and one more for finishing all three. */
function questCards(diff: ReturnType<typeof diffProgress>): Celebration[] {
  const cards: Celebration[] = diff.newQuests.map((q) => ({ id: nextId(), kind: 'quest' as const, questId: q.id, xp: QUEST_XP }));
  if (diff.swept) cards.push({ id: nextId(), kind: 'sweep', xp: SWEEP_XP });
  return cards;
}

/** The week's boss falling to this very completion. */
function bossCards(before: Progress, after: Progress, state: { timeZone: string; dailyGoal: number }): Celebration[] {
  const options = { timeZone: state.timeZone, dailyGoal: state.dailyGoal };
  const was = weeklyBoss(before, options);
  const now = weeklyBoss(after, options);
  return now.defeated && !(was.defeated && was.from === now.from) ? [{ id: nextId(), kind: 'boss', boss: now.key }] : [];
}

/**
 * A card for each achievement not celebrated before. A first clean sweep
 * already has its own card, with confetti and its XP, so the "Clean sweep"
 * medal is recorded quietly rather than announced a second time.
 */
function achievementCards(diff: ReturnType<typeof diffProgress>): Celebration[] {
  if (!diff.newAchievements.length) return [];
  const seen = readSeen() ?? new Set<string>();
  const cards: Celebration[] = [];
  for (const achievement of diff.newAchievements) {
    if (seen.has(achievement.id)) continue;
    seen.add(achievement.id);
    if (achievement.id === 'questSweep' && diff.swept) continue;
    cards.push({ id: nextId(), kind: 'achievement', achievement });
  }
  writeSeen(seen);
  return cards;
}

let seq = 0;
const nextId = () => `c${Date.now().toString(36)}${(seq++).toString(36)}`;

interface ProgressState {
  serverEvents: HistoryEvent[];
  localEvents: HistoryEvent[];
  timeZone: string;
  dailyGoal: number;
  progress: Progress | null;
  celebrations: Celebration[];
  loaded: boolean;

  refresh(): Promise<void>;
  setDailyGoal(goal: number): void;
  noteCompletion(item: Item, done: boolean): void;
  noteFocus(minutes: number, finished: boolean, item?: Item | null): void;
  dismiss(id: string): void;
}

function recompute(state: Pick<ProgressState, 'serverEvents' | 'localEvents' | 'timeZone' | 'dailyGoal'>) {
  return computeProgress([...state.serverEvents, ...state.localEvents], {
    timeZone: state.timeZone,
    dailyGoal: state.dailyGoal,
  });
}

export const useProgress = create<ProgressState>((set, get) => ({
  serverEvents: [],
  localEvents: [],
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  dailyGoal: 3,
  progress: null,
  celebrations: [],
  loaded: false,

  async refresh() {
    try {
      const { events, timeZone } = await api.history(400);
      const next = { ...get(), serverEvents: events, localEvents: [], timeZone };
      const progress = recompute(next);

      // Achievements earned elsewhere — on another device, or offline before
      // this run — are celebrated once here. On the very first run there is
      // no record of what was seen, so everything already earned is accepted
      // quietly instead of replaying months of fanfare at once.
      const seen = readSeen();
      const unlocked = progress.achievements.filter((a) => a.unlocked);
      const fresh: Celebration[] = [];
      if (seen === null) {
        writeSeen(unlocked.map((a) => a.id));
      } else {
        for (const achievement of unlocked) {
          if (!seen.has(achievement.id)) fresh.push({ id: nextId(), kind: 'achievement', achievement });
        }
        if (fresh.length) writeSeen([...seen, ...unlocked.map((a) => a.id)]);
      }

      set({
        serverEvents: events,
        localEvents: [],
        timeZone,
        progress,
        loaded: true,
        celebrations: [...get().celebrations, ...fresh.slice(0, 3)],
      });
    } catch {
      // Offline with nothing mirrored: keep whatever we had.
      set({ loaded: true, progress: get().progress ?? recompute(get()) });
    }
  },

  setDailyGoal(goal) {
    set({ dailyGoal: Math.max(1, Math.min(50, Math.round(goal))) });
    set({ progress: recompute(get()) });
  },

  noteCompletion(item, done) {
    const before = get().progress ?? recompute(get());
    const event: HistoryEvent = {
      kind: done ? (item.recurrence ? 'recurred' : 'completed') : 'reopened',
      at: new Date().toISOString(),
      itemId: item.id,
      title: item.title,
      icon: item.icon,
      effortMinutes: item.effortMinutes,
      priority: item.priority,
      energy: item.energy,
    };
    const localEvents = [...get().localEvents, event];
    const progress = recompute({ ...get(), localEvents });
    set({ localEvents, progress });
    if (!done) return;

    const diff = diffProgress(before, progress);
    const queue: Celebration[] = [];

    if (diff.xpGained > 0) {
      queue.push({
        id: nextId(),
        kind: 'xp',
        amount: diff.xpGained,
        level: progress.level,
        levelInto: progress.levelInto,
        levelSpan: progress.levelSpan,
      });
    }
    if (diff.levelsGained > 0) {
      queue.push({
        id: nextId(),
        kind: 'level',
        level: progress.level,
        tierKey: progress.tier.key,
        tierChanged: diff.tierChanged,
      });
    }

    // The day's goal, once a day.
    const today = new Date().toDateString();
    let goalDone = '';
    try {
      goalDone = localStorage.getItem(GOAL_KEY) ?? '';
    } catch {
      /* ignore */
    }
    if (progress.today.completed >= progress.today.goal && before.today.completed < before.today.goal && goalDone !== today) {
      queue.push({ id: nextId(), kind: 'goal', goal: progress.today.goal });
      try {
        localStorage.setItem(GOAL_KEY, today);
      } catch {
        /* ignore */
      }
    }

    // A streak extended by today's first completion, at the milestones that matter.
    if (!before.streak.todayDone && progress.streak.todayDone && [3, 7, 14, 30, 50, 100, 365].includes(progress.streak.current)) {
      queue.push({ id: nextId(), kind: 'streak', days: progress.streak.current });
    }

    queue.push(...questCards(diff), ...bossCards(before, progress, get()), ...achievementCards(diff));
    if (queue.length) set({ celebrations: [...get().celebrations, ...queue] });
  },

  noteFocus(minutes, finished, item) {
    const before = get().progress ?? recompute(get());
    const event: HistoryEvent = {
      kind: 'focus',
      at: new Date().toISOString(),
      itemId: item?.id ?? null,
      title: item?.title ?? '',
      icon: item?.icon ?? '',
      effortMinutes: item?.effortMinutes ?? 0,
      priority: item?.priority ?? 2,
      energy: item?.energy ?? 3,
      minutes,
      finished,
    };
    const localEvents = [...get().localEvents, event];
    const progress = recompute({ ...get(), localEvents });
    set({ localEvents, progress });

    const diff = diffProgress(before, progress);
    const queue: Celebration[] = [];
    if (diff.xpGained > 0) {
      queue.push({ id: nextId(), kind: 'xp', amount: diff.xpGained, level: progress.level, levelInto: progress.levelInto, levelSpan: progress.levelSpan });
    }
    if (diff.levelsGained > 0) {
      queue.push({ id: nextId(), kind: 'level', level: progress.level, tierKey: progress.tier.key, tierChanged: diff.tierChanged });
    }
    queue.push(...questCards(diff), ...bossCards(before, progress, get()), ...achievementCards(diff));
    if (queue.length) set({ celebrations: [...get().celebrations, ...queue] });
  },

  dismiss(id) {
    set({ celebrations: get().celebrations.filter((c) => c.id !== id) });
  },
}));

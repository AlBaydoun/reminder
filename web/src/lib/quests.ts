import type { HistoryEvent } from './types';

/**
 * Three small quests a day, for a reason to open the app that is not guilt.
 *
 * Like everything else in the game they are derived, never stored: which
 * three you get depends only on the date and what you did before it, and
 * whether you finished one depends only on what was counted that day. So a
 * quest cannot be farmed (an unticked task was never counted), the same day
 * always had the same quests, and the bonus XP they paid agrees everywhere.
 *
 * The pool leans on what this person actually does: a habit quest only for
 * someone with habits, a deep-work quest only for someone who takes on long
 * tasks. A quest you have no way to finish is not a quest, it is a nag.
 */

export type QuestId =
  | 'morning'
  | 'three'
  | 'five'
  | 'focus25'
  | 'focus50'
  | 'deep'
  | 'important'
  | 'habit'
  | 'combo'
  | 'energy';

export interface QuestState {
  id: QuestId;
  target: number;
  /** How far along, capped at the target. */
  value: number;
  done: boolean;
  /** When it was finished: the event that tipped it over. */
  doneAt: string | null;
}

export const QUEST_XP = 15;
/** Paid on top for all three in one day. */
export const SWEEP_XP = 25;
export const QUESTS_PER_DAY = 3;

/** A counted event and its day; `hour` is filled in once by the caller, since formatting it is the slow part. */
type Entry = HistoryEvent & { day: string; hour?: number };
type HourOf = (iso: string) => number;

const isCompletion = (e: Entry) => e.kind === 'completed' || e.kind === 'recurred';
const DAY_MS = 86_400_000;
/**
 * The day key `days` before `day`. Day keys are YYYY-MM-DD, so "within the
 * last n days" is a string comparison against this — no date parsing per
 * event, which is what made choosing quests slow on a long history.
 */
const cutoff = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);

interface QuestDef {
  id: QuestId;
  target: number;
  /** At most one quest from each of these per day, so a day is varied. */
  kind: 'finish' | 'focus' | 'stretch';
  measure(events: Entry[], hourOf: HourOf): number;
  /** Whether this person can reasonably do it, judged from before the day. */
  eligible?(prior: Entry[], day: string): boolean;
}

const within = (prior: Entry[], day: string, days: number, test: (e: Entry) => boolean) => {
  const from = cutoff(day, days);
  return prior.some((e) => e.day >= from && test(e));
};

export const QUEST_DEFS: QuestDef[] = [
  {
    id: 'morning',
    target: 1,
    kind: 'finish',
    measure: (events, hourOf) =>
      events.filter((e) => {
        if (!isCompletion(e)) return false;
        const hour = e.hour ?? hourOf(e.at);
        return hour >= 4 && hour < 12;
      }).length,
  },
  { id: 'three', target: 3, kind: 'finish', measure: (events) => events.filter(isCompletion).length },
  {
    id: 'important',
    target: 1,
    kind: 'finish',
    measure: (events) => events.filter((e) => isCompletion(e) && (e.priority ?? 2) >= 3).length,
  },
  {
    id: 'energy',
    target: 1,
    kind: 'finish',
    measure: (events) => events.filter((e) => isCompletion(e) && (e.energy ?? 3) >= 4).length,
  },
  {
    id: 'focus25',
    target: 1,
    kind: 'focus',
    measure: (events) => events.filter((e) => e.kind === 'focus' && e.finished && (e.minutes ?? 0) >= 25).length,
  },
  {
    id: 'focus50',
    target: 50,
    kind: 'focus',
    measure: (events) => events.filter((e) => e.kind === 'focus' && e.finished).reduce((sum, e) => sum + (e.minutes ?? 0), 0),
    eligible: (prior, day) => within(prior, day, 14, (e) => e.kind === 'focus' && Boolean(e.finished)),
  },
  {
    id: 'habit',
    target: 1,
    kind: 'focus',
    measure: (events) => events.filter((e) => e.kind === 'recurred').length,
    eligible: (prior, day) => within(prior, day, 14, (e) => e.kind === 'recurred'),
  },
  {
    id: 'five',
    target: 5,
    kind: 'stretch',
    measure: (events) => events.filter(isCompletion).length,
    // Offered to someone who has had a four-or-more day lately: a stretch, not a wall.
    eligible: (prior, day) => {
      const from = cutoff(day, 14);
      const perDay = new Map<string, number>();
      for (const e of prior) if (isCompletion(e) && e.day >= from) perDay.set(e.day, (perDay.get(e.day) ?? 0) + 1);
      return [...perDay.values()].some((n) => n >= 4);
    },
  },
  {
    id: 'deep',
    target: 1,
    kind: 'stretch',
    measure: (events) => events.filter((e) => isCompletion(e) && (e.effortMinutes ?? 0) >= 60).length,
    eligible: (prior, day) => within(prior, day, 30, (e) => isCompletion(e) && (e.effortMinutes ?? 0) >= 60),
  },
  {
    id: 'combo',
    target: 2,
    kind: 'stretch',
    // The most finished inside any half hour.
    measure: (events) => {
      const times = events.filter(isCompletion).map((e) => Date.parse(e.at)).sort((a, b) => a - b);
      let best = 0;
      for (let i = 0, j = 0; j < times.length; j++) {
        while (times[j] - times[i] > 30 * 60_000) i++;
        best = Math.max(best, j - i + 1);
      }
      return best;
    },
  },
];

const BY_ID = new Map(QUEST_DEFS.map((q) => [q.id, q]));

/** A small seeded generator, so a date always draws the same quests. */
function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let s = h >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The day's three quests: from the date and the history before it, nothing else. */
export function chooseQuests(day: string, prior: Entry[]): QuestId[] {
  const random = seeded(`quests:${day}`);
  const pool = QUEST_DEFS.filter((q) => !q.eligible || q.eligible(prior, day))
    .map((q) => ({ q, r: random() }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.q);

  const chosen: QuestDef[] = [];
  const kinds = new Map<string, number>();
  for (const q of pool) {
    // Up to two everyday "finish" quests, at most one of the others each.
    const limit = q.kind === 'finish' ? 2 : 1;
    if ((kinds.get(q.kind) ?? 0) >= limit) continue;
    // "Three" and "five" are the same quest at two sizes.
    if ((q.id === 'five' && chosen.some((c) => c.id === 'three')) || (q.id === 'three' && chosen.some((c) => c.id === 'five'))) continue;
    chosen.push(q);
    kinds.set(q.kind, (kinds.get(q.kind) ?? 0) + 1);
    if (chosen.length === QUESTS_PER_DAY) break;
  }
  return chosen.map((q) => q.id);
}

/** Where each quest stands, given the day's counted events in order. */
export function measureQuests(ids: QuestId[], dayEvents: Entry[], hourOf: HourOf): QuestState[] {
  return ids.map((id) => {
    const def = BY_ID.get(id)!;
    const value = def.measure(dayEvents, hourOf);
    return { id, target: def.target, value: Math.min(value, def.target), done: value >= def.target, doneAt: null };
  });
}

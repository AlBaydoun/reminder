/**
 * Habits, checked.
 *
 * A streak that breaks because you watered the plants a day early, or holds
 * because you ticked and unticked, teaches people to stop trusting it. These
 * are the cases that decide whether it can be trusted.
 */
import { computeProgress } from '../web/src/lib/progress';
import { habitItems, habitStats, scheduledOn } from '../web/src/lib/habits';
import type { HistoryEvent, Item, Recurrence } from '../web/src/lib/types';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};

// Wednesday 16 September 2026, afternoon, UTC.
const NOW = new Date('2026-09-16T15:00:00.000Z');
const day = (offset: number, hour = 9) => {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() + offset);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};

function habit(recurrence: Recurrence, over: Partial<Item> = {}): Item {
  return {
    id: over.id ?? 'habit', parentId: null, title: 'Habit', notes: '', icon: '', color: '', status: 'open',
    priority: 2, energy: 3, effortMinutes: 10, dueAt: day(0), startAt: null, recurrence, tags: [], blockedBy: [],
    meta: {}, position: 0, pinned: false, displayMode: 'text', inkDrawingId: null,
    createdAt: day(-200), updatedAt: day(0), completedAt: null, deletedAt: null, ...over,
  };
}
const done = (at: string, itemId = 'habit', kind: HistoryEvent['kind'] = 'recurred'): HistoryEvent => ({
  kind, at, itemId, title: 'Habit', icon: '', effortMinutes: 10, priority: 2, energy: 3,
});
const statsFor = (item: Item, events: HistoryEvent[]) =>
  habitStats(item, computeProgress(events, { now: NOW }), { now: NOW })!;

console.log('habits\n');

// ── Schedules ─────────────────────────────────────────────────────────────
const daily: Recurrence = { freq: 'daily', interval: 1 };
check('daily is every day', ['2026-09-14', '2026-09-15', '2026-09-20'].every((d) => scheduledOn(daily, '2026-09-16', d)));
const everyOther: Recurrence = { freq: 'daily', interval: 2 };
check('every other day keeps its phase, before the anchor too',
  scheduledOn(everyOther, '2026-09-16', '2026-09-14') && !scheduledOn(everyOther, '2026-09-16', '2026-09-15'));
const monThu: Recurrence = { freq: 'weekly', interval: 1, byWeekday: [1, 4] };
check('Mondays and Thursdays', scheduledOn(monThu, '2026-09-16', '2026-09-14') && scheduledOn(monThu, '2026-09-16', '2026-09-17')
  && !scheduledOn(monThu, '2026-09-16', '2026-09-16'));
const fortnightly: Recurrence = { freq: 'weekly', interval: 2, byWeekday: [3] };
check('every other Wednesday', scheduledOn(fortnightly, '2026-09-16', '2026-09-30')
  && !scheduledOn(fortnightly, '2026-09-16', '2026-09-23') && scheduledOn(fortnightly, '2026-09-16', '2026-09-02'));
const lastDay: Recurrence = { freq: 'monthly', interval: 1, byMonthDay: [31] };
check('the 31st falls on the 30th in September', scheduledOn(lastDay, '2026-08-31', '2026-09-30'));
check('and on the 28th in February', scheduledOn(lastDay, '2026-08-31', '2027-02-28'));
const skipped: Recurrence = { ...daily, exceptions: ['2026-09-15'] };
check('a skipped day is not scheduled', !scheduledOn(skipped, '2026-09-16', '2026-09-15'));

// ── Streaks ───────────────────────────────────────────────────────────────
const fiveDays = [-5, -4, -3, -2, -1].map((d) => done(day(d)));
const open = statsFor(habit(daily), fiveDays);
check('five days running is a five-day streak', open.streak === 5, String(open.streak));
check('today still open does not break it', open.dueToday && !open.doneToday);
check('and shows as due, not missed', open.week.find((w) => w.date === '2026-09-16')?.state === 'due');

const closed = statsFor(habit(daily), [...fiveDays, done(day(0))]);
check('done today makes it six', closed.streak === 6 && closed.doneToday, String(closed.streak));

const gap = statsFor(habit(daily), [...[-12, -11, -10, -9, -8, -7, -6].map((d) => done(day(d))), done(day(-2)), done(day(-1))]);
check('a missed day ends the streak', gap.streak === 2, String(gap.streak));
check('the best run is remembered', gap.best === 7, String(gap.best));
check('the missed days show as missed', gap.week.find((w) => w.date === '2026-09-14')?.state === 'done'
  && gap.strip.find((s) => s.date === '2026-09-13')?.state === 'missed');

// Mondays and Thursdays: watering on the Wednesday covers Thursday.
const early = statsFor(habit(monThu), [done(day(-9)), done(day(-7)), done(day(-2))]); // Mon, then Wed for Thu, then Mon
check('done a day early still counts', early.streak === 3, `${early.streak}`);
const late = statsFor(habit(monThu, { id: 'late' }), [done(day(-9), 'late'), done(day(-5), 'late'), done(day(-1), 'late')]);
check('done a day late still counts', late.streak === 3, `${late.streak}`);
const once = statsFor(habit(daily), [done(day(-1))]);
check('one completion covers one day, not two', once.streak === 1 && once.best === 1);

// A repeating task cannot be unticked — finishing it rolls it on — so the
// way to game it is ticking it twice in a day to paper over a missed one.
const doubled = statsFor(habit(daily), [done(day(-1)), done(day(-1, 10)), done(day(-3))]);
check('ticking twice in one day does not cover a missed day', doubled.streak === 1, String(doubled.streak));

// ── Rates ─────────────────────────────────────────────────────────────────
const half = statsFor(habit(daily), Array.from({ length: 15 }, (_, i) => done(day(-2 * i - 1))));
check('every other day of a daily habit is about half', half.rate !== null && Math.abs(half.rate - 0.5) < 0.05,
  `${Math.round((half.rate ?? 0) * 100)}% of ${half.scheduled30}`);
const brandNew = statsFor(habit(daily, { createdAt: day(0), dueAt: day(0) }), []);
check('a habit made today has no missed days behind it', brandNew.rate === null && brandNew.scheduled30 === 0 && brandNew.streak === 0,
  `${brandNew.scheduled30} scheduled`);
check('and its first day shows as due', brandNew.dueToday && brandNew.week.filter((w) => w.state === 'missed').length === 0);

// ── Which tasks are habits ────────────────────────────────────────────────
const items = [
  habit(daily, { id: 'a' }),
  habit(daily, { id: 'b', status: 'done' }),
  { ...habit(daily, { id: 'c' }), recurrence: null },
  habit(daily, { id: 'parent' }),
  { ...habit(daily, { id: 'child' }), parentId: 'parent', recurrence: null },
];
check('open repeating tasks are habits; categories and one-offs are not',
  habitItems(items).map((i) => i.id).join(',') === 'a', habitItems(items).map((i) => i.id).join(','));

console.log(failed ? `\n${failed} FAILED` : '\nevery habit is scored fairly');
process.exit(failed ? 1 : 0);

/**
 * The numbers behind the Insights charts, checked against the engine they
 * are read from.
 */
import { computeProgress } from '../web/src/lib/progress';
import { niceCeil, placeBreakdown, rhythm, weeklyTotals } from '../web/src/lib/stats';
import type { HistoryEvent } from '../web/src/lib/types';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};

// Wednesday 16 September 2026; this week began Monday the 14th.
const NOW = new Date('2026-09-16T15:00:00.000Z');
let n = 0;
const ev = (day: string, hour: number, over: Partial<HistoryEvent> = {}): HistoryEvent => ({
  kind: 'completed', at: `${day}T${String(hour).padStart(2, '0')}:00:00.000Z`, itemId: over.itemId ?? `i${n++}`,
  title: 'Task', icon: '', effortMinutes: 30, priority: 2, energy: 3, ...over,
});

const events: HistoryEvent[] = [
  ev('2026-09-14', 9, { itemId: 'gym' }), ev('2026-09-14', 9, { itemId: 'report' }), ev('2026-09-15', 14, { itemId: 'email' }),
  ev('2026-09-16', 9, { itemId: 'gone' }),
  ev('2026-09-09', 9, { itemId: 'gym2' }), ev('2026-09-12', 20, { itemId: 'report2' }),
  { ...ev('2026-09-15', 10), kind: 'focus', minutes: 45, finished: true },
  // Ticked, unticked: not counted anywhere.
  ev('2026-09-16', 11, { itemId: 'farm' }), { ...ev('2026-09-16', 11, { itemId: 'farm' }), kind: 'reopened', at: '2026-09-16T11:01:00.000Z' },
  // Long ago: outside every window used below.
  ev('2026-01-05', 9, { itemId: 'old' }),
];
const progress = computeProgress(events, { now: NOW });

console.log('stats\n');

const weeks = weeklyTotals(progress, 12, 'UTC', NOW);
check('twelve weeks, oldest first, this week last', weeks.length === 12 && weeks[11].from === '2026-09-14' && weeks[11].current && weeks[0].from === '2026-06-29');
check('each week starts on a Monday', weeks.every((w) => new Date(`${w.from}T12:00:00Z`).getUTCDay() === 1));
check('this week counts what was finished, once each', weeks[11].completed === 4, String(weeks[11].completed));
check('last week is its own bar', weeks[10].completed === 2);
check('focus time is in the week it happened', weeks[11].focusMinutes === 45);
const engineXp = ['2026-09-14', '2026-09-15', '2026-09-16'].reduce((sum, d) => sum + (progress.days[d]?.xp ?? 0), 0);
check('a week\'s XP is the engine\'s, bonuses included', weeks[11].xp === engineXp && engineXp > 0, `${weeks[11].xp} vs ${engineXp}`);
check('the weeks add up to the days', weeks.reduce((s, w) => s + w.completed, 0) === 6);

const r = rhythm(progress, 90, 'UTC', NOW);
check('rhythm counts completions only, in the window', r.total === 6, String(r.total));
check('nine o\'clock is the peak hour', r.peakHour === 9 && r.hours[9] === 4, `peak ${r.peakHour}, ${r.hours[9]} at 9`);
check('Monday is the peak day', r.peakWeekday === 0 && r.weekdays[0] === 2, r.weekdays.join(','));
check('hours and weekdays both add up to the total', r.hours.reduce((a, b) => a + b, 0) === 6 && r.weekdays.reduce((a, b) => a + b, 0) === 6);
const tokyo = rhythm(progress, 90, 'Asia/Tokyo', NOW);
check('hours follow the person\'s own time zone', tokyo.peakHour === 18, String(tokyo.peakHour));
const none = rhythm(computeProgress([], { now: NOW }), 90, 'UTC', NOW);
check('with nothing done there is no peak to claim', none.peakHour === null && none.peakWeekday === null && none.total === 0);

const roots: Record<string, { id: string; title: string; icon: string; color: string }> = {
  gym: { id: 'health', title: 'Health', icon: '🏃', color: '#3ddc97' },
  gym2: { id: 'health', title: 'Health', icon: '🏃', color: '#3ddc97' },
  report: { id: 'work', title: 'Work', icon: '💼', color: '#4cc2ff' },
  report2: { id: 'work', title: 'Work', icon: '💼', color: '#4cc2ff' },
  email: { id: 'work', title: 'Work', icon: '💼', color: '#4cc2ff' },
};
const where = placeBreakdown(progress, { now: NOW, rootOf: (id) => roots[id] ?? null });
check('places are top-level categories, biggest first', where.places[0].title === 'Work' && where.places[0].count === 3 && where.places[1].title === 'Health');
check('work on things since deleted is "everything else", not lost', where.places.at(-1)?.id === null && where.places.at(-1)?.count === 1);
check('shares add up to the whole', Math.abs(where.places.reduce((s, p) => s + p.share, 0) - 1) < 1e-9 && where.total === 6);
const folded = placeBreakdown(progress, { now: NOW, limit: 1, rootOf: (id) => roots[id] ?? null });
check('past the limit, small places fold together', folded.places.length === 2 && folded.places[1].count === 3);
check('an empty history is an empty ring', placeBreakdown(computeProgress([], { now: NOW }), { now: NOW, rootOf: () => null }).places.length === 0);

// The axis: topped with a round, even number, never far above the tallest bar.
const tops = [1, 4, 5, 7, 9, 10, 11, 13, 23, 31, 47, 99, 100, 101, 137, 250, 999].map((v) => [v, niceCeil(v)]);
check('the axis top is at or above the tallest bar', tops.every(([v, t]) => t >= v));
check('and even, so the halfway line is a whole number', tops.every(([, t]) => t % 2 === 0 && Number.isInteger(t / 2)));
check('and not far above it', tops.filter(([v]) => v >= 5).every(([v, t]) => t <= v * 1.5), tops.map(([v, t]) => `${v}→${t}`).join(' '));

console.log(failed ? `\n${failed} FAILED` : '\nthe charts tell the truth');
process.exit(failed ? 1 : 0);

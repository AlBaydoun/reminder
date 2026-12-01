/**
 * The weekly recap, checked.
 *
 * A recap that disagrees with the XP bar, counts next week's work in last
 * week's story, or puts a midnight finish on the wrong day is worse than no
 * recap — so those are what is tested here.
 */
import { computeProgress } from '../web/src/lib/progress';
import { lastFullWeekEnd, weeklyRecap } from '../web/src/lib/recap';
import type { HistoryEvent } from '../web/src/lib/types';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};

// Wednesday 2026-09-16, mid-afternoon UTC. The last full week is Mon 7 – Sun 13 September.
const NOW = new Date('2026-09-16T15:00:00.000Z');
const at = (date: string, hour = 12, minute = 0) => `${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`;

let n = 0;
function ev(kind: HistoryEvent['kind'], when: string, over: Partial<HistoryEvent> = {}): HistoryEvent {
  return {
    kind, at: when, itemId: over.itemId ?? `item-${n++}`,
    title: over.title ?? 'Task', icon: '', effortMinutes: 30, priority: 2, energy: 3, ...over,
  };
}

console.log('recap\n');

check('the last full week ends on Sunday', lastFullWeekEnd(NOW) === '2026-09-13', lastFullWeekEnd(NOW));
check('on a Monday it is yesterday', lastFullWeekEnd(new Date('2026-09-14T09:00:00Z')) === '2026-09-13');
check('on a Sunday it is the Sunday before, not today', lastFullWeekEnd(new Date('2026-09-13T20:00:00Z')) === '2026-09-06');
check('in the user\'s own zone: Monday 01:00 in Tokyo is still Sunday in UTC',
  lastFullWeekEnd(new Date('2026-09-13T16:00:00Z'), 'Asia/Tokyo') === '2026-09-13');

const history: HistoryEvent[] = [
  // The week before: two.
  ev('completed', at('2026-09-02')),
  ev('completed', at('2026-09-03')),
  // The week itself.
  ev('completed', at('2026-09-07', 9), { itemId: 'a', title: 'Gym' }),
  ev('completed', at('2026-09-08', 9), { itemId: 'b', title: 'Report' }),
  ev('completed', at('2026-09-10', 9, 30)),
  ev('completed', at('2026-09-10', 14)),
  ev('completed', at('2026-09-10', 9, 45)),
  ev('focus', at('2026-09-10', 16), { minutes: 50, finished: true }),
  ev('focus', at('2026-09-11', 16), { minutes: 12, finished: false }),
  // Farming: tick, untick, tick is one.
  ev('completed', at('2026-09-12', 10), { itemId: 'farm' }),
  ev('reopened', at('2026-09-12', 10, 1), { itemId: 'farm' }),
  ev('completed', at('2026-09-12', 10, 2), { itemId: 'farm' }),
  // After the week: must not leak in.
  ev('completed', at('2026-09-14', 9)),
  ev('completed', at('2026-09-15', 9)),
];

const roots: Record<string, { id: string; title: string; icon: string }> = {
  a: { id: 'health', title: 'Health', icon: '🏃' },
  b: { id: 'work', title: 'Work', icon: '💼' },
};
const recap = weeklyRecap(history, { now: NOW, endDay: '2026-09-13', rootOf: (id) => roots[id] ?? null });

check('the week runs Monday to Sunday', recap.from === '2026-09-07' && recap.to === '2026-09-13', `${recap.from}…${recap.to}`);
check('seven days, empty ones included', recap.days.length === 7 && recap.days[6].completed === 0);
check('every day is labelled with its weekday', recap.days.map((d) => d.weekday).join('') === '0123456');
check('counts what was finished that week, once each', recap.completed === 6, String(recap.completed));
check('ticking and unticking does not inflate it', recap.days[5].completed === 1);
check('next week\'s work stays out', !recap.days.some((d) => d.date > '2026-09-13'));
check('and the week before is the comparison', recap.previousCompleted === 2, String(recap.previousCompleted));
check('the best day is the busiest one', recap.bestDay?.date === '2026-09-10' && recap.bestDay.completed === 3);
check('the best hour is when most got done', recap.bestHour === 9, String(recap.bestHour));
check('focus counts the kept minutes', recap.focusMinutes === 50 && recap.sessions === 2 && recap.keptSessions === 1,
  `${recap.focusMinutes} min, ${recap.keptSessions}/${recap.sessions}`);
check('places come from the top-level category', recap.places.some((p) => p.title === 'Health' && p.count === 1));
check('at most three places', recap.places.length <= 3);
const named = weeklyRecap([
  ev('completed', at('2026-09-08', 8), { title: 'Gym' }),
  ev('completed', at('2026-09-09', 8), { title: 'gym ' }),
  ev('completed', at('2026-09-10', 8), { title: 'Gym' }),
  ev('completed', at('2026-09-10', 9), { title: 'Report' }),
], { now: NOW, endDay: '2026-09-13' });
check('separate tasks with one name are one place', named.places[0]?.title === 'Gym' && named.places[0].count === 3,
  JSON.stringify(named.places.map((p) => [p.title, p.count])));

// It agrees with the progress engine about the week's XP.
const before = computeProgress(history.filter((e) => e.at < at('2026-09-07', 0)), { now: NOW });
const after = computeProgress(history.filter((e) => e.at < at('2026-09-14', 0)), { now: NOW });
check('the week\'s XP is exactly what the XP bar gained', recap.xp === after.xp - before.xp, `${recap.xp} vs ${after.xp - before.xp}`);
check('levels before and after match the engine', recap.levelFrom === before.level && recap.levelTo === after.level,
  `${recap.levelFrom}→${recap.levelTo}`);
check('an achievement from an earlier week is not retold', recap.achievements.some((a) => a.id === 'firstStep') === false,
  'it was earned the week before');

// A first week has no week before to compare with.
const firstWeek = weeklyRecap([ev('completed', at('2026-09-08'))], { now: NOW, endDay: '2026-09-13' });
check('a first week does not compare with nothing', firstWeek.previousCompleted === null);
check('and its first achievement is in the story', firstWeek.achievements.some((a) => a.id === 'firstStep'));
check('fewer than three finished: no best hour is claimed', firstWeek.bestHour === null);

// A quiet week is marked empty, so it is not offered.
const quiet = weeklyRecap(history, { now: NOW, endDay: '2026-08-30' });
check('a week with nothing in it is empty', quiet.empty && quiet.completed === 0);

// The user's own time zone decides the day.
const tz = weeklyRecap([ev('completed', '2026-09-13T23:30:00.000Z')], { now: NOW, endDay: '2026-09-13', timeZone: 'Europe/Moscow' });
check('Sunday 23:30 UTC is Monday in Moscow, so next week', tz.completed === 0);
const tzWest = weeklyRecap([ev('completed', '2026-09-14T02:00:00.000Z')], { now: NOW, endDay: '2026-09-13', timeZone: 'America/New_York' });
check('Monday 02:00 UTC is Sunday night in New York, so this week', tzWest.completed === 1 && tzWest.days[6].completed === 1);

// A recap of the current week only counts what has happened so far.
const soFar = weeklyRecap(history, { now: NOW });
check('the last seven days end today, and count only what has happened', soFar.from === '2026-09-10' && soFar.to === '2026-09-16' && soFar.completed === 6, `${soFar.to}, ${soFar.completed}`);

console.log(failed ? `\n${failed} FAILED` : '\nevery week is told true');
process.exit(failed ? 1 : 0);

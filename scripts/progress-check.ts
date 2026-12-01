/**
 * The game layer's rules, checked.
 *
 * The point of XP and streaks is to make finishing real work feel good. If the
 * numbers can be farmed by ticking and unticking, or a streak dies to a time
 * zone, the game stops meaning anything — so those are the cases tested here.
 */
import {
  computeProgress,
  diffProgress,
  levelForXp,
  xpForCompletion,
  xpForFocus,
  xpForLevel,
} from '../web/src/lib/progress';
import type { HistoryEvent } from '../web/src/lib/types';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};

const NOW = new Date('2026-09-15T15:00:00.000Z'); // a Tuesday afternoon, UTC
const day = (offset: number, hour = 12) => {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() + offset);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};

function ev(kind: HistoryEvent['kind'], at: string, over: Partial<HistoryEvent> = {}): HistoryEvent {
  return {
    kind, at, itemId: over.itemId ?? `item-${Math.random().toString(36).slice(2, 8)}`,
    title: 'Task', icon: '', effortMinutes: 30, priority: 2, energy: 3, ...over,
  };
}

console.log('progress\n');

// ── points ────────────────────────────────────────────────────────────────
// Priority is 0 (lowest) to 4 (critical), defaulting to 2.
check('every completion is worth something', xpForCompletion({ effortMinutes: 0, priority: 0, energy: 1 }) >= 5);
check('a task at the default priority is not penalised',
  xpForCompletion({ effortMinutes: 0, priority: 2, energy: 3 }) === 10, `${xpForCompletion({ effortMinutes: 0, priority: 2, energy: 3 })}`);
check('priority 0 is genuinely lowest, not mistaken for unset',
  xpForCompletion({ effortMinutes: 60, priority: 0, energy: 3 }) < xpForCompletion({ effortMinutes: 60, priority: 2, energy: 3 }));
check('critical work is worth more than routine',
  xpForCompletion({ effortMinutes: 30, priority: 4, energy: 3 }) > xpForCompletion({ effortMinutes: 30, priority: 2, energy: 3 }));
check('a long task is worth more than a short one',
  xpForCompletion({ effortMinutes: 180, priority: 2, energy: 3 }) > xpForCompletion({ effortMinutes: 5, priority: 2, energy: 3 }));
check('effort bonus is capped, so one huge task cannot buy a level',
  xpForCompletion({ effortMinutes: 100000, priority: 2, energy: 3 }) <= 10 + 30);
check('an abandoned focus session earns nothing', xpForFocus(60, false) === 0);
check('a finished one does', xpForFocus(60, true) === 30);

// ── levels ────────────────────────────────────────────────────────────────
check('everyone starts at level 1', levelForXp(0) === 1);
check('levels are monotonic', Array.from({ length: 60 }, (_, i) => xpForLevel(i + 1)).every((v, i, a) => i === 0 || v > a[i - 1]));
check('the threshold lands exactly on its level', levelForXp(xpForLevel(7)) === 7 && levelForXp(xpForLevel(7) - 1) === 6);

// ── anti-farming ──────────────────────────────────────────────────────────
const farmed = computeProgress([
  ev('completed', '2026-09-15T09:00:00.000Z', { itemId: 'a' }),
  ev('reopened', '2026-09-15T09:01:00.000Z', { itemId: 'a' }),
  ev('completed', '2026-09-15T09:02:00.000Z', { itemId: 'a' }),
  ev('reopened', '2026-09-15T09:03:00.000Z', { itemId: 'a' }),
  ev('completed', '2026-09-15T09:04:00.000Z', { itemId: 'a' }),
], { now: NOW });
check('tick, untick, tick again counts once', farmed.totals.completed === 1, `${farmed.totals.completed} counted`);
check('and earns one completion of XP', farmed.xp === xpForCompletion({ effortMinutes: 30, priority: 2, energy: 3 }), `${farmed.xp} xp`);

const reopenedOnly = computeProgress([
  ev('completed', '2026-09-15T09:00:00.000Z', { itemId: 'b' }),
  ev('reopened', '2026-09-15T10:00:00.000Z', { itemId: 'b' }),
], { now: NOW });
check('done then undone leaves nothing', reopenedOnly.totals.completed === 0 && reopenedOnly.xp === 0);

const repeating = computeProgress([
  ev('recurred', '2026-09-15T08:00:00.000Z', { itemId: 'water' }),
  ev('recurred', '2026-09-15T08:01:00.000Z', { itemId: 'water' }),
  ev('recurred', '2026-09-15T08:02:00.000Z', { itemId: 'water' }),
  ev('recurred', '2026-09-14T08:00:00.000Z', { itemId: 'water' }),
], { now: NOW });
check('a repeating task counts once per day however often it is ticked',
  repeating.totals.completed === 2, `${repeating.totals.completed} counted over 2 days`);

// ── streaks ───────────────────────────────────────────────────────────────
const threeDays = computeProgress([
  ev('completed', day(-2)), ev('completed', day(-1)), ev('completed', day(0)),
], { now: NOW });
check('three days in a row is a streak of three', threeDays.streak.current === 3, `${threeDays.streak.current}`);

const notYetToday = computeProgress([ev('completed', day(-2)), ev('completed', day(-1))], { now: NOW });
check('an unfinished today does not break a streak', notYetToday.streak.current === 2 && !notYetToday.streak.todayDone);

const broken = computeProgress([ev('completed', day(-5)), ev('completed', day(-4)), ev('completed', day(-1))], { now: NOW });
check('a missed day with no freeze ends it', broken.streak.current === 1 && broken.streak.longest === 2,
  `current ${broken.streak.current}, longest ${broken.streak.longest}`);

// Seven days earns a freeze; one missed day spends it and the run survives.
const withFreeze = computeProgress([
  ...Array.from({ length: 7 }, (_, i) => ev('completed', day(-10 + i))), // days -10..-4
  // day -3 missed
  ev('completed', day(-2)), ev('completed', day(-1)), ev('completed', day(0)),
], { now: NOW });
check('seven days banks a freeze, and a miss spends it',
  withFreeze.streak.current === 10 && withFreeze.streak.frozenDays.length === 1,
  `current ${withFreeze.streak.current}, frozen ${withFreeze.streak.frozenDays.join(',')}`);

// Time zones: 23:30 in Riyadh on Monday is 20:30 UTC Monday; 00:30 Tuesday
// in Riyadh is 21:30 UTC Monday. A UTC engine would call both "Monday".
const tz = computeProgress([
  ev('completed', '2026-09-14T20:30:00.000Z'),
  ev('completed', '2026-09-14T21:30:00.000Z'),
], { timeZone: 'Asia/Riyadh', now: new Date('2026-09-15T12:00:00.000Z') });
check('days are counted in your own time zone',
  Object.keys(tz.days).length === 2 && tz.streak.current === 2,
  Object.keys(tz.days).join(' + '));

// ── goal ──────────────────────────────────────────────────────────────────
const goalToday = computeProgress([
  ev('completed', day(0, 9)), ev('completed', day(0, 10)),
], { now: NOW, dailyGoal: 3 });
check('today shows progress toward the goal', goalToday.today.completed === 2 && goalToday.today.goal === 3);

// ── achievements ──────────────────────────────────────────────────────────
const early = computeProgress([ev('completed', '2026-09-15T05:30:00.000Z')], { now: NOW });
check('finishing before seven unlocks the early bird',
  early.achievements.find((a) => a.id === 'earlyBird')?.unlocked === true);
check('and the unlock is dated by the event that earned it',
  early.achievements.find((a) => a.id === 'earlyBird')?.unlockedAt === '2026-09-15T05:30:00.000Z');

const smallHours = computeProgress([ev('completed', '2026-09-15T00:17:00.000Z')], { now: NOW });
check('half past midnight is a night owl, not an early bird',
  smallHours.achievements.find((a) => a.id === 'nightOwl')?.unlocked === true &&
  smallHours.achievements.find((a) => a.id === 'earlyBird')?.unlocked === false);

const locked = computeProgress([ev('completed', day(0))], { now: NOW });
const ten = locked.achievements.find((a) => a.id === 'tenDown');
check('locked achievements show how close you are', ten?.unlocked === false && Math.abs((ten?.progress ?? 0) - 0.1) < 1e-9,
  `${Math.round((ten?.progress ?? 0) * 100)}%`);
check('a locked one never shows as complete', locked.achievements.every((a) => a.unlocked || a.progress < 1));

const focus = computeProgress([
  ev('focus', day(0, 9), { minutes: 50, finished: true }),
  ev('focus', day(0, 11), { minutes: 50, finished: false }),
], { now: NOW });
check('only finished sessions count toward focus time',
  focus.totals.focusMinutes === 50 && focus.totals.focusSessions === 1);

const comeback = computeProgress([ev('completed', day(-20)), ev('completed', day(0))], { now: NOW });
check('returning after a long gap is recognised', comeback.achievements.find((a) => a.id === 'comeback')?.unlocked === true);

const weekend = computeProgress([
  ev('completed', '2026-09-12T10:00:00.000Z'), // Saturday
  ev('completed', '2026-09-13T10:00:00.000Z'), // Sunday
], { now: NOW });
check('both days of one weekend unlocks the weekend one',
  weekend.achievements.find((a) => a.id === 'weekend')?.unlocked === true);
const splitWeekend = computeProgress([
  ev('completed', '2026-09-06T10:00:00.000Z'), // Sunday of one weekend
  ev('completed', '2026-09-12T10:00:00.000Z'), // Saturday of the next
], { now: NOW });
check('but not a Sunday and the following Saturday',
  splitWeekend.achievements.find((a) => a.id === 'weekend')?.unlocked === false);

// ── celebrations ──────────────────────────────────────────────────────────
const before = computeProgress([ev('completed', day(-1))], { now: NOW });
const after = computeProgress([ev('completed', day(-1)), ev('completed', '2026-09-15T05:00:00.000Z')], { now: NOW });
const diff = diffProgress(before, after);
check('a diff reports the XP just earned', diff.xpGained > 0, `+${diff.xpGained}`);
check('and only the achievements that are new', diff.newAchievements.map((a) => a.id).join(',') === 'earlyBird',
  diff.newAchievements.map((a) => a.id).join(','));
check('a first snapshot celebrates nothing', diffProgress(null, after).newAchievements.length === 0);

// ── robustness ────────────────────────────────────────────────────────────
const empty = computeProgress([], { now: NOW });
check('an empty history is level 1 with nothing broken',
  empty.level === 1 && empty.xp === 0 && empty.streak.current === 0 && empty.achievements.every((a) => !a.unlocked));
const future = computeProgress([ev('completed', '2099-01-01T00:00:00.000Z')], { now: NOW });
check('events from the future are ignored', future.totals.completed === 0);
const junk = computeProgress([ev('completed', 'not a date')], { now: NOW });
check('unparseable dates are ignored, not thrown on', junk.totals.completed === 0);

const big: HistoryEvent[] = Array.from({ length: 5000 }, (_, i) =>
  ev('completed', new Date(NOW.getTime() - i * 3_600_000).toISOString()));
const started = performance.now();
const bigProgress = computeProgress(big, { now: NOW });
const ms = performance.now() - started;
check('five thousand events compute quickly', ms < 400, `${ms.toFixed(0)} ms, level ${bigProgress.level}`);
check('the same history gives the same answer',
  JSON.stringify(computeProgress(big, { now: NOW })) === JSON.stringify(bigProgress));

console.log(failed ? `\n${failed} check(s) failed` : '\nthe game rewards the work, not the clicking');
process.exit(failed ? 1 : 0);

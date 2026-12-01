/**
 * The priority grid, checked: a task lands where its fields say, and moving
 * it changes only what the move is about.
 */
import { patchFor, quadrantOf, sortIntoQuadrants } from '../web/src/lib/matrix';
import type { Item } from '../web/src/lib/types';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};

const NOW = new Date('2026-09-16T10:00:00');
const inHours = (h: number) => new Date(NOW.getTime() + h * 3_600_000).toISOString();
let n = 0;
const task = (over: Partial<Item> = {}): Item => ({
  id: over.id ?? `t${n++}`, parentId: null, title: over.title ?? 'Task', notes: '', icon: '', color: '', status: 'open',
  priority: 2, energy: 3, effortMinutes: 30, dueAt: null, startAt: null, recurrence: null, tags: [], blockedBy: [],
  meta: {}, position: 0, pinned: false, displayMode: 'text', inkDrawingId: null,
  createdAt: inHours(-100), updatedAt: inHours(-100), completedAt: null, deletedAt: null, ...over,
});

console.log('matrix\n');

check('high priority due tomorrow: do first', quadrantOf(task({ priority: 3, dueAt: inHours(20) }), NOW) === 'doFirst');
check('high priority, no date: schedule', quadrantOf(task({ priority: 4 }), NOW) === 'schedule');
check('normal priority, overdue: quick win', quadrantOf(task({ dueAt: inHours(-5) }), NOW) === 'quick');
check('normal priority, due next month: later', quadrantOf(task({ dueAt: inHours(24 * 30) }), NOW) === 'later');
check('due in exactly two days is still urgent', quadrantOf(task({ dueAt: inHours(48) }), NOW) === 'quick');
check('and just past it is not', quadrantOf(task({ dueAt: inHours(48.1) }), NOW) === 'later');

const report = task({ priority: 3, dueAt: inHours(24 * 10) });
const toDoFirst = patchFor(report, 'doFirst', NOW)!;
check('schedule → do first moves only the date', Object.keys(toDoFirst).join() === 'dueAt', JSON.stringify(toDoFirst));
check('to today', new Date(toDoFirst.dueAt!).toDateString() === NOW.toDateString(), toDoFirst.dueAt);
check('and it lands where it was dragged', quadrantOf({ ...report, ...toDoFirst }, NOW) === 'doFirst');

const urgent = task({ priority: 4, dueAt: inHours(3) });
const toQuick = patchFor(urgent, 'quick', NOW)!;
check('do first → quick wins moves only the priority', Object.keys(toQuick).join() === 'priority' && toQuick.priority === 2,
  JSON.stringify(toQuick));
const toSchedule = patchFor(urgent, 'schedule', NOW)!;
check('do first → schedule pushes the date a week out, same time of day',
  Object.keys(toSchedule).join() === 'dueAt' && new Date(toSchedule.dueAt!).getHours() === new Date(urgent.dueAt!).getHours()
  && quadrantOf({ ...urgent, ...toSchedule }, NOW) === 'schedule');
const diagonal = patchFor(urgent, 'later', NOW)!;
check('a diagonal move changes both', 'priority' in diagonal && 'dueAt' in diagonal && quadrantOf({ ...urgent, ...diagonal }, NOW) === 'later');
check('raising importance never lowers a critical task', patchFor(task({ priority: 4 }), 'doFirst', NOW)?.priority === undefined);
check('lowering it keeps a low task low', patchFor(task({ priority: 3, dueAt: inHours(2) }), 'quick', NOW)?.priority === 2
  && patchFor(task({ priority: 0, dueAt: inHours(2) }), 'quick', NOW) === null);
check('a task already there needs no change', patchFor(report, 'schedule', NOW) === null);

// Every start, every destination: four tasks, one in each quadrant, sent to all four.
const misses: string[] = [];
for (const q of ['doFirst', 'schedule', 'quick', 'later'] as const) {
  for (const start of [task(), task({ priority: 3 }), task({ dueAt: inHours(1) }), task({ priority: 4, dueAt: inHours(-2) })]) {
    const landed = quadrantOf({ ...start, ...(patchFor(start, q, NOW) ?? {}) }, NOW);
    if (landed !== q) misses.push(`${quadrantOf(start, NOW)}→${q} landed in ${landed}`);
  }
}
check('every one of the sixteen moves lands where it was sent', misses.length === 0, misses.join('; '));

const parent = task({ id: 'p', title: 'Category', priority: 4, dueAt: inHours(1) });
const groups = sortIntoQuadrants([
  parent, task({ parentId: 'p', title: 'Child', priority: 4, dueAt: inHours(5) }),
  task({ title: 'Sooner', priority: 4, dueAt: inHours(2) }),
  task({ title: 'Done', status: 'done', priority: 4, dueAt: inHours(1) }),
], NOW);
check('categories and finished tasks stay out; soonest first',
  groups.doFirst.map((i) => i.title).join() === 'Sooner,Child', groups.doFirst.map((i) => i.title).join());

console.log(failed ? `\n${failed} FAILED` : '\nevery card lands where it is dropped');
process.exit(failed ? 1 : 0);

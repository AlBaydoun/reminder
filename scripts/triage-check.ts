/** Where a swiped card lands, checked — including across a clock change. */
import { decisionFromDrag, deckFrom, dueFor } from '../web/src/lib/triage';
import type { Item } from '../web/src/lib/types';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};

const item = (over: Partial<Item> = {}): Item => ({
  id: 'x', parentId: null, title: 'T', notes: '', icon: '', color: '', status: 'open', priority: 2, energy: 3,
  effortMinutes: 30, dueAt: null, startAt: null, recurrence: null, tags: [], blockedBy: [], meta: {}, position: 0,
  pinned: false, displayMode: 'text', inkDrawingId: null, createdAt: '', updatedAt: '', completedAt: null,
  deletedAt: null, ...over,
});

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min, 0, 0);
const describe = (iso: string) => {
  const d = new Date(iso);
  return `${d.toDateString()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

console.log(`triage (local time zone: ${Intl.DateTimeFormat().resolvedOptions().timeZone})\n`);

const wed = local(2026, 9, 16, 10, 30); // a Wednesday morning
check('today, for an undated task, is the end of the working day',
  describe(dueFor('today', item(), wed, { workEndHour: 19 })) === `${wed.toDateString()} 18:00`,
  describe(dueFor('today', item(), wed, { workEndHour: 19 })));

const late = local(2026, 9, 16, 21, 0);
const lateToday = new Date(dueFor('today', item(), late, { workEndHour: 19 }));
check('today never means a time already gone', lateToday.getTime() > late.getTime() && lateToday.toDateString() === late.toDateString(),
  describe(lateToday.toISOString()));

// The last half-hour of the day: "today" must not slide into tomorrow.
for (const [h, m] of [[23, 30], [23, 45], [23, 59]] as const) {
  const lateNight = local(2026, 9, 16, h, m);
  const due = new Date(dueFor('today', item(), lateNight, { workEndHour: 19 }));
  check(`at ${h}:${String(m).padStart(2, '0')}, today is still today`,
    due.toDateString() === lateNight.toDateString() && due.getTime() >= lateNight.getTime(),
    describe(due.toISOString()));
}

const alreadyToday = item({ dueAt: local(2026, 9, 16, 15, 0).toISOString() });
check('a task already due later today is left alone', dueFor('today', alreadyToday, wed) === alreadyToday.dueAt);

check('tomorrow keeps a task\'s own time',
  describe(dueFor('tomorrow', item({ dueAt: local(2026, 9, 10, 15, 45).toISOString() }), wed)) === `${local(2026, 9, 17).toDateString()} 15:45`,
  describe(dueFor('tomorrow', item({ dueAt: local(2026, 9, 10, 15, 45).toISOString() }), wed)));
check('and uses the start of the day when there was none',
  describe(dueFor('tomorrow', item(), wed, { workStartHour: 8 })) === `${local(2026, 9, 17).toDateString()} 08:00`);

check('next week means Monday, not seven days on',
  new Date(dueFor('nextWeek', item(), wed)).getDay() === 1 && new Date(dueFor('nextWeek', item(), wed)).getDate() === 21,
  describe(dueFor('nextWeek', item(), wed)));
const monday = local(2026, 9, 21, 9);
check('and from a Monday it is the following Monday',
  new Date(dueFor('nextWeek', item(), monday)).getDate() === 28, describe(dueFor('nextWeek', item(), monday)));
const sunday = local(2026, 9, 20, 9);
check('from a Sunday it is the next day',
  new Date(dueFor('nextWeek', item(), sunday)).getDate() === 21, describe(dueFor('nextWeek', item(), sunday)));

// Across a daylight-saving change, "tomorrow at nine" must still be nine. Run
// against whatever zone this machine is in; the test is meaningful anywhere
// that observes DST, and trivially true elsewhere.
const beforeChange = [local(2026, 3, 28, 12), local(2026, 10, 24, 12), local(2026, 3, 7, 12), local(2026, 10, 31, 12)];
const allNine = beforeChange.every((d) => new Date(dueFor('tomorrow', item(), d, { workStartHour: 9 })).getHours() === 9);
check('tomorrow at nine is nine across a clock change', allNine,
  beforeChange.map((d) => new Date(dueFor('tomorrow', item(), d, { workStartHour: 9 })).getHours()).join(','));

// The deck.
const parent = item({ id: 'cat' });
const child = item({ id: 'leaf', parentId: 'cat' });
const blocked = item({ id: 'blocked' });
const done = item({ id: 'done', status: 'done' });
const deck = deckFrom(
  [
    { item: parent, score: 90, blocked: false },
    { item: child, score: 40, blocked: false },
    { item: blocked, score: 99, blocked: true },
    { item: done, score: 80, blocked: false },
    { item: item({ id: 'top' }), score: 70, blocked: false },
  ],
  [parent, child, blocked, done],
);
check('the deck leaves out headings, blocked and finished work',
  deck.map((d) => d.item.id).join(',') === 'top,leaf', deck.map((d) => d.item.id).join(','));

// ── releasing a drag ──────────────────────────────────────────────────────
const v = (x: number, y: number) => ({ x, y });
check('a long drag right is today', decisionFromDrag(v(160, 10), v(0, 0)) === 'today');
check('a long drag up is done', decisionFromDrag(v(5, -150), v(0, 0)) === 'done');
check('a long drag down is next week', decisionFromDrag(v(-8, 140), v(0, 0)) === 'nextWeek');
check('a short slow drag is nothing', decisionFromDrag(v(50, 0), v(120, 0)) === null);
check('a short fast flick counts', decisionFromDrag(v(-60, 0), v(-1400, 0)) === 'tomorrow');
check('even a tiny flick, if it is fast, picks its axis from the speed',
  decisionFromDrag(v(4, -6), v(80, -1500)) === 'done', String(decisionFromDrag(v(4, -6), v(80, -1500))));
check('nudged right, then thrown left, goes left',
  decisionFromDrag(v(80, 0), v(-1200, 0)) === 'tomorrow', String(decisionFromDrag(v(80, 0), v(-1200, 0))));
check('dragged past the line and then pulled back hard is cancelled, not sent across the screen',
  decisionFromDrag(v(130, 0), v(-1600, 0)) === null, String(decisionFromDrag(v(130, 0), v(-1600, 0))));
check('dragged far and still moving the same way commits that way', decisionFromDrag(v(130, 0), v(900, 0)) === 'today');
check('a drag that stopped dead past the line still counts', decisionFromDrag(v(-200, 0), v(0, 0)) === 'tomorrow');

console.log(failed ? `\n${failed} check(s) failed` : '\nevery swipe lands where it says');
process.exit(failed ? 1 : 0);

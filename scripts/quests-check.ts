/**
 * Daily quests, checked.
 *
 * Quests are only fun if they are fair: the same day always had the same
 * three, nobody is set one they cannot do, an unticked task never counts,
 * and the bonus shows up in the same XP everywhere else reads.
 */
import { computeProgress, diffProgress } from '../web/src/lib/progress';
import { chooseQuests, measureQuests, QUEST_XP, SWEEP_XP, type QuestId } from '../web/src/lib/quests';
import type { HistoryEvent } from '../web/src/lib/types';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};

const NOW = new Date('2026-09-16T20:00:00.000Z');
const TODAY = '2026-09-16';
let n = 0;
const ev = (kind: HistoryEvent['kind'], at: string, over: Partial<HistoryEvent> = {}): HistoryEvent => ({
  kind, at, itemId: over.itemId ?? `i${n++}`, title: 'Task', icon: '', effortMinutes: 20, priority: 2, energy: 3, ...over,
});
const at = (day: string, hour: number, minute = 0) => `${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`;
const shift = (day: string, d: number) => new Date(Date.parse(`${day}T12:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
const hourOf = (iso: string) => new Date(iso).getUTCHours();

console.log('quests\n');

// ── Choosing ──────────────────────────────────────────────────────────────
const fresh = chooseQuests(TODAY, []);
check('three a day', fresh.length === 3, fresh.join(','));
check('the same day always draws the same three', chooseQuests(TODAY, []).join() === fresh.join());
const month = Array.from({ length: 30 }, (_, i) => chooseQuests(shift(TODAY, i), []).join());
check('different days draw different sets', new Set(month).size >= 8, `${new Set(month).size} distinct in 30 days`);
const newcomer = new Set(month.flatMap((m) => m.split(',')));
check('a newcomer is never set what they have no way to do',
  !['habit', 'deep', 'focus50', 'five'].some((q) => newcomer.has(q)), [...newcomer].join(','));
check('never "three" and "five" together', month.every((m) => !(m.includes('three') && m.includes('five'))));
const focusy = ['focus25', 'focus50', 'habit'];
check('at most one focus or habit quest a day', month.every((m) => m.split(',').filter((q) => focusy.includes(q)).length <= 1));

// Someone with habits and long tasks gets quests that use them.
const regular: Array<HistoryEvent & { day: string }> = [];
for (let d = 1; d <= 10; d++) {
  const day = shift(TODAY, -d);
  regular.push({ ...ev('recurred', at(day, 8)), day });
  regular.push({ ...ev('completed', at(day, 10), { effortMinutes: 90 }), day });
  for (let k = 0; k < 4; k++) regular.push({ ...ev('completed', at(day, 13 + k)), day });
  regular.push({ ...ev('focus', at(day, 15), { minutes: 30, finished: true }), day });
}
const theirs = new Set(Array.from({ length: 30 }, (_, i) => chooseQuests(shift(TODAY, i), regular.map((e) => ({ ...e, day: shift(TODAY, i - 1) })))).flat());
check('a regular is offered habit, deep-work and stretch quests', ['habit', 'deep', 'five'].every((q) => theirs.has(q as QuestId)), [...theirs].join(','));

// ── Measuring ─────────────────────────────────────────────────────────────
const day = (events: HistoryEvent[]) => events.map((e) => ({ ...e, day: TODAY }));
const [morning] = measureQuests(['morning'], day([ev('completed', at(TODAY, 1)), ev('completed', at(TODAY, 9))]), hourOf);
check('"before noon" counts 9 am, not 1 am', morning.value === 1 && morning.done);
const [combo] = measureQuests(['combo'], day([ev('completed', at(TODAY, 9)), ev('completed', at(TODAY, 9, 40)), ev('completed', at(TODAY, 10, 5))]), hourOf);
check('"two within half an hour" finds the pair', combo.done, `${combo.value}/${combo.target}`);
const [apart] = measureQuests(['combo'], day([ev('completed', at(TODAY, 9)), ev('completed', at(TODAY, 10))]), hourOf);
check('and not an hour apart', !apart.done);
const [focus] = measureQuests(['focus25'], day([
  ev('focus', at(TODAY, 9), { minutes: 40, finished: false }), ev('focus', at(TODAY, 11), { minutes: 20, finished: true }),
]), hourOf);
check('a focus session counts only if kept, and long enough', !focus.done);
const [three] = measureQuests(['three'], day([1, 2, 3, 4, 5].map((h) => ev('completed', at(TODAY, 8 + h)))), hourOf);
check('progress is capped at the target', three.value === 3 && three.done);

// ── Paying out ────────────────────────────────────────────────────────────
// Build a day that satisfies exactly today's drawn quests, whatever they are.
const satisfy = (ids: QuestId[], dayKey: string): HistoryEvent[] => {
  const out: HistoryEvent[] = [];
  const add = (e: HistoryEvent) => out.push(e);
  for (const id of ids) {
    if (id === 'morning') add(ev('completed', at(dayKey, 9)));
    if (id === 'three') [13, 14, 15].forEach((h) => add(ev('completed', at(dayKey, h))));
    if (id === 'five') [13, 14, 15, 16, 17].forEach((h) => add(ev('completed', at(dayKey, h))));
    if (id === 'important') add(ev('completed', at(dayKey, 11), { priority: 4 }));
    if (id === 'energy') add(ev('completed', at(dayKey, 12), { energy: 5 }));
    if (id === 'deep') add(ev('completed', at(dayKey, 12, 30), { effortMinutes: 90 }));
    if (id === 'habit') add(ev('recurred', at(dayKey, 8)));
    if (id === 'combo') [18, 18].forEach((h, i) => add(ev('completed', at(dayKey, h, i * 10))));
    if (id === 'focus25') add(ev('focus', at(dayKey, 10), { minutes: 30, finished: true }));
    if (id === 'focus50') add(ev('focus', at(dayKey, 10), { minutes: 55, finished: true }));
  }
  return out;
};

const todayIds = computeProgress([], { now: NOW }).quests.list.map((q) => q.id);
check('the engine shows today\'s three', todayIds.join() === fresh.join(), todayIds.join());
const swept = computeProgress(satisfy(todayIds, TODAY), { now: NOW });
check('doing them marks all three done', swept.quests.list.every((q) => q.done) && swept.quests.swept);
check('each one is dated by the event that finished it', swept.quests.list.every((q) => q.doneAt !== null));
const plainXp = swept.ledger.reduce((sum, e) => sum + e.xp, 0);
check('and pays 15 each plus 25 for the sweep', swept.xp - plainXp === 3 * QUEST_XP + SWEEP_XP, `${swept.xp - plainXp} bonus`);
check('the bonus is in the day\'s XP too, so the heatmap and recap agree', swept.days[TODAY].xp === swept.xp);
check('a clean sweep unlocks its achievement', swept.achievements.find((a) => a.id === 'questSweep')?.unlocked === true);
check('and counts toward the quest total', swept.totals.questsDone === 3 && swept.totals.sweeps === 1);

// Ticking and unticking does nothing for a quest.
const farmed = computeProgress(
  [1, 2, 3].flatMap((k) => [ev('completed', at(TODAY, 13 + k), { itemId: 'same' }), ev('reopened', at(TODAY, 13 + k, 1), { itemId: 'same' })]),
  { now: NOW },
);
check('ticking and unticking finishes no quest', farmed.quests.list.every((q) => q.value === 0) && farmed.totals.questsDone === 0);

// The past is fixed: what came later does not redraw an earlier day's quests.
const yesterday = shift(TODAY, -1);
const earlier = computeProgress(satisfy(chooseQuests(yesterday, []), yesterday), { now: new Date(`${yesterday}T23:00:00Z`) });
const later = computeProgress([...satisfy(chooseQuests(yesterday, []), yesterday), ...satisfy(todayIds, TODAY)], { now: NOW });
check('a later day does not change what an earlier one paid', later.days[yesterday].xp === earlier.days[yesterday].xp,
  `${earlier.days[yesterday].xp} → ${later.days[yesterday].xp}`);

// Celebrations come from the difference.
const one = satisfy(todayIds, TODAY);
const before = computeProgress(one.slice(0, -1), { now: NOW });
const after = computeProgress(one, { now: NOW });
const diff = diffProgress(before, after);
check('finishing the last quest is reported as new, with the sweep', diff.newQuests.length >= 1 && diff.swept,
  `${diff.newQuests.map((q) => q.id).join(',')} swept=${diff.swept}`);
check('and already-done quests are not reported again', diffProgress(after, after).newQuests.length === 0 && !diffProgress(after, after).swept);

console.log(failed ? `\n${failed} FAILED` : '\nevery quest is fair');
process.exit(failed ? 1 : 0);

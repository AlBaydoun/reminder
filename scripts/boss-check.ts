/**
 * The weekly boss, checked: the same boss all week, health that suits the
 * person's goal, damage that is exactly the week's XP, and a history that
 * does not count weeks before the person started.
 */
import { bossFor, bossHp, mondayOf, pastBosses, weeklyBoss, BOSSES } from '../web/src/lib/boss';
import { computeProgress } from '../web/src/lib/progress';
import type { HistoryEvent } from '../web/src/lib/types';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};

// Thursday 17 September 2026; the week runs Monday 14 to Sunday 20.
const NOW = new Date('2026-09-17T18:00:00.000Z');
let n = 0;
const ev = (day: string, hour = 10, over: Partial<HistoryEvent> = {}): HistoryEvent => ({
  kind: 'completed', at: `${day}T${String(hour).padStart(2, '0')}:00:00.000Z`, itemId: `i${n++}`,
  title: 'Task', icon: '', effortMinutes: 30, priority: 2, energy: 3, ...over,
});

console.log('boss\n');

check('the week starts on Monday', mondayOf('2026-09-17') === '2026-09-14' && mondayOf('2026-09-20') === '2026-09-14' && mondayOf('2026-09-14') === '2026-09-14');
check('one boss all week', ['2026-09-14', '2026-09-16', '2026-09-20'].every((d) => bossFor(mondayOf(d)) === bossFor('2026-09-14')));
check('a new one each Monday', bossFor('2026-09-21') !== bossFor('2026-09-14'));
const six = new Set(Array.from({ length: 6 }, (_, i) => bossFor(new Date(Date.parse('2026-09-14T12:00:00Z') + i * 7 * 86_400_000).toISOString().slice(0, 10))));
check('all six take a turn in six weeks', six.size === BOSSES.length, [...six].join(','));

check('health is five good days of the daily goal', bossHp(3) === 300 && bossHp(5) === 500, `${bossHp(3)}, ${bossHp(5)}`);
check('never trivially small', bossHp(1) >= 100);

// Monday and Wednesday this week, and last Sunday (not this week).
const events = [ev('2026-09-13', 10), ev('2026-09-14', 9), ev('2026-09-14', 11), ev('2026-09-16', 10)];
const progress = computeProgress(events, { now: NOW });
const boss = weeklyBoss(progress, { now: NOW, dailyGoal: 3 });
const weekXp = ['2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17'].reduce((sum, d) => sum + (progress.days[d]?.xp ?? 0), 0);
check('damage is exactly this week\'s XP, quests included', boss.damage === weekXp && weekXp > 0, `${boss.damage} vs ${weekXp}`);
check('last Sunday had XP and still does not count', (progress.days['2026-09-13']?.xp ?? 0) > 0 && boss.damage === weekXp);
check('health left is what remains', boss.remaining === boss.hp - boss.damage && !boss.defeated);
check('three days left after Thursday', boss.daysLeft === 3, String(boss.daysLeft));
check('the week is named', boss.from === '2026-09-14' && boss.to === '2026-09-20');

// A big week beats it, and says when.
const big = [];
for (const day of ['2026-09-14', '2026-09-15', '2026-09-16']) for (let h = 8; h < 18; h++) big.push(ev(day, h, { effortMinutes: 90 }));
const strong = computeProgress(big, { now: NOW });
const beaten = weeklyBoss(strong, { now: NOW, dailyGoal: 3 });
check('a strong week defeats it', beaten.defeated && beaten.remaining === 0);
check('on the day the XP crossed the line', beaten.defeatedOn === '2026-09-14' || beaten.defeatedOn === '2026-09-15', String(beaten.defeatedOn));
check('a bigger goal makes a tougher boss', !weeklyBoss(computeProgress(big.slice(0, 12), { now: NOW }), { now: NOW, dailyGoal: 8 }).defeated);

// The history only reaches back to when the person started.
const history = pastBosses(strong, { now: NOW, dailyGoal: 3 });
check('weeks before the first activity are not losses', history.length === 0, `${history.length} past weeks`);
const longer = computeProgress([...big.map((e) => ({ ...e, at: e.at.replace('2026-09-1', '2026-09-0') })), ev('2026-09-16')], { now: NOW });
const shelf = pastBosses(longer, { now: NOW, dailyGoal: 3 });
check('earlier weeks are listed newest first, beaten or not', shelf.length >= 1 && shelf[0].from === '2026-09-07', shelf.map((b) => `${b.from}:${b.defeated}`).join(' '));

console.log(failed ? `\n${failed} FAILED` : '\nevery boss falls fairly');
process.exit(failed ? 1 : 0);

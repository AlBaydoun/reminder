/** The focus garden's layout: honest, stable, and never overlapping. */
import { gardenRadius, plantGarden } from '../web/src/lib/garden';
import type { HistoryEvent } from '../web/src/lib/types';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};

const session = (i: number, minutes: number, finished: boolean): HistoryEvent => ({
  kind: 'focus', at: new Date(Date.UTC(2026, 8, 1) + i * 3_600_000 * 7).toISOString(), itemId: `i${i}`,
  title: `Task ${i}`, icon: '', effortMinutes: 0, priority: 2, energy: 3, minutes, finished,
});

console.log('garden\n');

const events = Array.from({ length: 300 }, (_, i) => session(i, 10 + (i % 7) * 15, i % 5 !== 0));
const planted = plantGarden([...events, { ...session(999, 30, true), kind: 'completed' }]);

check('one crystal per focus session, nothing else', planted.length === 300, `${planted.length}`);
check('abandoned sessions are planted too, honestly',
  planted.filter((p) => !p.finished).length === 60, `${planted.filter((p) => !p.finished).length} unfinished`);
check('a finished session grows taller than an abandoned one of the same length',
  plantGarden([session(1, 30, true)])[0].height > plantGarden([session(1, 30, false)])[0].height);
check('longer sessions grow bigger crystals',
  plantGarden([session(1, 90, true)])[0].height > plantGarden([session(1, 15, true)])[0].height);

// No two crystals closer than the gap between them should allow.
let closest = Infinity;
for (let i = 0; i < planted.length; i++) {
  for (let j = i + 1; j < planted.length; j++) {
    closest = Math.min(closest, Math.hypot(planted[i].x - planted[j].x, planted[i].z - planted[j].z));
  }
}
check('no two crystals are planted on top of each other', closest > 0.35, `closest pair ${closest.toFixed(2)} apart`);

const before = plantGarden(events.slice(0, 50));
const after = plantGarden(events.slice(0, 51));
check('a new session never moves the ones already planted',
  before.every((p, i) => p.x === after[i].x && p.z === after[i].z));
// \`now\` is an input — freshness is measured against it — so determinism means
// the same history at the same moment. Left to default, two calls a
// millisecond apart differ, which is why the view memoises with a fixed now.
const NOW = Date.UTC(2026, 11, 1);
check('the same history grows the same garden',
  JSON.stringify(plantGarden(events, NOW)) === JSON.stringify(plantGarden(events, NOW)));
check('the garden stays a sensible size even at 300 sessions', gardenRadius(planted) < 20, `radius ${gardenRadius(planted).toFixed(1)}`);
check('an empty history is an empty garden', plantGarden([]).length === 0);

console.log(failed ? `\n${failed} check(s) failed` : '\nthe garden grows true');
process.exit(failed ? 1 : 0);

import { dueFor, type TriageHours } from './triage';
import type { Item } from './types';

/**
 * The urgent / important grid.
 *
 * Important is a property of the task — its priority, high or above. Urgent
 * is a property of the calendar — due within two days, or overdue. Keeping
 * the two on separate fields means moving a card changes exactly one thing
 * per axis crossed, and nothing else: drag "Schedule" to "Do first" and only
 * the date moves; drag "Do first" to "Quick wins" and only the priority does.
 */

export type Quadrant = 'doFirst' | 'schedule' | 'quick' | 'later';
export const QUADRANTS: Quadrant[] = ['doFirst', 'schedule', 'quick', 'later'];

/** Priority at or above this is important (the scale runs 0–4, 3 is "High"). */
export const IMPORTANT_FROM = 3;
/** Due within this long, or overdue, is urgent. */
export const URGENT_WITHIN_MS = 48 * 3_600_000;

export const isImportant = (item: Item) => (item.priority ?? 2) >= IMPORTANT_FROM;
export const isUrgent = (item: Item, now = new Date()) =>
  Boolean(item.dueAt) && Date.parse(item.dueAt!) - now.getTime() <= URGENT_WITHIN_MS;

export function quadrantOf(item: Item, now = new Date()): Quadrant {
  const important = isImportant(item);
  const urgent = isUrgent(item, now);
  if (important && urgent) return 'doFirst';
  if (important) return 'schedule';
  if (urgent) return 'quick';
  return 'later';
}

const importantIn = (q: Quadrant) => q === 'doFirst' || q === 'schedule';
const urgentIn = (q: Quadrant) => q === 'doFirst' || q === 'quick';

/**
 * What to change so a task lands in `to`. Only the axes that differ change:
 * priority up to High or down to Normal, the due date to today or a week out.
 * Returns null when it is already there.
 */
export function patchFor(item: Item, to: Quadrant, now = new Date(), hours: TriageHours = {}): Partial<Item> | null {
  const from = quadrantOf(item, now);
  if (from === to) return null;
  const patch: Partial<Item> = {};

  if (importantIn(to) !== importantIn(from)) {
    patch.priority = importantIn(to) ? Math.max(IMPORTANT_FROM, item.priority ?? 2) : Math.min(2, item.priority ?? 2);
  }
  if (urgentIn(to) !== urgentIn(from)) {
    if (urgentIn(to)) {
      patch.dueAt = dueFor('today', item, now, hours);
    } else {
      // A week out, at the same time of day — far enough to stop being urgent,
      // near enough to stay on the radar.
      const due = new Date(now);
      const keep = item.dueAt ? new Date(item.dueAt) : null;
      due.setDate(due.getDate() + 7);
      if (keep) due.setHours(keep.getHours(), keep.getMinutes(), 0, 0);
      else due.setHours(hours.workStartHour ?? 9, 0, 0, 0);
      patch.dueAt = due.toISOString();
    }
  }
  return patch;
}

/** Open leaf tasks, grouped by quadrant, most pressing first in each. */
export function sortIntoQuadrants(items: Item[], now = new Date()): Record<Quadrant, Item[]> {
  const parents = new Set(items.map((i) => i.parentId).filter(Boolean));
  const groups: Record<Quadrant, Item[]> = { doFirst: [], schedule: [], quick: [], later: [] };
  for (const item of items) {
    if (item.status !== 'open' || item.deletedAt || parents.has(item.id)) continue;
    groups[quadrantOf(item, now)].push(item);
  }
  const due = (i: Item) => (i.dueAt ? Date.parse(i.dueAt) : Infinity);
  for (const q of QUADRANTS) {
    groups[q].sort((a, b) => due(a) - due(b) || (b.priority ?? 2) - (a.priority ?? 2) || a.title.localeCompare(b.title));
  }
  return groups;
}

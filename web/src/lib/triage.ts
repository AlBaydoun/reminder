import type { Item } from './types';

/**
 * Where a swiped card goes.
 *
 * Kept pure and separate from the gesture so the dates can be tested on their
 * own — "tomorrow" is exactly the kind of thing that is right in every
 * timezone but one, and wrong for an hour twice a year.
 */

export type TriageAction = 'today' | 'tomorrow' | 'nextWeek' | 'done';

export interface TriageHours {
  workStartHour?: number;
  workEndHour?: number;
}

/**
 * Keep the time a task already had, if it had one: moving "dentist at 3pm"
 * to tomorrow means tomorrow at 3pm, not tomorrow at nine.
 */
function at(day: Date, item: Item, fallbackHour: number): Date {
  const out = new Date(day);
  if (item.dueAt) {
    const previous = new Date(item.dueAt);
    out.setHours(previous.getHours(), previous.getMinutes(), 0, 0);
  } else {
    out.setHours(fallbackHour, 0, 0, 0);
  }
  return out;
}

/**
 * Add calendar days, not 24-hour blocks: across a daylight-saving change a
 * day is 23 or 25 hours long, and "tomorrow at nine" must still be nine.
 */
function addCalendarDays(date: Date, days: number): Date {
  const out = new Date(date);
  out.setDate(out.getDate() + days);
  return out;
}

export function dueFor(action: Exclude<TriageAction, 'done'>, item: Item, now = new Date(), hours: TriageHours = {}): string {
  const start = hours.workStartHour ?? 9;
  const end = hours.workEndHour ?? 19;

  if (action === 'today') {
    // Already due today, at a time still ahead: leave it alone.
    if (item.dueAt) {
      const due = new Date(item.dueAt);
      if (due.toDateString() === now.toDateString() && due.getTime() > now.getTime()) return item.dueAt;
    }
    // Otherwise the end of today's working day — or, if that has passed, the
    // end of the evening, so "today" never means a time already gone.
    const candidate = new Date(now);
    candidate.setHours(Math.max(start, end - 1), 0, 0, 0);
    if (candidate.getTime() <= now.getTime()) candidate.setHours(23, 0, 0, 0);
    if (candidate.getTime() <= now.getTime()) {
      // Late at night: half an hour from now, but never past midnight. An
      // earlier version added thirty minutes unconditionally, so a card
      // swiped to "today" at 23:45 was filed under tomorrow.
      const endOfDay = new Date(now);
      endOfDay.setHours(23, 59, 59, 0);
      candidate.setTime(Math.min(now.getTime() + 30 * 60_000, endOfDay.getTime()));
      if (candidate.getTime() <= now.getTime()) candidate.setTime(now.getTime());
    }
    return candidate.toISOString();
  }

  if (action === 'tomorrow') return at(addCalendarDays(now, 1), item, start).toISOString();

  // Next week means the start of it — Monday — not "seven days from now",
  // which would just be another Wednesday.
  const daysToMonday = ((8 - now.getDay()) % 7) || 7;
  return at(addCalendarDays(now, daysToMonday), item, start).toISOString();
}

/**
 * The deck: everything that needs a decision, most important first.
 *
 * Categories are left out — a heading is not something you decide about — as
 * is anything blocked, since there is nothing to decide until its blocker is
 * done. What is left is ordered by the same score the focus view uses.
 */
export function deckFrom<T extends { item: Item; score: number; blocked: boolean }>(scored: T[], items: Item[], limit = 40): T[] {
  const parents = new Set(items.filter((i) => !i.deletedAt && i.parentId).map((i) => i.parentId));
  return scored
    .filter((s) => !s.blocked && !parents.has(s.item.id) && s.item.status !== 'done' && !s.item.deletedAt)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** How far, or how fast, a drag has to go to count as a decision. */
export const COMMIT_DISTANCE = 110;
export const COMMIT_VELOCITY = 650;

/**
 * What a released drag means, if anything.
 *
 * Far enough, or fast enough: a short hard flick counts as much as a long
 * drag, because a distance-only threshold makes flicks feel ignored. When the
 * distance alone is not decisive, the throw's direction wins — a card nudged
 * right and then flung left is going left.
 */
export function decisionFromDrag(
  offset: { x: number; y: number },
  velocity: { x: number; y: number },
): TriageAction | null {
  // Which axis? The one the finger travelled furthest on — or, for a flick
  // too short to say, the one it was moving fastest along.
  const travelled = Math.abs(offset.x) + Math.abs(offset.y);
  const horizontal =
    travelled > 12 ? Math.abs(offset.x) >= Math.abs(offset.y) : Math.abs(velocity.x) >= Math.abs(velocity.y);

  const distance = horizontal ? offset.x : offset.y;
  const speed = horizontal ? velocity.x : velocity.y;
  const far = Math.abs(distance) > COMMIT_DISTANCE;
  const fast = Math.abs(speed) > COMMIT_VELOCITY;
  if (!far && !fast) return null;

  // Past the line but being thrown back: the user is pulling it back, so it
  // goes back. Sending it across the screen to the opposite decision would
  // mean travelling through the middle, which no physical card would do.
  if (far && fast && Math.sign(speed) !== Math.sign(distance)) return null;

  const sign = Math.sign(far ? distance : speed);
  if (sign === 0) return null;
  if (horizontal) return sign > 0 ? 'today' : 'tomorrow';
  return sign < 0 ? 'done' : 'nextWeek';
}

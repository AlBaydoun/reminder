import { addDays, dayKeyOf, type Progress } from './progress';

/**
 * A boss a week, beaten by the week's work.
 *
 * Every XP earned Monday to Sunday is a hit. The boss's health is set from
 * the daily goal — about five good days' worth — so it is beatable by
 * someone who has a decent week, whatever "decent" means for them, and not
 * by someone who does nothing. Like the rest of the game it is derived from
 * the counted history, so it cannot be farmed and past weeks stay as they
 * were.
 */

export const BOSSES = ['snoozeHydra', 'clutterGolem', 'deadlineWraith', 'inboxKraken', 'fogOfMaybe', 'somedayDragon'] as const;
export type BossKey = (typeof BOSSES)[number];

/** XP a typical completion is worth, for sizing the boss to the goal. */
const XP_PER_TASK = 20;
const GOOD_DAYS = 5;

export interface BossState {
  key: BossKey;
  /** Monday and Sunday of the week. */
  from: string;
  to: string;
  hp: number;
  damage: number;
  remaining: number;
  defeated: boolean;
  /** The day the week's XP crossed the line. */
  defeatedOn: string | null;
  /** Days left after today, Sunday counting as the last. */
  daysLeft: number;
}

export interface BossOptions {
  timeZone?: string;
  now?: Date;
  dailyGoal?: number;
}

const weekdayIndex = (key: string) => (new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0

export const mondayOf = (day: string) => addDays(day, -weekdayIndex(day));

/** The same boss for everyone in a given week, turning over every Monday. */
export function bossFor(monday: string): BossKey {
  const weeks = Math.floor(Date.parse(`${monday}T12:00:00Z`) / (7 * 86_400_000));
  return BOSSES[((weeks % BOSSES.length) + BOSSES.length) % BOSSES.length];
}

export function bossHp(dailyGoal = 3): number {
  return Math.max(100, Math.round((Math.max(1, dailyGoal) * GOOD_DAYS * XP_PER_TASK) / 10) * 10);
}

function weekState(progress: Progress, monday: string, today: string, hp: number): BossState {
  const to = addDays(monday, 6);
  let damage = 0;
  let defeatedOn: string | null = null;
  for (let i = 0; i < 7; i++) {
    const day = addDays(monday, i);
    if (day > today) break;
    damage += progress.days[day]?.xp ?? 0;
    if (!defeatedOn && damage >= hp) defeatedOn = day;
  }
  return {
    key: bossFor(monday),
    from: monday,
    to,
    hp,
    damage,
    remaining: Math.max(0, hp - damage),
    defeated: damage >= hp,
    defeatedOn,
    daysLeft: Math.max(0, 6 - weekdayIndex(today)),
  };
}

export function weeklyBoss(progress: Progress, options: BossOptions = {}): BossState {
  const today = dayKeyOf(options.now ?? new Date(), options.timeZone ?? 'UTC');
  return weekState(progress, mondayOf(today), today, bossHp(options.dailyGoal));
}

/** The weeks before this one, newest first, and whether each boss fell. */
export function pastBosses(progress: Progress, options: BossOptions & { weeks?: number } = {}): BossState[] {
  const today = dayKeyOf(options.now ?? new Date(), options.timeZone ?? 'UTC');
  const hp = bossHp(options.dailyGoal);
  const firstDay = Object.keys(progress.days).sort()[0];
  const out: BossState[] = [];
  for (let w = 1; w <= (options.weeks ?? 12); w++) {
    const monday = addDays(mondayOf(today), -7 * w);
    // Weeks before anything was ever done are not losses; they did not happen.
    if (!firstDay || addDays(monday, 6) < firstDay) break;
    out.push(weekState(progress, monday, addDays(monday, 6), hp));
  }
  return out;
}

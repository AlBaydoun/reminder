import { Activity, AlarmClock, CalendarClock, CalendarRange, FolderTree, Layers, LayoutGrid, Orbit, PenLine, Repeat, Sprout, Sunrise, Target, Trophy } from 'lucide-react';
import type { Dictionary } from '../i18n/en';

export interface NavEntry {
  to: string;
  icon: typeof Sunrise;
  key: keyof Dictionary['nav'];
  /** Shown beside the name in the command palette. */
  emoji: string;
  /** Only the root route needs exact matching, or it stays highlighted everywhere. */
  end?: boolean;
}

/** Every screen, once. The rail, the phone's tab bar and the palette all read this. */
export const NAV: NavEntry[] = [
  { to: '/', icon: Sunrise, key: 'today', emoji: '☀️', end: true },
  { to: '/plan', icon: CalendarClock, key: 'plan', emoji: '🗓️' },
  { to: '/cards', icon: Layers, key: 'cards', emoji: '🃏' },
  { to: '/progress', icon: Trophy, key: 'progress', emoji: '🏆' },
  { to: '/garden', icon: Sprout, key: 'garden', emoji: '🌱' },
  { to: '/habits', icon: Repeat, key: 'habits', emoji: '🔁' },
  { to: '/matrix', icon: LayoutGrid, key: 'matrix', emoji: '🔲' },
  { to: '/galaxy', icon: Orbit, key: 'galaxy', emoji: '🪐' },
  { to: '/list', icon: FolderTree, key: 'list', emoji: '🗂️' },
  { to: '/focus', icon: Target, key: 'focus', emoji: '🎯' },
  { to: '/timeline', icon: CalendarRange, key: 'timeline', emoji: '📊' },
  { to: '/alarms', icon: AlarmClock, key: 'alarms', emoji: '⏰' },
  { to: '/draw', icon: PenLine, key: 'canvas', emoji: '✏️' },
  { to: '/insights', icon: Activity, key: 'insights', emoji: '📈' },
];

/** A phone has room for a few; these are the ones a to-do list cannot be without. */
export const TAB_ROUTES = ['/', '/list', '/alarms'];

import { renderInk, writeInk } from '../inkWriter';
import type { CustomSound, Drawing, Item, Reminder, User } from '../types';

/**
 * Persistence for the demo build.
 *
 * The published demo has no server — it is a static page — so everything lives
 * in the visitor's own browser. IndexedDB rather than localStorage because
 * uploaded alarm sounds are Blobs, and base64-ing them into a 5 MB string
 * store would break as soon as someone uploaded a real song.
 */

const DB_NAME = 'nexus-demo';
const DB_VERSION = 1;
const STATE_STORE = 'state';
const BLOB_STORE = 'blobs';
const STATE_KEY = 'workspace';

export interface DemoActivity {
  id: string;
  kind: string;
  itemId: string | null;
  createdAt: string;
  /** Extra detail some events carry — a focus session's length, for one. */
  payload?: Record<string, unknown>;
}

export interface DemoBackup {
  id: string;
  kind: 'nightly' | 'manual' | 'pre-restore';
  filename: string;
  size: number;
  itemCount: number;
  createdAt: string;
  /** The snapshot itself, kept inline since there is no filesystem here. */
  payload: string;
}

export interface DemoState {
  user: User;
  items: Item[];
  reminders: Reminder[];
  drawings: Drawing[];
  sounds: CustomSound[];
  activity: DemoActivity[];
  backups: DemoBackup[];
  /** Inverse operations for the last voice batches, keyed by undo id. */
  undo: Record<string, unknown[]>;
  lastNightlyAt: string | null;
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const nowIso = () => new Date().toISOString();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
      if (!db.objectStoreNames.contains(BLOB_STORE)) db.createObjectStore(BLOB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  store: string,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = work(tx.objectStore(store));
    request.onsuccess = () => resolve(request.result as T);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
  });
}

export const readState = () =>
  withStore<DemoState | undefined>(STATE_STORE, 'readonly', (s) => s.get(STATE_KEY));

export const writeState = (state: DemoState) =>
  withStore<IDBValidKey>(STATE_STORE, 'readwrite', (s) => s.put(state, STATE_KEY));

export const readBlob = (id: string) => withStore<Blob | undefined>(BLOB_STORE, 'readonly', (s) => s.get(id));
export const writeBlob = (id: string, blob: Blob) =>
  withStore<IDBValidKey>(BLOB_STORE, 'readwrite', (s) => s.put(blob, id));
export const deleteBlob = (id: string) => withStore<undefined>(BLOB_STORE, 'readwrite', (s) => s.delete(id));

export async function clearAll(): Promise<void> {
  await withStore(STATE_STORE, 'readwrite', (s) => s.clear());
  await withStore(BLOB_STORE, 'readwrite', (s) => s.clear());
}

/** Blob URLs for uploaded sounds, so the player can reach them without a server. */
const soundUrls = new Map<string, string>();

export function registerSoundUrl(id: string, blob: Blob): string {
  const existing = soundUrls.get(id);
  if (existing) URL.revokeObjectURL(existing);
  const url = URL.createObjectURL(blob);
  soundUrls.set(id, url);
  return url;
}

export function soundUrl(id: string): string | undefined {
  return soundUrls.get(id);
}

export function forgetSoundUrl(id: string) {
  const url = soundUrls.get(id);
  if (url) URL.revokeObjectURL(url);
  soundUrls.delete(id);
}

/** Re-create object URLs for every stored sound after a page reload. */
export async function rehydrateSoundUrls(sounds: CustomSound[]): Promise<CustomSound[]> {
  const out: CustomSound[] = [];
  for (const sound of sounds) {
    const blob = await readBlob(sound.id);
    out.push(blob ? { ...sound, url: registerSoundUrl(sound.id, blob) } : sound);
  }
  return out;
}

const item = (partial: Partial<Item> & { id: string; title: string }): Item => ({
  parentId: null,
  notes: '',
  icon: '',
  color: '',
  status: 'open',
  priority: 2,
  energy: 3,
  effortMinutes: 0,
  dueAt: null,
  startAt: null,
  recurrence: null,
  tags: [],
  blockedBy: [],
  meta: {},
  position: 0,
  pinned: false,
  displayMode: 'text',
  inkDrawingId: null,
  createdAt: nowIso(),
  updatedAt: nowIso(),
  completedAt: null,
  deletedAt: null,
  ...partial,
});

/**
 * A phone that keeps its own data starts with nothing in it. No sample tasks
 * to delete, and above all no invented history: a level and a streak the
 * person did not earn would make every number after it a lie.
 */
export function emptyState(locale: User['locale'] = 'en'): DemoState {
  return {
    user: {
      id: 'device-user',
      email: '',
      name: '',
      locale,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      settings: { dailyCapacityMinutes: 240, workStartHour: 9, workEndHour: 19 },
      createdAt: nowIso(),
    },
    items: [],
    reminders: [],
    drawings: [],
    sounds: [],
    activity: [],
    backups: [],
    undo: {},
    lastNightlyAt: null,
  };
}

/**
 * The demo opens on a workspace that already shows the central idea: "Cars"
 * has children so it reads as a category, "Clean the kitchen" has none so it
 * reads as a task, and both are the same kind of row. Dates are relative to
 * the visit so the Today, Timeline and Focus views are never empty.
 */
export function seedState(): DemoState {
  const now = new Date();
  const at = (days: number, hour: number, minute = 0) => {
    const date = new Date(now);
    date.setDate(date.getDate() + days);
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  };

  // One entry is genuinely handwritten, so the demo shows what that looks
  // like in the list: the ink is the row, the words make it searchable.
  const inkStrokes = writeInk('call the plumber', { size: 34, seed: 90210, color: '#a68bff' });
  const inkDrawingId = newId();
  const handwrittenId = newId();

  const cars = newId();
  const cruiser = newId();
  const corolla = newId();
  const home = newId();
  const work = newId();

  const items: Item[] = [
    item({ id: cars, title: 'Cars', icon: '🚗', color: '#4cc2ff', position: 0,
      notes: 'One child per vehicle. Each vehicle keeps its own maintenance list.' }),
    item({ id: cruiser, title: 'Land Cruiser', icon: '🛻', color: '#4cc2ff', parentId: cars, position: 0 }),
    item({ id: newId(), title: 'Oil change', icon: '🛢️', parentId: cruiser, position: 0,
      dueAt: at(-1, 9), priority: 3, effortMinutes: 45,
      recurrence: { freq: 'monthly', interval: 3 } }),
    item({ id: newId(), title: 'Renew insurance', icon: '📄', parentId: cruiser, position: 1,
      dueAt: at(5, 10), priority: 4, effortMinutes: 30 }),
    item({ id: corolla, title: 'Corolla', icon: '🚙', color: '#4cc2ff', parentId: cars, position: 1 }),
    item({ id: newId(), title: 'Replace front tyres', icon: '🛞', parentId: corolla, position: 0,
      dueAt: at(2, 11), effortMinutes: 90, energy: 4 }),
    item({ id: newId(), title: 'Wash it', icon: '🧼', parentId: corolla, position: 1,
      effortMinutes: 20, status: 'done', completedAt: at(-1, 16) }),

    item({ id: home, title: 'Home', icon: '🏠', color: '#8b7bff', position: 1 }),
    item({ id: newId(), title: 'Fix the balcony light', icon: '💡', parentId: home, position: 0,
      dueAt: at(0, 18), effortMinutes: 25 }),
    item({ id: newId(), title: 'Water the plants', icon: '🪴', parentId: home, position: 1,
      dueAt: at(0, 8), effortMinutes: 10,
      recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 4], at: [{ hour: 8, minute: 0 }] } }),
    item({ id: newId(), title: 'Order a new filter', icon: '📦', parentId: home, position: 2, effortMinutes: 10 }),

    item({ id: work, title: 'Work', icon: '💼', color: '#3ddc97', position: 2 }),
    item({ id: newId(), title: 'Send the quarterly report', icon: '📈', parentId: work, position: 0,
      dueAt: at(1, 14), priority: 4, effortMinutes: 120, energy: 5 }),
    item({ id: newId(), title: 'Book the meeting room', icon: '🗓️', parentId: work, position: 1,
      dueAt: at(1, 9), effortMinutes: 5 }),
    // Already done, so the history below has real things in it.
    item({ id: newId(), title: 'Draft the agenda', icon: '📝', parentId: work, position: 2,
      effortMinutes: 30, status: 'done', completedAt: at(-1, 10) }),
    item({ id: newId(), title: 'Reply to the supplier', icon: '✉️', parentId: work, position: 3,
      effortMinutes: 15, status: 'done', completedAt: at(-2, 9) }),
    item({ id: newId(), title: 'Update the roadmap', icon: '🗺️', parentId: work, position: 4,
      effortMinutes: 60, priority: 3, energy: 4, status: 'done', completedAt: at(-3, 11) }),
    item({ id: newId(), title: 'Take out the recycling', icon: '♻️', parentId: home, position: 3,
      effortMinutes: 10, status: 'done', completedAt: at(-1, 19) }),
    item({ id: newId(), title: 'Pay the electricity bill', icon: '🧾', parentId: home, position: 4,
      effortMinutes: 10, priority: 3, status: 'done', completedAt: at(-4, 9) }),

    // No children — so these rows *are* the to-do items.
    item({ id: newId(), title: 'Clean the kitchen', icon: '🧽', color: '#3ddc97', position: 3, effortMinutes: 30 }),
    item({ id: newId(), title: 'Call the dentist', icon: '🦷', color: '#ff8a5c', position: 4,
      dueAt: at(3, 9), effortMinutes: 10 }),
    item({
      id: handwrittenId,
      // The transcription is the title, which is exactly why a handwritten row
      // is searchable, completable and schedulable like any other.
      title: 'call the plumber',
      position: 5,
      dueAt: at(2, 15),
      effortMinutes: 15,
      displayMode: 'ink',
      inkDrawingId,
    }),
  ];

  const drawings: Drawing[] = [
    {
      id: inkDrawingId,
      itemId: handwrittenId,
      title: 'call the plumber',
      strokes: inkStrokes,
      texts: [],
      width: 520,
      height: 90,
      thumbnail: renderInk(inkStrokes, [], { maxWidth: 520 }),
      recognizedText: 'call the plumber',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    },
  ];

  const reminders: Reminder[] = [
    {
      id: newId(),
      itemId: items.find((i) => i.title === 'Water the plants')!.id,
      label: '',
      fireAt: at(0, 8),
      nextFireAt: at(1, 8),
      rrule: { freq: 'weekly', interval: 1, byWeekday: [1, 4], at: [{ hour: 8, minute: 0 }] },
      soundId: 'builtin:birdsong',
      volume: 0.9,
      vibrate: true,
      leadMinutes: [],
      snoozeMinutes: 9,
      snoozedUntil: null,
      escalate: false,
      ringSeconds: 60,
      status: 'scheduled',
      lastFiredAt: null,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    },
    {
      id: newId(),
      itemId: items.find((i) => i.title === 'Send the quarterly report')!.id,
      label: 'Quarterly report is due',
      fireAt: at(1, 13),
      nextFireAt: at(1, 13),
      rrule: null,
      soundId: 'builtin:radar',
      volume: 1,
      vibrate: true,
      leadMinutes: [30],
      snoozedUntil: null,
      snoozeMinutes: 10,
      escalate: true,
      ringSeconds: 90,
      status: 'scheduled',
      lastFiredAt: null,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    },
  ];

  // The workspace has existed for a month, so the history below happened to
  // tasks that were there at the time — habits count nothing from before a
  // task was made.
  const monthAgo = at(-30, 9);
  for (const it of items) {
    it.createdAt = monthAgo;
    it.updatedAt = it.completedAt ?? monthAgo;
  }

  // Three weeks of history, so a first visit already has a level, a streak, a
  // garden with crystals in it and a week worth recapping. It is made of the
  // workspace's own tasks, with a shape a real week has: busy mid-week
  // mornings, a quiet weekend, a day off, and a couple of abandoned sessions.
  const activity: DemoActivity[] = [];
  const byTitle = (title: string) => items.find((i) => i.title === title)!.id;
  const finished = [
    'Draft the agenda', 'Reply to the supplier', 'Update the roadmap', 'Take out the recycling',
    'Pay the electricity bill', 'Wash it', 'Book the meeting room', 'Clean the kitchen',
  ].map(byTitle);
  const plants = byTitle('Water the plants');
  const perDay = [3, 2, 4, 0, 1, 3, 2, 2, 5, 3, 1, 0, 2, 4, 3, 4, 2, 5, 1, 2, 3]; // 21 days ago → yesterday
  const hours = [9, 10, 9, 14, 11, 16, 9];
  let pick = 0;
  perDay.forEach((count, index) => {
    const daysAgo = perDay.length - index;
    for (let n = 0; n < count; n++) {
      activity.push({
        id: newId(),
        kind: 'item.completed',
        itemId: finished[pick++ % finished.length],
        createdAt: at(-daysAgo, hours[(index + n) % hours.length], 10 + n * 7),
      });
    }
    const weekday = new Date(at(-daysAgo, 8)).getDay();
    if (weekday === 1 || weekday === 4) {
      activity.push({ id: newId(), kind: 'item.recurred', itemId: plants, createdAt: at(-daysAgo, 8, 5) });
    }
  });
  const sessions: Array<[number, number, number, boolean]> = [
    // days ago, hour, minutes, kept to the end
    [20, 10, 25, true], [18, 15, 40, true], [16, 11, 12, false], [13, 10, 50, true],
    [11, 14, 25, true], [9, 10, 45, true], [6, 16, 8, false], [4, 10, 30, true], [2, 11, 55, true],
  ];
  for (const [daysAgo, hour, minutes, kept] of sessions) {
    activity.push({
      id: newId(),
      kind: 'focus.session',
      itemId: byTitle('Update the roadmap'),
      createdAt: at(-daysAgo, hour, 30),
      payload: { minutes, finished: kept },
    });
  }
  activity.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return {
    user: {
      id: 'demo-user',
      email: 'you@this-browser',
      name: 'there',
      locale: 'en',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      settings: { dailyCapacityMinutes: 240, workStartHour: 9, workEndHour: 19 },
      createdAt: nowIso(),
    },
    items,
    reminders,
    drawings,
    sounds: [],
    activity,
    backups: [],
    undo: {},
    lastNightlyAt: null,
  };
}

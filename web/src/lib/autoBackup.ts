import { api, IS_LOCAL, IS_ON_DEVICE } from './api';
import { saveDailyCopy } from './native/export';

const WHERE_KEY = 'nexus.lastCopyAt';

/** Where the last daily copy was written, for the backup panel to say. */
export const lastCopyWhere = (): string | null => localStorage.getItem(WHERE_KEY);

/**
 * The phone's version of the server's nightly backup.
 *
 * When the list lives only on the phone, nobody else is keeping a copy. There
 * is no night shift to run a job either — a closed app does nothing — so the
 * first opening of each day takes one: inside the app, to undo a mistake, and
 * as a file outside it, for when the app itself is gone.
 */
export async function runDailyBackup(): Promise<void> {
  // Browsers may clear a site's storage when space runs low, unless asked not to.
  if (IS_LOCAL) void navigator.storage?.persist?.().catch(() => false);
  if (!IS_ON_DEVICE) return;

  const { lastNightly } = await api.listBackups();
  if (lastNightly && new Date(lastNightly).toDateString() === new Date().toDateString()) return;
  // An empty list has nothing to keep, and must never replace a copy that does.
  if ((await api.listItems()).items.length === 0) return;

  await api.runNightlyBackup();
  const saved = await saveDailyCopy(api.exportUrl());
  if (saved) localStorage.setItem(WHERE_KEY, saved.where);
}

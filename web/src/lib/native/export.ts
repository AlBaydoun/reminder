/**
 * Getting data out of the phone app and into someone's hands.
 *
 * On the web an export is a link with `download` on it and the browser does
 * the rest. A phone's web view has no downloads: the same link is pressed and
 * nothing happens, with no error to say so. So here the file is written by
 * the app itself, somewhere the person can reach from the Files app, or
 * handed to the system's share sheet.
 */
import { isAndroid, loadFilesystem, loadShare } from './bridge';

export interface SavedExport {
  /** A name a person can go and find: folder and file. */
  where: string;
}

const today = () => new Date().toISOString().slice(0, 10);
const readUrl = async (url: string) => (await fetch(url, { credentials: 'include' })).text();

/**
 * Write a file to the phone. Resolves null when this is not a phone, so the
 * caller can let the browser handle it.
 *
 * Documents is tried first because it is the one place both platforms show to
 * the user, and on Android it outlives the app being removed. Older Androids
 * refuse it without a storage permission this app has no other use for, so the
 * app's own external folder is the fallback rather than a prompt.
 */
async function writeToPhone(names: string[], data: string): Promise<SavedExport | null> {
  const fs = await loadFilesystem();
  if (!fs) return null;

  const attempts = [{ directory: fs.Directory.External, path: names[0], where: names[0] }];
  // Asked first, because on an older Android simply trying would raise the prompt.
  const allowed = !isAndroid() || (await fs.Filesystem.checkPermissions()).publicStorage === 'granted';
  if (allowed) {
    attempts.unshift(
      ...names.map((name) => ({ directory: fs.Directory.Documents, path: `Nexus/${name}`, where: `Documents/Nexus/${name}` })),
    );
  }

  let lastError: unknown = null;
  for (const attempt of attempts) {
    try {
      await fs.Filesystem.writeFile({
        path: attempt.path,
        directory: attempt.directory,
        data,
        encoding: fs.Encoding.UTF8,
        recursive: true,
      });
      return { where: attempt.where };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('The export could not be saved');
}

/**
 * Android will not let an app replace a file left by an earlier install of
 * itself, so a taken name needs somewhere else to go.
 */
const withSpares = (base: string) => [`${base}.json`, `${base}-2.json`, `${base}-3.json`];

export const saveExportToDevice = async (url: string) =>
  writeToPhone(withSpares(`nexus-export-${today()}`), await readUrl(url));

/**
 * The daily copy. Named by weekday, so a week of them exists at any time and
 * each one replaces itself, with nothing to tidy up.
 */
export async function saveDailyCopy(url: string): Promise<SavedExport | null> {
  const weekday = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date().getDay()];
  return writeToPhone(withSpares(`nexus-auto-${weekday}`), await readUrl(url));
}

/** Hand a copy to another app: Drive, a message, an email to yourself. */
export async function shareExport(url: string, title: string): Promise<void> {
  const [fs, share] = await Promise.all([loadFilesystem(), loadShare()]);
  if (!fs || !share) return;
  const file = await fs.Filesystem.writeFile({
    path: `nexus-export-${today()}.json`,
    directory: fs.Directory.Cache,
    data: await readUrl(url),
    encoding: fs.Encoding.UTF8,
  });
  try {
    await share.share({ title, files: [file.uri] });
  } catch (error) {
    // Closing the share sheet without choosing is an answer, not a failure.
    if (!/cancel/i.test((error as Error).message)) throw error;
  }
}

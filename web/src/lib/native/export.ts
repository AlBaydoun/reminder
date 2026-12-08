/**
 * Saving an export from inside the phone app.
 *
 * On the web an export is a link with `download` on it and the browser does
 * the rest. A phone's web view has no downloads: the same link is pressed and
 * nothing happens, with no error to say so. So here the file is written by
 * the app itself, somewhere the person can reach from the Files app.
 */
import { loadFilesystem } from './bridge';

export interface SavedExport {
  /** A name a person can go and find: folder and file. */
  where: string;
}

const fileName = () => `nexus-export-${new Date().toISOString().slice(0, 10)}.json`;

/**
 * Write the export to the phone. Resolves null when this is not a phone, so
 * the caller can let the browser handle it.
 *
 * Documents is tried first because it is the one place both platforms show to
 * the user. Older Androids refuse it without a storage permission this app has
 * no other use for, so the app's own external folder is the fallback rather
 * than a prompt.
 */
export async function saveExportToDevice(url: string): Promise<SavedExport | null> {
  const fs = await loadFilesystem();
  if (!fs) return null;

  const data = await (await fetch(url, { credentials: 'include' })).text();
  const name = fileName();
  const attempts = [
    { directory: fs.Directory.Documents, path: `Nexus/${name}`, where: `Documents/Nexus/${name}` },
    { directory: fs.Directory.External, path: name, where: name },
  ];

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

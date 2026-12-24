/**
 * The line between the web app and the phone.
 *
 * Everything native is reached through this file, for two reasons. The web
 * build must not pull Capacitor into its bundle, and the rest of the app must
 * not be littered with `if (native)`. So each capability is a plain async
 * function with a web answer and a phone answer, and callers just call it.
 *
 * The imports are dynamic on purpose: `@capacitor/core` and friends are only
 * fetched when the app is actually running inside a shell, so the browser
 * build never downloads code it cannot use.
 */

export type NativePlatform = 'web' | 'ios' | 'android';

/**
 * Built as a phone app, rather than *running* as one. The distinction matters
 * during development, when the native bundle is often opened in a browser.
 */
export const IS_NATIVE_BUILD = import.meta.env.VITE_NATIVE === 'true';

let platform: NativePlatform = 'web';
let ready = false;
let readyPromise: Promise<void> | null = null;

type CapacitorCore = typeof import('@capacitor/core');
let core: CapacitorCore | null = null;

/**
 * Resolve which platform this really is.
 *
 * Called once at startup. Everything else assumes it has run, which is why the
 * promise is cached rather than the work repeated.
 */
export function initNative(): Promise<void> {
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    if (!IS_NATIVE_BUILD) {
      ready = true;
      return;
    }
    try {
      core = await import('@capacitor/core');
      platform = core.Capacitor.getPlatform() as NativePlatform;
      // A native *build* opened in a desktop browser reports 'web', and that
      // is the honest answer — none of the plugins are there.
      if (!core.Capacitor.isNativePlatform()) platform = 'web';
    } catch {
      platform = 'web';
    }
    ready = true;
  })();
  return readyPromise;
}

export const nativePlatform = (): NativePlatform => platform;
export const isNative = (): boolean => ready && platform !== 'web';
export const isIOS = (): boolean => platform === 'ios';
export const isAndroid = (): boolean => platform === 'android';

/** Is this plugin actually present? Guards every call below. */
/**
 * Make a Capacitor plugin safe to hand back from an async function.
 *
 * A plugin object answers to *any* method name by calling the native side, and
 * that includes `then`. A promise that is resolved with such an object asks it
 * for `then`, gets a function, calls it — and waits for an answer the native
 * side will never give, because it has no method of that name. The symptom is
 * `"LocalNotifications.then()" is not implemented` in the log and, far worse,
 * an `await` that never returns: the code after it, which schedules the alarm,
 * simply does not run. Nothing fails; nothing rings.
 *
 * So every plugin leaves this file behind a wrapper that has no `then`.
 */
export function plain<T extends object>(pluginObject: T): T {
  return new Proxy(pluginObject, {
    get: (target, prop) => (prop === 'then' ? undefined : Reflect.get(target, prop)),
  });
}

async function plugin<T>(name: string, load: () => Promise<T>): Promise<T | null> {
  if (!isNative()) return null;
  try {
    if (core && !core.Capacitor.isPluginAvailable(name)) return null;
    return await load();
  } catch {
    return null;
  }
}

export const loadLocalNotifications = () =>
  plugin('LocalNotifications', async () => plain((await import('@capacitor/local-notifications')).LocalNotifications));

export const loadHaptics = () =>
  plugin('Haptics', async () => await import('@capacitor/haptics'));

export const loadApp = () => plugin('App', async () => plain((await import('@capacitor/app')).App));

export const loadStatusBar = () =>
  plugin('StatusBar', async () => await import('@capacitor/status-bar'));

export const loadSplashScreen = () =>
  plugin('SplashScreen', async () => plain((await import('@capacitor/splash-screen')).SplashScreen));

export const loadPreferences = () =>
  plugin('Preferences', async () => plain((await import('@capacitor/preferences')).Preferences));

export const loadShare = () => plugin('Share', async () => plain((await import('@capacitor/share')).Share));

export const loadFilesystem = () =>
  plugin('Filesystem', async () => await import('@capacitor/filesystem'));

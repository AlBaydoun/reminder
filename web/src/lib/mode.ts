/**
 * Which backend this build carries, settled at build time.
 *
 * There are three shapes of the app. The normal one talks to the Node/SQLite
 * server. The published demo is a static page, so it keeps everything in the
 * visitor's browser and opens on a workspace made up for the occasion. And a
 * phone build that was given no server keeps everything on the phone: the same
 * in-app backend as the demo, but it starts empty and it is nobody's demo —
 * it is the person's real list.
 *
 * That last case exists because the alternative was a phone app that opened
 * on a sign-in form with nothing to sign in to.
 */
export const IS_DEMO = import.meta.env.VITE_DEMO === 'true';

/** A phone build with no server baked in: the data lives on the device. */
export const IS_ON_DEVICE =
  !IS_DEMO && import.meta.env.VITE_NATIVE === 'true' && !import.meta.env.VITE_API_BASE;

/** Either way, the backend is inside the app rather than across a network. */
export const IS_LOCAL = IS_DEMO || IS_ON_DEVICE;

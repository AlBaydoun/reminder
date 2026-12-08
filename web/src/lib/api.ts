/**
 * Picks the backend at build time.
 *
 * The normal build talks to the Node/SQLite server. The published demo is a
 * static page with no server behind it, so `VITE_DEMO=true` swaps in an
 * implementation of the same surface that keeps everything in the visitor's
 * own browser. Every call site imports from here and neither knows nor cares
 * which one it got.
 *
 * A phone build with no server address uses that same in-app backend, as the
 * person's own storage rather than as a demo — see `mode.ts`.
 */
import { api as serverApi, ApiError as ServerApiError, getAccessToken as serverGetToken, onAuthChange as serverOnAuthChange, setAccessToken as serverSetToken } from './serverApi';
import { api as demoApi, ApiError as DemoApiError, getAccessToken as demoGetToken, onAuthChange as demoOnAuthChange, setAccessToken as demoSetToken } from './demo/api';
import { IS_LOCAL } from './mode';
import { offlineCapable } from './offline';

export { IS_DEMO, IS_LOCAL, IS_ON_DEVICE } from './mode';

/**
 * The server client is wrapped so a lost connection is a degraded mode rather
 * than a wall: reads fall back to a local mirror, reasoning is computed on the
 * device, and changes queue until there is a network again. The demo needs
 * none of it — its backend is already in the app and never goes away.
 */
export const api: typeof serverApi = IS_LOCAL ? demoApi : offlineCapable(serverApi);
export const ApiError = IS_LOCAL ? DemoApiError : ServerApiError;
export const setAccessToken = IS_LOCAL ? demoSetToken : serverSetToken;
export const getAccessToken = IS_LOCAL ? demoGetToken : serverGetToken;
export const onAuthChange = IS_LOCAL ? demoOnAuthChange : serverOnAuthChange;

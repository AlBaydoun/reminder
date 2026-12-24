import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IS_LOCAL } from './lib/api';
import { setSoundUrlResolver, unlockAudio } from './lib/audio/player';
import { initNative, IS_NATIVE_BUILD, isNative } from './lib/native/bridge';
import { apiUrl } from './lib/native/endpoint';
import './styles/global.css';
import './styles/app.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element is missing from index.html');

if (IS_LOCAL) {
  // Uploaded alarm sounds are blob URLs held by the in-app backend. This has
  // to come before the phone check: a phone that keeps its own data has no
  // server to fetch a sound from.
  void import('./lib/demo/api').then(({ demoSoundUrl }) => setSoundUrlResolver(demoSoundUrl));
} else if (IS_NATIVE_BUILD) {
  // The phone build talks to a server on another origin, so a sound's URL has
  // to be absolute; the default resolver assumes it shares an origin.
  setSoundUrlResolver((soundId) => apiUrl(`/sounds/${soundId}/audio`));
}

// Which platform this is has to be settled before anything asks, because the
// answer decides whether alarms are scheduled with the OS or with a ticker.
const nativeReady = initNative();

void nativeReady.then(async () => {
  if (!isNative()) return;
  const { initNativeShell } = await import('./lib/native/shell');
  await initNativeShell();
});

const root = createRoot(container);
const render = () =>
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );

// A phone build waits the few milliseconds it takes to learn that it is on a
// phone. Rendering first meant the first screens asked "is this native?"
// before the answer existed, and showed the web's advice about keeping a tab
// open to someone holding an app.
if (IS_NATIVE_BUILD) void nativeReady.then(render, render);
else render();

// The very first interaction anywhere on the page is enough to satisfy the
// browser's autoplay policy, so alarms can make sound later without the user
// having to press anything specific.
const primeAudio = () => {
  void unlockAudio();
};
window.addEventListener('pointerdown', primeAudio, { once: true });
window.addEventListener('keydown', primeAudio, { once: true });

// Not in the phone builds. A service worker there would duplicate work the
// OS already does — the app is installed, its files are local, and alarms are
// scheduled with the system rather than with a background script.
if ('serviceWorker' in navigator && import.meta.env.PROD && !IS_NATIVE_BUILD) {
  window.addEventListener('load', () => {
    // BASE_URL so the worker registers correctly under a project sub-path
    // such as /reminder/ on GitHub Pages.
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Offline support and background notifications are a bonus; the app
      // works without them.
    });
  });
}

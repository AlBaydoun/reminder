import { motion } from 'framer-motion';
import { lazy, Suspense, useEffect, type ComponentType } from 'react';
import { runDailyBackup } from './lib/autoBackup';
import { onSynced } from './lib/offline';
import { useProgress } from './store/progress';
import { CelebrationLayer } from './components/game/CelebrationLayer';
import { useStories } from './store/stories';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AlarmOverlay } from './components/AlarmOverlay';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DemoBanner } from './components/DemoBanner';
import { FocusOverlay } from './components/FocusOverlay';
import { ItemDetail } from './components/ItemDetail';
import { Toasts } from './components/Toasts';
import { VoicePanel } from './components/VoicePanel';
import { Spinner } from './components/ui';
import { useAlarms } from './store/alarms';
import { useAuth } from './store/auth';
import { useData } from './store/data';
import { useUi } from './store/ui';
import { TodayView } from './views/TodayView';

/**
 * Today is what people open the app to see, so it is the only screen in the
 * first download. The others follow once it is up, before anyone can tap one.
 */
const waiting: Array<() => Promise<unknown>> = [];
function screen<K extends string>(name: K, load: () => Promise<Record<K, ComponentType>>) {
  waiting.push(load);
  return lazy(() => load().then((module) => ({ default: module[name] })));
}

const AlarmsView = screen('AlarmsView', () => import('./views/AlarmsView'));
const CanvasView = screen('CanvasView', () => import('./views/CanvasView'));
const FocusView = screen('FocusView', () => import('./views/FocusView'));
const PlanView = screen('PlanView', () => import('./views/PlanView'));
const CardsView = screen('CardsView', () => import('./views/CardsView'));
const GardenView = screen('GardenView', () => import('./views/GardenView'));
const HabitsView = screen('HabitsView', () => import('./views/HabitsView'));
const MatrixView = screen('MatrixView', () => import('./views/MatrixView'));
const ProgressView = screen('ProgressView', () => import('./views/ProgressView'));
const GalaxyView = screen('GalaxyView', () => import('./views/GalaxyView'));
const InsightsView = screen('InsightsView', () => import('./views/InsightsView'));
const ListView = screen('ListView', () => import('./views/ListView'));
const SettingsView = screen('SettingsView', () => import('./views/SettingsView'));
const TimelineView = screen('TimelineView', () => import('./views/TimelineView'));
const TrashView = screen('TrashView', () => import('./views/TrashView'));
const Onboarding = screen('Onboarding', () => import('./components/Onboarding'));
const RecapStories = screen('RecapStories', () => import('./components/RecapStories'));

/**
 * Each screen eases in; the old one simply goes. Waiting for it to animate out
 * first made every tap feel late, and an exit that never reported finishing
 * left people stuck on a screen they had already left.
 */
function AnimatedRoutes() {
  const location = useLocation();
  return (
    <motion.div
      key={location.pathname}
      data-route={location.pathname}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      style={{ height: '100%' }}
    >
      <ErrorBoundary>
        <Suspense fallback={<CenteredSpinner />}>
          <Routes location={location}>
            <Route path="/" element={<TodayView />} />
            <Route path="/galaxy" element={<GalaxyView />} />
            <Route path="/list" element={<ListView />} />
            <Route path="/plan" element={<PlanView />} />
            <Route path="/cards" element={<CardsView />} />
            <Route path="/progress" element={<ProgressView />} />
            <Route path="/garden" element={<GardenView />} />
            <Route path="/habits" element={<HabitsView />} />
            <Route path="/matrix" element={<MatrixView />} />
            <Route path="/focus" element={<FocusView />} />
            <Route path="/timeline" element={<TimelineView />} />
            <Route path="/alarms" element={<AlarmsView />} />
            <Route path="/draw" element={<CanvasView />} />
            <Route path="/insights" element={<InsightsView />} />
            <Route path="/settings" element={<SettingsView />} />
            <Route path="/trash" element={<TrashView />} />
            <Route path="*" element={<TodayView />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </motion.div>
  );
}

function SignedInApp() {
  const refresh = useData((s) => s.refresh);
  const refreshSounds = useData((s) => s.refreshSounds);
  const startAlarms = useAlarms((s) => s.start);
  const stopAlarms = useAlarms((s) => s.stop);
  const loaded = useData((s) => s.loaded);
  const onboardedAt = useAuth((s) => s.user?.settings.onboardedAt);
  const dailyGoal = useAuth((s) => s.user?.settings.dailyGoal);

  const onboardingOpen = useStories((s) => s.onboarding);
  const recapOpen = useStories((s) => s.recap !== null);

  // The introduction, once per account — so it follows the person to a new
  // device as already seen, rather than greeting them again.
  useEffect(() => {
    if (loaded && !onboardedAt) useStories.getState().openOnboarding();
  }, [loaded, onboardedAt]);

  useEffect(() => {
    if (typeof dailyGoal === 'number' && dailyGoal > 0) useProgress.getState().setDailyGoal(dailyGoal);
  }, [dailyGoal]);

  useEffect(() => {
    void refresh();
    void refreshSounds();
    startAlarms();
    // Changes made offline reach the server on their own; the workspace has to
    // be reloaded afterwards so the interface stops showing temporary ids.
    void useProgress.getState().refresh();
    const unsubscribe = onSynced(() => {
      void refresh({ silent: true });
      void useProgress.getState().refresh();
    });
    return () => {
      unsubscribe();
      stopAlarms();
    };
  }, [refresh, refreshSounds, startAlarms, stopAlarms]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      for (const load of waiting) void load().catch(() => undefined);
      void runDailyBackup().catch((error) => console.warn('The daily copy could not be saved', error));
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [loaded]);

  // Bring the workspace back in sync after the tab has been in the background.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh({ silent: true });
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppShell>{loaded ? <AnimatedRoutes /> : <CenteredSpinner />}</AppShell>
      <ItemDetail />
      <CommandPalette />
      <VoicePanel />
      <CelebrationLayer />
      <Suspense fallback={null}>
        {onboardingOpen && <Onboarding />}
        {recapOpen && <RecapStories />}
      </Suspense>
    </BrowserRouter>
  );
}

function CenteredSpinner() {
  return (
    <div className="centered-spinner">
      <Spinner size={28} />
    </div>
  );
}

export default function App() {
  const status = useAuth((s) => s.status);
  const bootstrap = useAuth((s) => s.bootstrap);
  const dict = useUi((s) => s.dict);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return (
    <>
      {status === 'unknown' && (
        <div className="boot">
          <span className="boot__logo">◈</span>
          <p className="shimmer-text">{dict.app.name}</p>
        </div>
      )}
      {status === 'signed-out' && <AuthScreen />}
      {status === 'signed-in' && <SignedInApp />}

      {status === 'signed-in' && <FocusOverlay />}
      <AlarmOverlay />
      <DemoBanner />
      <Toasts />
    </>
  );
}

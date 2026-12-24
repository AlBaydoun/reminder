import { motion } from 'framer-motion';
import { Gem, Sprout } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { EmptyState, Spinner } from '../components/ui';
import { plantGarden } from '../lib/garden';
import { plural } from '../lib/plural';
import { useProgress } from '../store/progress';
import { useTranslation, useUi } from '../store/ui';

const GardenScene = lazy(() => import('../three/GardenScene').then((m) => ({ default: m.GardenScene })));

/**
 * The focus garden.
 *
 * Every session you have finished is a crystal, sized by how long it ran. The
 * ones you left early are here too, small and grey — a garden that only showed
 * the good days would be flattering rather than true, and it is the true one
 * that is worth looking at.
 */
export function GardenView() {
  const { dict, locale } = useTranslation();
  const progress = useProgress((s) => s.progress);
  const serverEvents = useProgress((s) => s.serverEvents);
  const localEvents = useProgress((s) => s.localEvents);
  const theme = useUi((s) => s.theme);
  const motionLevel = useUi((s) => s.motion);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // A fixed "now" for this visit, so the garden is not re-planted every render.
  const [now] = useState(() => Date.now());
  const planted = useMemo(
    () => plantGarden([...serverEvents, ...localEvents], now),
    [serverEvents, localEvents, now],
  );
  const selected = planted.find((p) => p.id === selectedId) ?? null;

  const finished = planted.filter((p) => p.finished);
  const hours = Math.round((finished.reduce((sum, p) => sum + p.minutes, 0) / 60) * 10) / 10;
  const kept = planted.length ? Math.round((finished.length / planted.length) * 100) : 0;
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    [locale],
  );

  return (
    <div className="view view--garden" tabIndex={0}>
      <header className="view__head">
        <div className="grow">
          <h1 className="view__title">{dict.garden.title}</h1>
          <p className="view__sub muted">{dict.garden.subtitle}</p>
        </div>
      </header>

      {planted.length > 0 && (
        <div className="garden-stats">
          <span className="garden-stat"><strong className="mono">{finished.length}</strong> {plural(locale, finished.length, dict.garden.crystals)}</span>
          <span className="garden-stat"><strong className="mono">{hours.toLocaleString(locale)}</strong> {dict.garden.hours}</span>
          <span className="garden-stat"><strong className="mono">{kept}%</strong> {dict.garden.kept}</span>
        </div>
      )}

      <div
        className="garden-stage"
        role="img"
        aria-label={dict.garden.summary
          .replace('{n}', String(finished.length))
          .replace('{h}', String(hours))
          .replace('{left}', String(planted.length - finished.length))}
      >
        {!progress ? (
          <div className="garden-loading"><Spinner size={24} /></div>
        ) : planted.length === 0 ? (
          <EmptyState art="sprout" icon={<Sprout size={34} />} title={dict.garden.empty} hint={dict.garden.emptyHint} />
        ) : (
          <Suspense fallback={<div className="garden-loading"><Spinner size={24} /></div>}>
            <GardenScene
              planted={planted}
              selectedId={selectedId}
              onSelect={setSelectedId}
              quality={motionLevel === 'full' ? 'full' : 'balanced'}
              theme={theme === 'light' ? 'light' : 'dark'}
            />
          </Suspense>
        )}

        {selected && (
          <motion.div
            key={selected.id}
            className={`garden-card glass ${selected.finished ? '' : 'is-unfinished'}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', duration: 0.35, bounce: 0.1 }}
          >
            <Gem size={16} />
            <div>
              <strong>{selected.icon} {selected.title || dict.garden.untitled}</strong>
              <p className="faint">
                {dateFormat.format(new Date(selected.at))} ·{' '}
                {dict.plan.minutes.replace('{n}', String(selected.minutes))} ·{' '}
                {selected.finished ? dict.garden.finished : dict.garden.leftEarly}
              </p>
            </div>
          </motion.div>
        )}
      </div>
      {planted.length > 0 && <p className="faint garden-hint">{dict.garden.hint}</p>}
    </div>
  );
}

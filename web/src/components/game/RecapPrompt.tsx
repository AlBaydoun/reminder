import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { lastFullWeekEnd, weeklyRecap } from '../../lib/recap';
import { useCalm } from '../../lib/useCalm';
import { useAuth } from '../../store/auth';
import { useProgress } from '../../store/progress';
import { useStories } from '../../store/stories';
import { useTranslation } from '../../store/ui';

/** Weeks put off with "Later" this session; they come back on the next visit. */
const postponed = new Set<string>();

/**
 * "Your week in review is ready", on Today, from Monday until it is watched.
 *
 * Offered only for a week with something in it — a story of zeros is not a
 * reward — and only once per week: watching it retires the prompt for good,
 * on every device, because the week watched is saved to the account.
 */
export function RecapPrompt() {
  const { dict } = useTranslation();
  const calm = useCalm();
  const loaded = useProgress((s) => s.loaded);
  const serverEvents = useProgress((s) => s.serverEvents);
  const timeZone = useProgress((s) => s.timeZone);
  const seen = useAuth((s) => s.user?.settings.recapSeen);
  const [, setTick] = useState(0);

  const endDay = useMemo(() => lastFullWeekEnd(new Date(), timeZone), [timeZone]);
  const recap = useMemo(
    () => (loaded ? weeklyRecap(serverEvents, { timeZone, endDay }) : null),
    [loaded, serverEvents, timeZone, endDay],
  );

  if (!recap || recap.empty || seen === endDay || postponed.has(endDay)) return null;

  return (
    <motion.div
      className="recap-prompt glass"
      initial={calm ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <button className="recap-prompt__main" onClick={() => useStories.getState().openRecap({ endDay, fromPrompt: true })}>
        <span className="recap-prompt__ring" aria-hidden>
          <span className="recap-prompt__face">
            <Sparkles size={20} />
          </span>
        </span>
        <span className="recap-prompt__text">
          <strong>{dict.recap.ready}</strong>
          <span className="faint">{dict.recap.readyHint.replace('{n}', String(recap.completed))}</span>
        </span>
      </button>
      <button
        className="btn btn-ghost btn-sm"
        onClick={() => {
          postponed.add(endDay);
          setTick((n) => n + 1);
        }}
      >
        {dict.recap.later}
      </button>
    </motion.div>
  );
}

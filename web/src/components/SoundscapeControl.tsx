import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playSoundscape, setSoundscapeVolume, SOUNDSCAPES, soundscapeLevels, stopSoundscape, type Soundscape } from '../lib/audio/soundscape';
import { useCalm } from '../lib/useCalm';
import { useTranslation } from '../store/ui';

type Choice = Soundscape | 'off';
const CHOICE_KEY = 'nexus.soundscape';
const VOLUME_KEY = 'nexus.soundscapeVolume';

const read = <T,>(key: string, fallback: T, valid: (v: unknown) => v is T): T => {
  try {
    const raw = localStorage.getItem(key);
    const value = raw === null ? null : JSON.parse(raw);
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* remembered for this visit only */
  }
};

/**
 * Background sound for the focus screen. It follows the session: it plays
 * while the timer runs, fades out on pause, and stops when the session ends.
 * The choice and the volume are remembered for next time.
 */
export function SoundscapeControl({ running }: { running: boolean }) {
  const { dict } = useTranslation();
  const t = dict.soundscapes;
  const calm = useCalm();
  const [choice, setChoice] = useState<Choice>(() =>
    read<Choice>(CHOICE_KEY, 'off', (v): v is Choice => v === 'off' || (SOUNDSCAPES as readonly unknown[]).includes(v)),
  );
  const [volume, setVolume] = useState(() => read<number>(VOLUME_KEY, 0.6, (v): v is number => typeof v === 'number' && v >= 0 && v <= 1));
  const [open, setOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const bars = useRef<Array<HTMLSpanElement | null>>([]);

  useEffect(() => {
    if (running && choice !== 'off') {
      void playSoundscape(choice, volume).then((ok) => setBlocked(!ok));
    } else {
      stopSoundscape();
    }
    // Volume changes go through setSoundscapeVolume, not a restart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, choice]);

  useEffect(() => () => stopSoundscape(), []);

  // The meter reads the real output, a few times a second's worth of frames,
  // and only while something is meant to be playing.
  useEffect(() => {
    if (calm || !running || choice === 'off') {
      bars.current.forEach((b) => b && (b.style.transform = ''));
      return;
    }
    let frame = 0;
    const buffer = new Uint8Array(128);
    const tick = () => {
      const levels = soundscapeLevels(buffer);
      bars.current.forEach((b, i) => {
        if (b) b.style.transform = `scaleY(${Math.min(1, 0.12 + levels[i] * 0.88).toFixed(3)})`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [calm, running, choice]);

  const pick = (next: Choice) => {
    setChoice(next);
    write(CHOICE_KEY, next);
    // Picking is a tap, which is what a browser needs to allow sound.
    if (next !== 'off' && running) void playSoundscape(next, volume).then((ok) => setBlocked(!ok));
  };

  const label = choice === 'off' ? t.off : t[choice];

  return (
    <div className="soundscape">
      <button
        className={`btn btn-sm soundscape__toggle ${choice !== 'off' ? 'is-on' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${t.label}: ${label}`}
      >
        {choice === 'off' ? (
          <VolumeX size={15} />
        ) : (
          <span className="soundscape__meter" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} ref={(el) => (bars.current[i] = el)} className="soundscape__bar" />
            ))}
          </span>
        )}
        {label}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="soundscape__panel glass"
            initial={calm ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="soundscape__choices" role="radiogroup" aria-label={t.label}>
              {(['off', ...SOUNDSCAPES] as Choice[]).map((c) => (
                <button
                  key={c}
                  role="radio"
                  aria-checked={choice === c}
                  className={`chip soundscape__choice ${choice === c ? 'is-on' : ''}`}
                  onClick={() => pick(c)}
                >
                  {SOUNDSCAPE_EMOJI[c]} {c === 'off' ? t.off : t[c]}
                </button>
              ))}
            </div>
            <label className="soundscape__volume">
              <Volume2 size={14} />
              <span className="sr-only">{t.volume}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                aria-label={t.volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  write(VOLUME_KEY, v);
                  setSoundscapeVolume(v);
                }}
              />
            </label>
            {blocked && <p className="faint soundscape__note">{t.unavailable}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const SOUNDSCAPE_EMOJI: Record<Choice, string> = { off: '🔇', rain: '🌧️', waves: '🌊', brown: '🟤', forest: '🌲', fire: '🔥' };

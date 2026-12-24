import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
  type PanInfo,
} from 'framer-motion';
import { Flame, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { intlTag } from '../i18n';
import { formatDuration } from '../lib/format';
import { weeklyRecap, type WeeklyRecap } from '../lib/recap';
import type { Locale } from '../lib/types';
import { useLayer } from '../lib/layers';
import { useCalm } from '../lib/useCalm';
import { useAuth } from '../store/auth';
import { useData } from '../store/data';
import { useProgress } from '../store/progress';
import { useStories } from '../store/stories';
import { useTranslation } from '../store/ui';
import { Medal } from './game/Medal';
import { TierGlyph } from './game/TierGlyph';
import { CountUp } from './game/CountUp';

/**
 * The week, told back as a run of full-screen story cards.
 *
 * Each card has a bar at the top that fills while it shows, then the next one
 * comes on its own. Tap the far side to go on and the near side to go back,
 * hold anywhere to pause, swipe down to put it away. Every gesture also has a
 * key and a button, and under calm motion the cards change with a plain fade.
 */

type SlideKind = 'intro' | 'days' | 'focus' | 'places' | 'rhythm' | 'level' | 'outro' | 'empty';

/** How long each card shows before the next. Long enough to read twice. */
const SLIDE_MS = 6500;
/** A press held longer than this pauses instead of turning the card. */
const HOLD_MS = 200;
/** Share of the width, on the "back" side, that goes back when tapped. */
const BACK_ZONE = 0.3;
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 600;

export function RecapStories() {
  const recap = useStories((s) => s.recap);
  if (!recap) return null;
  return <RecapDialog endDay={recap.endDay} />;
}

function slidesFor(recap: WeeklyRecap): SlideKind[] {
  if (recap.empty) return ['empty'];
  const slides: SlideKind[] = ['intro', 'days'];
  if (recap.sessions > 0) slides.push('focus');
  // Only worth a card when the week had a shape: two places, one of them busy.
  if (recap.places.length > 1 && recap.places[0].count > 1) slides.push('places');
  if (recap.bestHour !== null) slides.push('rhythm');
  slides.push('level', 'outro');
  return slides;
}

function RecapDialog({ endDay }: { endDay?: string }) {
  const { dict, dir, locale } = useTranslation();
  const t = dict.recap;
  const close = useStories((s) => s.closeRecap);
  const saveSettings = useAuth((s) => s.saveSettings);
  const serverEvents = useProgress((s) => s.serverEvents);
  const localEvents = useProgress((s) => s.localEvents);
  const timeZone = useProgress((s) => s.timeZone);
  const dailyGoal = useProgress((s) => s.dailyGoal);
  const items = useData((s) => s.items);
  const calm = useCalm();
  const rtl = dir === 'rtl';

  const recap = useMemo(() => {
    const byId = new Map(items.map((i) => [i.id, i]));
    // The top-level category a task lives in, for "where it went". A task
    // with no parent is its own place.
    const rootOf = (id: string) => {
      let node = byId.get(id);
      if (!node?.parentId) return null;
      let guard = 0;
      while (node?.parentId && byId.has(node.parentId) && guard++ < 64) node = byId.get(node.parentId);
      return node ? { id: node.id, title: node.title, icon: node.icon } : null;
    };
    return weeklyRecap([...serverEvents, ...localEvents], { timeZone, endDay, dailyGoal, rootOf });
  }, [items, serverEvents, localEvents, timeZone, endDay, dailyGoal]);

  // Watching last week's recap is what retires the prompt for it.
  useEffect(() => {
    if (endDay) void saveSettings({ recapSeen: endDay });
  }, [endDay, saveSettings]);

  const slides = useMemo(() => slidesFor(recap), [recap]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const fill = useMotionValue(0);
  const timer = useRef<AnimationPlaybackControls | null>(null);
  const last = slides.length - 1;

  const go = useCallback(
    (to: number) => {
      if (to > last) {
        close();
        return;
      }
      const next = Math.max(0, to);
      setDirection(next >= index ? 1 : -1);
      setIndex(next);
    },
    [close, index, last],
  );

  // Each card's bar fills linearly — it shows time passing, and time passes
  // linearly — then the next card comes. The last card stays until dismissed.
  useEffect(() => {
    fill.set(0);
    const controls = animate(fill, 1, {
      duration: SLIDE_MS / 1000,
      ease: 'linear',
      onComplete: () => {
        if (index < last) go(index + 1);
      },
    });
    timer.current = controls;
    return () => controls.stop();
    // go changes with index; restarting on index alone is the intent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, last]);

  const stopped = paused || holding;
  useEffect(() => {
    if (stopped) timer.current?.pause();
    else timer.current?.play();
  }, [stopped, index]);

  // Nothing advances behind a hidden tab.
  useEffect(() => {
    const onVisible = () => setPaused((p) => (document.visibilityState === 'hidden' ? true : p));
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useLayer(true, close);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) go(index + 1);
      else if (event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) go(index - 1);
      else if (event.key === ' ') {
        event.preventDefault();
        setPaused((p) => !p);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [go, index, rtl]);

  // ── Press, hold and swipe ──────────────────────────────────────────────
  const y = useMotionValue(0);
  // The backdrop fades and the card shrinks exactly as far as it has been pulled.
  const backdrop = useTransform(y, [0, 320], [1, 0.2]);
  const scale = useTransform(y, [0, 320], [1, 0.9]);
  const press = useRef<{ at: number; x: number; timer: number; dragged: boolean } | null>(null);

  const onPointerDown = (event: React.PointerEvent) => {
    if ((event.target as HTMLElement).closest('button')) return;
    const timerId = window.setTimeout(() => setHolding(true), HOLD_MS);
    press.current = { at: Date.now(), x: event.clientX, timer: timerId, dragged: false };
  };
  const onPointerUp = (event: React.PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    window.clearTimeout(p.timer);
    if (holding) {
      setHolding(false);
      return;
    }
    if (p.dragged || Date.now() - p.at >= HOLD_MS) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const share = (event.clientX - box.left) / box.width;
    const back = rtl ? share > 1 - BACK_ZONE : share < BACK_ZONE;
    go(back ? index - 1 : index + 1);
  };
  const onDragStart = () => {
    if (press.current) {
      press.current.dragged = true;
      window.clearTimeout(press.current.timer);
    }
    setHolding(true);
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    setHolding(false);
    if (info.offset.y > DISMISS_DISTANCE || info.velocity.y > DISMISS_VELOCITY) {
      close();
      return;
    }
    animate(y, 0, { type: 'spring', stiffness: 500, damping: 40, velocity: info.velocity.y });
  };

  const kind = slides[index];
  const offset = calm ? 0 : 36 * direction * (rtl ? -1 : 1);

  return (
    <motion.div
      className="recap"
      role="dialog"
      aria-modal="true"
      aria-label={t.label}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div className="recap__backdrop" style={{ opacity: backdrop }} />
      <motion.div
        className={`recap__card recap__card--${kind}`}
        style={{ y, scale }}
        drag={calm ? false : 'y'}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        dragMomentum={false}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        initial={calm ? false : { scale: 0.94, y: 40 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', duration: 0.45, bounce: 0 }}
      >
        <div className="recap__bars" aria-hidden>
          {slides.map((s, i) => (
            <span key={s} className="recap__bar">
              <Fill index={i} current={index} fill={fill} />
            </span>
          ))}
        </div>

        <div className="recap__top">
          <span className="recap__range">
            {t.range.replace('{from}', shortDate(recap.from, locale)).replace('{to}', shortDate(recap.to, locale))}
          </span>
          <div className="recap__controls">
            <button
              className="btn btn-ghost btn-icon"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? t.play : t.pause}
              aria-pressed={paused}
            >
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
            <button className="btn btn-ghost btn-icon" onClick={close} aria-label={t.close}>
              <X size={20} />
            </button>
          </div>
        </div>

        <div
          className="recap__stage"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            if (press.current) window.clearTimeout(press.current.timer);
            press.current = null;
            setHolding(false);
          }}
        >
          <AnimatePresence initial={false} custom={offset} mode="popLayout">
            <motion.div
              key={kind}
              className="recap__slide"
              custom={offset}
              initial={{ opacity: 0, x: offset }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -offset, transition: { duration: 0.18 } }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              aria-live="polite"
            >
              <SlideBody
                kind={kind}
                recap={recap}
                calm={calm}
                onAgain={() => go(0)}
                onDone={close}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {index === 0 && <p className="recap__hint">{t.hint}</p>}
      </motion.div>
    </motion.div>
  );
}

function Fill({ index, current, fill }: { index: number; current: number; fill: MotionValue<number> }) {
  if (index < current) return <span className="recap__bar-fill" style={{ transform: 'scaleX(1)' }} />;
  if (index > current) return <span className="recap__bar-fill" style={{ transform: 'scaleX(0)' }} />;
  return <motion.span className="recap__bar-fill" style={{ scaleX: fill }} />;
}

function shortDate(key: string, locale: Locale) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString(intlTag(locale), {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function weekdayName(key: string, locale: Locale, style: 'long' | 'narrow' | 'short') {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString(intlTag(locale), { weekday: style, timeZone: 'UTC' });
}

/**
 * One card's contents. The lead — a number, a chart, a dial — arrives first
 * and largest; the words arrive a beat behind, smaller and closer.
 */
function SlideBody({
  kind,
  recap,
  calm,
  onAgain,
  onDone,
}: {
  kind: SlideKind;
  recap: WeeklyRecap;
  calm: boolean;
  onAgain(): void;
  onDone(): void;
}) {
  const { dict, locale } = useTranslation();
  const t = dict.recap;
  const lead = calm
    ? {}
    : {
        initial: { opacity: 0, scale: 0.85, y: 20 },
        animate: { opacity: 1, scale: 1, y: 0 },
        transition: { type: 'spring' as const, duration: 0.7, bounce: 0.25, delay: 0.05 },
      };
  const follow = (delay: number) =>
    calm
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  switch (kind) {
    case 'intro': {
      const diff = recap.previousCompleted === null ? null : recap.completed - recap.previousCompleted;
      const compare =
        diff === null
          ? t.first
          : diff > 0
            ? t.more.replace('{n}', String(diff))
            : diff < 0
              ? t.fewer.replace('{n}', String(-diff))
              : t.same;
      return (
        <div className="recap-intro">
          <motion.p className="recap__kicker" {...follow(0)}>{t.introKicker}</motion.p>
          <motion.div className="recap-intro__number" {...lead}>
            <span className="recap-intro__burst" aria-hidden />
            <CountUp value={recap.completed} duration={1.4} delay={0.25} />
          </motion.div>
          <motion.p className="recap-intro__label" {...follow(0.25)}>{t.finished}</motion.p>
          <motion.span className={`chip recap-intro__compare ${diff !== null && diff > 0 ? 'is-up' : ''}`} {...follow(0.4)}>
            {compare}
          </motion.span>
        </div>
      );
    }

    case 'days': {
      const max = Math.max(1, ...recap.days.map((d) => d.completed));
      const best = recap.bestDay;
      return (
        <div className="recap-days">
          <motion.h2 className="recap__title" {...follow(0)}>{t.daysTitle}</motion.h2>
          <div className="recap-days__chart" role="img" aria-label={recap.days.map((d) => `${weekdayName(d.date, locale, 'long')} ${d.completed}`).join(', ')}>
            {recap.days.map((d, i) => {
              const isBest = best?.date === d.date;
              return (
                <div key={d.date} className={`recap-days__col ${isBest ? 'is-best' : ''}`}>
                  <span className="recap-days__count mono">{d.completed || ''}</span>
                  <motion.span
                    className="recap-days__bar"
                    style={{ height: `${Math.max(4, (d.completed / max) * 100)}%` }}
                    initial={calm ? false : { scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    // A wave from the start of the week, quickening as it goes.
                    transition={{ type: 'spring', duration: 0.7, bounce: 0.2, delay: 0.15 + Math.sqrt(i) * 0.09 }}
                  />
                  <span className="recap-days__day">{weekdayName(d.date, locale, 'narrow')}</span>
                </div>
              );
            })}
          </div>
          {best && (
            <motion.p className="recap__body" {...follow(0.6)}>
              {t.daysBody.replace('{day}', weekdayName(best.date, locale, 'long')).replace('{n}', String(best.completed))}
            </motion.p>
          )}
        </div>
      );
    }

    case 'focus': {
      const shown = Math.min(14, recap.sessions);
      const keptShown = Math.min(recap.keptSessions, shown);
      return (
        <div className="recap-focus">
          <motion.h2 className="recap__title" {...follow(0)}>{t.focusTitle}</motion.h2>
          <motion.div className="recap-focus__time" {...lead}>
            <CountUp
              value={recap.focusMinutes}
              duration={1.2}
              delay={0.2}
              format={(n) => formatDuration(Math.round(n), dict)}
            />
          </motion.div>
          <div className="recap-focus__crystals" aria-hidden>
            {Array.from({ length: shown }, (_, i) => (
              <motion.svg
                key={i}
                viewBox="0 0 20 34"
                className={`recap-focus__crystal ${i < keptShown ? '' : 'is-left'}`}
                initial={calm ? false : { opacity: 0, scale: 0.3, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', duration: 0.5, bounce: 0.35, delay: 0.45 + i * 0.05 }}
              >
                <polygon points="10,0 19,9 17,34 3,34 1,9" />
              </motion.svg>
            ))}
          </div>
          <motion.p className="recap__body" {...follow(0.7)}>
            {t.focusKept.replace('{kept}', String(recap.keptSessions)).replace('{total}', String(recap.sessions))}
          </motion.p>
        </div>
      );
    }

    case 'places': {
      const max = Math.max(1, ...recap.places.map((p) => p.count));
      return (
        <div className="recap-places">
          <motion.h2 className="recap__title" {...follow(0)}>{t.placesTitle}</motion.h2>
          <ol className="recap-places__list">
            {recap.places.map((place, i) => (
              <motion.li
                key={place.id ?? place.title}
                className="recap-places__row"
                initial={calm ? false : { opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.15 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="recap-places__icon">{place.icon || '•'}</span>
                <span className="recap-places__name">{place.title}</span>
                <span className="recap-places__track">
                  <motion.span
                    className="recap-places__fill"
                    style={{ width: `${(place.count / max) * 100}%` }}
                    initial={calm ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ type: 'spring', duration: 0.8, bounce: 0, delay: 0.3 + i * 0.12 }}
                  />
                </span>
                <span className="recap-places__count mono">{place.count}</span>
              </motion.li>
            ))}
          </ol>
        </div>
      );
    }

    case 'rhythm': {
      const hour = recap.bestHour ?? 9;
      // The hour is already in the person's own zone, so it is written out in
      // UTC to stop the browser shifting it a second time.
      const label = new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(
        new Date(Date.UTC(2026, 0, 1, hour)),
      );
      return (
        <div className="recap-rhythm">
          <motion.h2 className="recap__title" {...follow(0)}>{t.rhythmTitle}</motion.h2>
          <motion.div className="recap-rhythm__dial" {...lead}>
            <svg viewBox="0 0 200 200" aria-hidden>
              <circle cx="100" cy="100" r="86" className="recap-rhythm__face" />
              {Array.from({ length: 24 }, (_, h) => {
                const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
                const long = h % 6 === 0;
                return (
                  <line
                    key={h}
                    x1={100 + Math.cos(a) * (long ? 66 : 72)}
                    y1={100 + Math.sin(a) * (long ? 66 : 72)}
                    x2={100 + Math.cos(a) * 80}
                    y2={100 + Math.sin(a) * 80}
                    className={`recap-rhythm__tick ${h === hour ? 'is-on' : ''}`}
                  />
                );
              })}
              <motion.g
                initial={calm ? false : { rotate: (hour / 24) * 360 - 120 }}
                animate={{ rotate: (hour / 24) * 360 }}
                transition={{ type: 'spring', stiffness: 60, damping: 12, delay: 0.3 }}
                style={{ originX: '100px', originY: '100px' }}
              >
                <line x1="100" y1="100" x2="100" y2="34" className="recap-rhythm__hand" />
                <circle cx="100" cy="30" r="9" className="recap-rhythm__tip" />
              </motion.g>
              <circle cx="100" cy="100" r="6" className="recap-rhythm__hub" />
            </svg>
            <span className="recap-rhythm__label mono">{label}</span>
          </motion.div>
          <motion.p className="recap__body" {...follow(0.6)}>{t.rhythmBody.replace('{hour}', label)}</motion.p>
        </div>
      );
    }

    case 'level': {
      const changed = recap.tierTo !== recap.tierFrom;
      return (
        <div className="recap-level">
          <motion.h2 className="recap__title" {...follow(0)}>{t.xpTitle}</motion.h2>
          <motion.div className="recap-level__xp" {...lead}>
            <CountUp value={recap.xp} duration={1.3} delay={0.2} />
            <span className="recap-level__unit">XP</span>
          </motion.div>
          <motion.div className="recap-level__tiers" {...follow(0.35)}>
            {changed && (
              <>
                <TierGlyph tier={recap.tierFrom} size={56} />
                <span className="recap-level__arrow" aria-hidden>→</span>
              </>
            )}
            <TierGlyph tier={recap.tierTo} size={changed ? 84 : 72} />
          </motion.div>
          <motion.p className="recap__body" {...follow(0.45)}>
            {recap.levelTo > recap.levelFrom
              ? t.levelUp.replace('{from}', String(recap.levelFrom)).replace('{to}', String(recap.levelTo))
              : t.levelSame.replace('{n}', String(recap.levelTo))}
            {' · '}
            {dict.progress.tier[recap.tierTo]}
          </motion.p>
          {recap.achievements.length > 0 && (
            <motion.div className="recap-level__medals" {...follow(0.6)}>
              <span className="recap__kicker">{t.unlocked}</span>
              <div className="recap-level__medal-row">
                {recap.achievements.slice(0, 4).map((a) => (
                  <div key={a.id} className="recap-level__medal">
                    <Medal achievement={a} size={48} />
                    <span>{dict.progress.badge[a.id].name}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      );
    }

    case 'outro':
      return (
        <div className="recap-outro">
          <motion.div className={`recap-outro__flame ${recap.streak.current > 0 ? 'is-lit' : ''}`} {...lead}>
            <Flame size={72} />
            {recap.streak.current > 0 && <span className="mono">{recap.streak.current}</span>}
          </motion.div>
          <motion.h2 className="recap__title" {...follow(0.2)}>{t.outroTitle}</motion.h2>
          <motion.p className="recap__body" {...follow(0.3)}>
            {recap.streak.current > 0 ? t.streak.replace('{n}', String(recap.streak.current)) : t.noStreak}
          </motion.p>
          <motion.div className="recap-outro__actions" {...follow(0.45)}>
            <button className="btn" onClick={onAgain}>
              <RotateCcw size={16} />
              {t.again}
            </button>
            <button className="btn btn-primary" onClick={onDone}>
              {t.done}
            </button>
          </motion.div>
        </div>
      );

    case 'empty':
      return (
        <div className="recap-outro">
          <motion.p className="recap__body recap__body--large" {...follow(0)}>{t.empty}</motion.p>
          <button className="btn btn-primary" onClick={onDone}>{t.done}</button>
        </div>
      );
  }
}

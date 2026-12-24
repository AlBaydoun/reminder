import { animate, motion, useMotionValue, type PanInfo, type Variants } from 'framer-motion';
import { ArrowLeft, ArrowRight, Bell, CalendarDays, Mic } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLayer } from '../lib/layers';
import { useCalm } from '../lib/useCalm';
import { useAuth } from '../store/auth';
import { useProgress } from '../store/progress';
import { useStories } from '../store/stories';
import { useTranslation } from '../store/ui';
import { TierGlyph } from './game/TierGlyph';

/**
 * The introduction: five slides, shown once per account.
 *
 * It is a carousel you can drag, flick, click or arrow through. While a finger
 * is down the track follows it exactly; on release a spring carries on at the
 * speed the finger left, so a flick feels thrown and a slow drag settles. Each
 * slide's picture leads and its words follow a beat behind, because the
 * picture is what the eye goes to first.
 */

const SLIDES = ['welcome', 'voice', 'cards', 'focus', 'level'] as const;
type SlideKey = (typeof SLIDES)[number];
const GOALS = [1, 3, 5, 8];

/** A drag past this share of the width turns the page, as does a quick flick. */
const COMMIT_SHARE = 0.22;
const COMMIT_VELOCITY = 500;

export function Onboarding() {
  const open = useStories((s) => s.onboarding);
  if (!open) return null;
  return <OnboardingDialog />;
}

function OnboardingDialog() {
  const { dict, dir } = useTranslation();
  const t = dict.onboarding;
  const close = useStories((s) => s.closeOnboarding);
  const saveSettings = useAuth((s) => s.saveSettings);
  const savedGoal = useAuth((s) => Number(s.user?.settings.dailyGoal ?? 0));
  const setDailyGoal = useProgress((s) => s.setDailyGoal);
  const calm = useCalm();

  const [index, setIndex] = useState(0);
  const [goal, setGoal] = useState(GOALS.includes(savedGoal) ? savedGoal : 3);
  const viewport = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const [width, setWidth] = useState(0);
  const x = useMotionValue(0);
  const rtl = dir === 'rtl';
  // In a right-to-left layout the slides run leftwards, so the track moves the other way.
  const sign = rtl ? 1 : -1;
  const last = SLIDES.length - 1;

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const settle = useCallback(
    (to: number, velocity = 0) => {
      const target = sign * to * width;
      if (calm) {
        x.set(target);
        return;
      }
      // No bounce for a button press — nothing was thrown. A release after a
      // drag keeps the finger's speed and lands with a little give.
      animate(x, target, { type: 'spring', stiffness: 380, damping: 38, velocity, bounce: velocity ? 0.15 : 0 });
    },
    [calm, sign, width, x],
  );

  // Keep the track on the current slide when the size changes.
  useEffect(() => {
    x.set(sign * index * width);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  const go = useCallback(
    (to: number, velocity = 0) => {
      const clamped = Math.max(0, Math.min(last, to));
      setIndex(clamped);
      settle(clamped, velocity);
    },
    [last, settle],
  );

  const finish = useCallback(() => {
    setDailyGoal(goal);
    void saveSettings({ onboardedAt: new Date().toISOString(), dailyGoal: goal });
    close();
  }, [close, goal, saveSettings, setDailyGoal]);

  useEffect(() => {
    nextButton.current?.focus({ preventScroll: true });
  }, []);

  useLayer(true, finish);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
      const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
      if (event.key === forward) go(index + 1);
      if (event.key === backward) go(index - 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [go, index, rtl]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    // Turn the offset and speed into "forward" or "back" in reading order:
    // the track moves by `sign` per page, so travel in that direction is forward.
    const along = sign * info.offset.x;
    const speed = sign * info.velocity.x;
    let to = index;
    if (along > width * COMMIT_SHARE || speed > COMMIT_VELOCITY) to = index + 1;
    else if (along < -width * COMMIT_SHARE || speed < -COMMIT_VELOCITY) to = index - 1;
    const clamped = Math.max(0, Math.min(last, to));
    setIndex(clamped);
    settle(clamped, info.velocity.x);
  };

  const minX = rtl ? 0 : -last * width;
  const maxX = rtl ? last * width : 0;

  return (
    <motion.div
      className="onboarding"
      role="dialog"
      aria-modal="true"
      aria-label={t.label}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
    >
      <motion.div
        className="onboarding__panel glass"
        initial={calm ? false : { opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', duration: 0.5, bounce: 0 }}
      >
        <header className="onboarding__head">
          <span className="onboarding__count mono" aria-live="polite">
            {t.step.replace('{n}', String(index + 1)).replace('{total}', String(SLIDES.length))}
          </span>
          <button className="btn btn-ghost btn-sm onboarding__skip" onClick={finish}>
            {t.skip}
          </button>
        </header>

        <div className="onboarding__viewport" ref={viewport}>
          <motion.div
            className="onboarding__track"
            style={{ x }}
            drag={width ? 'x' : false}
            dragConstraints={{ left: minX, right: maxX }}
            dragElastic={0.18}
            dragMomentum={false}
            onDragEnd={onDragEnd}
          >
            {SLIDES.map((key, i) => (
              <Slide key={key} slide={key} active={i === index} calm={calm}>
                {key === 'level' && (
                  <div className="onboarding__goal">
                    <span className="onboarding__goal-label">{t.goal}</span>
                    <div className="onboarding__goal-options" role="radiogroup" aria-label={t.goal}>
                      {GOALS.map((g) => (
                        <button
                          key={g}
                          role="radio"
                          aria-checked={goal === g}
                          className={`onboarding__goal-option ${goal === g ? 'is-on' : ''}`}
                          onClick={() => setGoal(g)}
                          tabIndex={i === index ? 0 : -1}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                    <span className="faint">{t.goalHint}</span>
                  </div>
                )}
              </Slide>
            ))}
          </motion.div>
        </div>

        <footer className="onboarding__foot">
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            aria-label={t.back}
          >
            {rtl ? <ArrowRight size={18} /> : <ArrowLeft size={18} />}
          </button>
          <div className="onboarding__dots">
            {SLIDES.map((key, i) => (
              <button
                key={key}
                className={`onboarding__dot ${i === index ? 'is-on' : ''}`}
                onClick={() => go(i)}
                aria-label={t.step.replace('{n}', String(i + 1)).replace('{total}', String(SLIDES.length))}
                aria-current={i === index ? 'step' : undefined}
              />
            ))}
          </div>
          {index < last ? (
            <button ref={nextButton} className="btn btn-primary onboarding__next" onClick={() => go(index + 1)}>
              {t.next}
              {rtl ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
            </button>
          ) : (
            <button className="btn btn-primary onboarding__next" onClick={finish} autoFocus>
              {t.start}
            </button>
          )}
        </footer>
      </motion.div>
    </motion.div>
  );
}

function Slide({
  slide,
  active,
  calm,
  children,
}: {
  slide: SlideKey;
  active: boolean;
  calm: boolean;
  children?: React.ReactNode;
}) {
  const { dict } = useTranslation();
  const copy = dict.onboarding[slide];
  const section = useRef<HTMLElement>(null);

  // Off-screen slides stay out of the tab order and away from screen readers.
  // Set on the element because React 18 does not pass `inert` through.
  useEffect(() => {
    if (section.current) section.current.inert = !active;
  }, [active]);

  // Lead, then support a beat behind. A first-run moment can take its time:
  // it is seen once, and the motion is part of what it says.
  const lead: Variants = calm
    ? { out: { opacity: 0 }, in: { opacity: 1, transition: { duration: 0.2 } } }
    : {
        out: { opacity: 0, scale: 0.9, y: 18, transition: { duration: 0 } },
        in: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', duration: 0.6, bounce: 0.2 } },
      };
  const support = (delay: number, rise: number): Variants =>
    calm
      ? { out: { opacity: 0 }, in: { opacity: 1, transition: { duration: 0.2 } } }
      : {
          out: { opacity: 0, y: rise, transition: { duration: 0 } },
          in: { opacity: 1, y: 0, transition: { duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] } },
        };

  return (
    <section
      ref={section}
      className={`onboarding__slide onboarding__slide--${slide} ${active ? 'is-active' : ''}`}
      aria-hidden={!active}
    >
      <motion.div className="onboarding__art" variants={lead} initial="out" animate={active ? 'in' : 'out'}>
        <Art slide={slide} active={active} calm={calm} />
      </motion.div>
      <motion.h2 className="onboarding__title" variants={support(0.1, 12)} initial="out" animate={active ? 'in' : 'out'}>
        {copy.title}
      </motion.h2>
      <motion.p className="onboarding__body" variants={support(0.18, 8)} initial="out" animate={active ? 'in' : 'out'}>
        {copy.body}
      </motion.p>
      {children && (
        <motion.div variants={support(0.26, 6)} initial="out" animate={active ? 'in' : 'out'}>
          {children}
        </motion.div>
      )}
    </section>
  );
}

// ── The pictures ────────────────────────────────────────────────────────────
//
// Small looping illustrations, drawn in SVG and CSS. Each runs only while its
// slide is showing (the loops are keyed off .is-active), so the four slides
// you are not looking at cost nothing.

function Art({ slide, active, calm }: { slide: SlideKey; active: boolean; calm: boolean }) {
  switch (slide) {
    case 'welcome':
      return <OrbitArt />;
    case 'voice':
      return <VoiceArt active={active} calm={calm} />;
    case 'cards':
      return <CardsArt />;
    case 'focus':
      return <FocusArt />;
    case 'level':
      return <LevelArt />;
  }
}

function OrbitArt() {
  return (
    <div className="art-orbit" aria-hidden>
      <div className="art-orbit__core" />
      {[0, 1, 2].map((ring) => (
        <div key={ring} className={`art-orbit__ring art-orbit__ring--${ring}`}>
          <div className="art-orbit__spin">
            <span className="art-orbit__planet" />
          </div>
        </div>
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          className="art-orbit__star"
          style={{
            left: `${(i * 37) % 100}%`,
            top: `${(i * 61) % 100}%`,
            animationDelay: `${(i % 5) * 0.4}s`,
          }}
        />
      ))}
    </div>
  );
}

function VoiceArt({ active, calm }: { active: boolean; calm: boolean }) {
  const { dict } = useTranslation();
  const text = dict.onboarding.voice.example;
  const [shown, setShown] = useState(calm ? text.length : 0);

  // Typed out a letter at a time, then the parsed reminder appears beneath —
  // the before and after of what voice input does.
  useEffect(() => {
    if (!active) {
      setShown(calm ? text.length : 0);
      return;
    }
    if (calm) {
      setShown(text.length);
      return;
    }
    let i = 0;
    let timer = 0;
    const tick = () => {
      i++;
      setShown(i);
      if (i < text.length) timer = window.setTimeout(tick, 45);
      else
        timer = window.setTimeout(() => {
          i = 0;
          setShown(0);
          timer = window.setTimeout(tick, 600);
        }, 3200);
    };
    timer = window.setTimeout(tick, 500);
    return () => window.clearTimeout(timer);
  }, [active, calm, text]);

  const done = shown >= text.length;
  return (
    <div className="art-voice" aria-hidden>
      <div className="art-voice__mic">
        <span className="art-voice__pulse" />
        <span className="art-voice__pulse art-voice__pulse--late" />
        <Mic size={26} />
      </div>
      <div className="art-voice__bubble">
        {text.slice(0, shown)}
        <span className={`art-voice__caret ${done ? 'is-done' : ''}`} />
      </div>
      <div className={`art-voice__parsed ${done ? 'is-shown' : ''}`}>
        <CalendarDays size={14} />
        {dict.onboarding.voice.parsed}
        <Bell size={14} />
      </div>
    </div>
  );
}

function CardsArt() {
  const { dict } = useTranslation();
  return (
    <div className="art-cards" aria-hidden>
      <div className="art-cards__card art-cards__card--3" />
      <div className="art-cards__card art-cards__card--2" />
      <div className="art-cards__card art-cards__card--1">
        <span className="art-cards__icon">🦷</span>
        <span className="art-cards__line" />
        <span className="art-cards__line art-cards__line--short" />
        <span className="art-cards__stamp">{dict.onboarding.cards.stamp}</span>
      </div>
      <span className="art-cards__hand" />
    </div>
  );
}

function FocusArt() {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="art-focus" aria-hidden>
      <svg viewBox="0 0 140 140" width="140" height="140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--stroke)" strokeWidth="7" />
        <circle
          className="art-focus__arc"
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke="url(#art-focus-g)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          style={{ ['--c' as string]: c }}
          transform="rotate(-90 70 70)"
        />
        <defs>
          <linearGradient id="art-focus-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-2)" />
          </linearGradient>
          <linearGradient id="art-crystal-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e6fbff" />
            <stop offset="100%" stopColor="#5cc8ff" />
          </linearGradient>
        </defs>
        <g className="art-focus__crystals">
          <polygon className="art-focus__shard art-focus__shard--main" points="70,40 80,58 78,96 62,96 60,58" fill="url(#art-crystal-g)" />
          <polygon className="art-focus__shard art-focus__shard--l" points="52,68 58,76 58,96 47,96 46,76" fill="url(#art-crystal-g)" opacity="0.85" />
          <polygon className="art-focus__shard art-focus__shard--r" points="90,72 95,80 94,96 84,96 84,80" fill="url(#art-crystal-g)" opacity="0.85" />
        </g>
      </svg>
    </div>
  );
}

function LevelArt() {
  return (
    <div className="art-level" aria-hidden>
      <div className="art-level__tiers">
        <TierGlyph tier="spark" size={46} />
        <TierGlyph tier="comet" size={58} />
        <TierGlyph tier="nova" size={72} />
      </div>
      <div className="art-level__bar">
        <span className="art-level__fill" />
      </div>
      <span className="art-level__xp mono">+25 XP</span>
    </div>
  );
}

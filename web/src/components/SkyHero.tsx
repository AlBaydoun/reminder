import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useMemo, type ReactNode } from 'react';
import { useNow } from '../lib/clock';
import { mix, moonPath, skyAt, starField } from '../lib/sky';
import { useCalm } from '../lib/useCalm';
import { useTranslation } from '../store/ui';

/**
 * The top of Today: a small sky that keeps the time.
 *
 * The sun rises on the left at six, stands overhead at noon and sets on the
 * right at eighteen; then the stars come out and the moon crosses in the
 * phase it is really in tonight. It moves slowly enough to be scenery — a
 * glance tells you what part of the day it is — and with a mouse the layers
 * shift a little against each other, the hills more than the stars.
 */
export function SkyHero({ children }: { children: ReactNode }) {
  const now = useNow(60_000);
  const sky = useMemo(() => skyAt(new Date(now)), [now]);
  const stars = useMemo(() => starField(), []);
  const calm = useCalm();
  const { dir } = useTranslation();

  // Parallax: springs, because the pointer is steering scenery, not dragging it.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 70, damping: 18 });
  const sy = useSpring(py, { stiffness: 70, damping: 18 });
  const farX = useTransform(sx, (v) => v * -5);
  const farY = useTransform(sy, (v) => v * -3);
  const midX = useTransform(sx, (v) => v * -11);
  const nearX = useTransform(sx, (v) => v * -20);
  const nearY = useTransform(sy, (v) => v * -4);

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (calm || event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    px.set((event.clientX - box.left) / box.width - 0.5);
    py.set((event.clientY - box.top) / box.height - 0.5);
  };
  const onPointerLeave = () => {
    px.set(0);
    py.set(0);
  };

  const { night } = sky;
  const sunShown = Math.max(0, Math.min(1, (sky.sun.alt + 0.12) / 0.12));
  const moonShown = Math.max(0, Math.min(1, (sky.moon.alt + 0.12) / 0.12)) * Math.max(0.35, night);
  const cloud = mix(mix('#ffffff', sky.colors.low, 0.35), '#2a3160', night);
  // Hills are silhouettes: the horizon's own colour, pushed toward night.
  const hillFar = mix(sky.colors.low, '#1c1648', 0.5 + night * 0.25);
  const hillNear = mix(sky.colors.low, '#0f0a2a', 0.72 + night * 0.18);
  // The sun and moon keep to the side of the scene the words are not on, so
  // a morning sun is never hidden behind "Good morning".
  const from = dir === 'rtl' ? 6 : 38;
  const place = (x: number, alt: number) => ({ left: `${from + 56 * x}%`, bottom: `${16 + Math.max(-0.15, alt) * 60}%` });

  return (
    <div
      className={`sky ${calm ? 'is-calm' : ''}`}
      data-phase={sky.phase}
      style={{ background: `linear-gradient(180deg, ${sky.colors.top} 0%, ${sky.colors.mid} 58%, ${sky.colors.low} 100%)` }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div className="sky__scene" aria-hidden>
        <motion.div className="sky__layer" style={{ x: farX, y: farY }}>
          <div className="sky__stars" style={{ opacity: night }}>
            {stars.map((star, i) => (
              <span
                key={i}
                className={`sky__star ${i % 3 === 0 ? 'is-twinkling' : ''}`}
                style={{
                  left: `${star.x * 100}%`,
                  top: `${star.y * 100}%`,
                  width: star.size,
                  height: star.size,
                  animationDelay: `${star.delay}s`,
                }}
              />
            ))}
            {night > 0.8 && !calm && <span className="sky__meteor" />}
          </div>

          <div
            className="sky__sun"
            data-up={sky.sun.alt > 0 || undefined}
            style={{ ...place(sky.sun.x, sky.sun.alt), opacity: sunShown, ['--sun' as string]: sky.sun.color }}
          />

          <div className="sky__moon" data-up={sky.moon.alt > 0 || undefined} style={{ ...place(sky.moon.x, sky.moon.alt), opacity: moonShown }}>
            <svg viewBox="-12 -12 24 24" width="34" height="34">
              <circle r="10" fill="rgba(210, 215, 255, 0.14)" />
              <path d={moonPath(sky.moon.phase, 10)} fill="#f4f1e4" />
            </svg>
          </div>
        </motion.div>

        <motion.div className="sky__layer sky__clouds" style={{ x: midX, opacity: 0.85 - night * 0.62, color: cloud }}>
          {[
            { top: '14%', scale: 1, duration: 150, delay: -40 },
            { top: '34%', scale: 0.7, duration: 210, delay: -150 },
            { top: '6%', scale: 0.55, duration: 260, delay: -90 },
          ].map((c, i) => (
            <div key={i} className="sky__cloud-track" style={{ animationDuration: `${c.duration}s`, animationDelay: `${c.delay}s` }}>
              <svg className="sky__cloud" viewBox="0 0 96 44" style={{ top: c.top, width: 130 * c.scale }}>
                <g fill="currentColor">
                  <ellipse cx="30" cy="28" rx="22" ry="12" />
                  <ellipse cx="50" cy="19" rx="19" ry="15" />
                  <ellipse cx="68" cy="28" rx="20" ry="11" />
                  <rect x="22" y="26" width="54" height="13" rx="6.5" />
                </g>
              </svg>
            </div>
          ))}
        </motion.div>

        <motion.svg className="sky__hills" viewBox="0 0 800 100" preserveAspectRatio="none" style={{ x: nearX, y: nearY }}>
          <path d="M-40 62 C 120 30, 220 78, 340 52 S 560 20, 680 50 S 800 60, 840 44 V100 H-40 Z" fill={hillFar} />
          <path d="M-40 84 C 100 60, 200 92, 320 74 S 520 56, 640 80 S 780 70, 840 76 V100 H-40 Z" fill={hillNear} />
        </motion.svg>
      </div>

      <div className="sky__scrim" aria-hidden />
      <div className="sky__content">{children}</div>
    </div>
  );
}

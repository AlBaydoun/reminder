/**
 * The sky over Today.
 *
 * A small model of a day: where the sun and moon are, what colour the sky
 * is, how dark it has got, and what phase the moon is really in tonight. It
 * is drawn from the clock alone — no location is asked for — so sunrise is
 * always six and sunset always eighteen; the point is that the app looks
 * like morning in the morning, not an almanac.
 */

export type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk';

export interface SkyState {
  /** Hours since local midnight, with fractions. */
  hour: number;
  phase: SkyPhase;
  /** 0 in full daylight, 1 in full night. */
  night: number;
  /** Sky gradient, zenith to horizon. */
  colors: { top: string; mid: string; low: string };
  /** Positions are fractions of the scene: x across, alt above the horizon (negative is below). */
  sun: { x: number; alt: number; color: string };
  moon: { x: number; alt: number; phase: number; waxing: boolean; lit: number };
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = ([r, g, b]: RGB) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function mix(a: string, b: string, t: number): string {
  const [x, y] = [hex(a), hex(b)];
  return toHex([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]);
}

/** The sky at set hours; everything between is blended. */
const KEYS: Array<[hour: number, top: string, mid: string, low: string]> = [
  [0, '#060818', '#0d1233', '#1a1f4d'],
  [4.5, '#060818', '#0d1233', '#1a1f4d'],
  [5.5, '#1b2150', '#5a3f7a', '#ff9a76'],
  [6.5, '#3f6fb5', '#f3a6a0', '#ffd08a'],
  [8.5, '#3d8fe0', '#7fc0f5', '#cfeaff'],
  [13, '#2f80e0', '#6db7f5', '#c5e6ff'],
  [16.5, '#3a86dc', '#86bff0', '#ffe2b8'],
  [18, '#3b4a9a', '#e8778a', '#ffb45e'],
  [19, '#1a1c52', '#6a3f86', '#e0736e'],
  [20.5, '#060818', '#0d1233', '#1a1f4d'],
  [24, '#060818', '#0d1233', '#1a1f4d'],
];

const SYNODIC_DAYS = 29.530588853;
/** A new moon to count from: 6 January 2000, 18:14 UTC. */
const NEW_MOON_EPOCH = Date.UTC(2000, 0, 6, 18, 14);

/** 0 at new moon, 0.5 at full, back to 1 at the next new moon. Good to about half a day. */
export function moonPhase(at: Date): number {
  const days = (at.getTime() - NEW_MOON_EPOCH) / 86_400_000;
  const phase = (days / SYNODIC_DAYS) % 1;
  return phase < 0 ? phase + 1 : phase;
}

export function skyAt(at: Date): SkyState {
  const hour = at.getHours() + at.getMinutes() / 60 + at.getSeconds() / 3600;

  let i = 0;
  while (i < KEYS.length - 2 && hour >= KEYS[i + 1][0]) i++;
  const [h0, t0, m0, l0] = KEYS[i];
  const [h1, t1, m1, l1] = KEYS[i + 1];
  const t = Math.max(0, Math.min(1, (hour - h0) / (h1 - h0)));

  // The sun is up from six to eighteen and highest at noon; the moon keeps
  // the opposite hours. Both cross the scene left to right.
  const sunAlt = Math.sin((Math.PI * (hour - 6)) / 12);
  const moonHours = (hour - 18 + 24) % 24;
  const moonAlt = Math.sin((Math.PI * moonHours) / 12);
  const night = Math.max(0, Math.min(1, (0.1 - sunAlt) / 0.35));

  const phase: SkyPhase = hour < 5 || hour >= 20 ? 'night' : hour < 7.5 ? 'dawn' : hour < 17 ? 'day' : 'dusk';
  const moon = moonPhase(at);

  return {
    hour,
    phase,
    night,
    colors: { top: mix(t0, t1, t), mid: mix(m0, m1, t), low: mix(l0, l1, t) },
    sun: {
      x: (hour - 6) / 12,
      alt: sunAlt,
      // White overhead, amber at the horizon.
      color: mix('#ffb45e', '#fff6d8', Math.max(0, Math.min(1, sunAlt * 1.6))),
    },
    moon: {
      x: moonHours / 12,
      alt: moonAlt,
      phase: moon,
      waxing: moon < 0.5,
      lit: (1 - Math.cos(2 * Math.PI * moon)) / 2,
    },
  };
}

/**
 * The lit part of the moon as an SVG path, for a disc of radius `r` centred
 * on the origin. The outer edge is half the disc; the inner edge is the
 * terminator, an ellipse that flattens to a line at the quarters. Drawn as
 * seen from the northern hemisphere: waxing is lit on the right.
 */
export function moonPath(phase: number, r: number): string {
  const k = Math.cos(2 * Math.PI * phase); // 1 at new, 0 at the quarters, -1 at full
  const rx = Math.abs(k) * r;
  const waxing = phase < 0.5;
  const limb = waxing ? 1 : 0; // the lit half: right when waxing, left when waning
  // The terminator returns bottom to top, bowing toward the lit limb for a
  // crescent and away from it once the moon is gibbous.
  const crescent = k > 0;
  const back = waxing ? (crescent ? 0 : 1) : crescent ? 1 : 0;
  return `M0 ${-r} A${r} ${r} 0 0 ${limb} 0 ${r} A${rx.toFixed(3)} ${r} 0 0 ${back} 0 ${-r} Z`;
}

/** A fixed scatter of stars: x and y as fractions, a size and a twinkle offset. */
export function starField(count = 46, seed = 20260101): Array<{ x: number; y: number; size: number; delay: number }> {
  let s = seed;
  const next = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  return Array.from({ length: count }, () => ({
    x: next(),
    // More stars higher up, thinning toward the horizon.
    y: Math.pow(next(), 1.5) * 0.72,
    size: next() < 0.15 ? 2.4 : next() < 0.5 ? 1.6 : 1.1,
    delay: next() * 5,
  }));
}

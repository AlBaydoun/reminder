import type { HistoryEvent } from './types';

/**
 * Where each focus session's crystal grows.
 *
 * Every session becomes one crystal, so the garden is a record you can look
 * at: how much you have focused, and how often you gave up. Abandoned sessions
 * are planted too, as small grey shards — leaving them out would make the
 * garden flattering rather than true, and the honesty is the point.
 *
 * The layout is the sunflower pattern: each crystal is placed at the golden
 * angle from the last, at a radius growing with the square root of its index.
 * That packs any number of them evenly with no grid and no collisions, and it
 * is stable — adding a session never moves the ones already planted.
 */

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export interface Planted {
  id: string;
  /** Position on the garden floor. */
  x: number;
  z: number;
  /** How tall it grew: longer sessions grow bigger crystals. */
  height: number;
  /** A rotation, so a field of crystals is not a parade ground. */
  turn: number;
  lean: number;
  finished: boolean;
  minutes: number;
  title: string;
  icon: string;
  at: string;
  /** 0..1, newer is brighter. */
  freshness: number;
  hue: number;
}

/** A small deterministic hash, so the same session always gets the same crystal. */
function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function plantGarden(events: HistoryEvent[], now = Date.now()): Planted[] {
  const sessions = events
    .filter((e) => e.kind === 'focus' && Number.isFinite(Date.parse(e.at)))
    .sort((a, b) => a.at.localeCompare(b.at));

  const oldest = sessions.length ? Date.parse(sessions[0].at) : now;
  const span = Math.max(1, now - oldest);

  return sessions.map((session, index) => {
    const seed = seedOf(`${session.at}|${session.itemId ?? ''}|${index}`);
    const radius = 0.9 * Math.sqrt(index + 0.5);
    const angle = index * GOLDEN_ANGLE;
    const minutes = Math.max(0, session.minutes ?? 0);
    const finished = Boolean(session.finished);

    // Height follows time spent, with diminishing returns so a three-hour
    // session is impressive without dwarfing everything else into nothing.
    const height = finished ? 0.55 + Math.min(2.4, Math.sqrt(minutes / 25) * 0.9) : 0.28 + Math.min(0.3, minutes / 200);

    return {
      id: `${session.at}-${index}`,
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      height,
      turn: seed * Math.PI * 2,
      lean: (seed - 0.5) * 0.35,
      finished,
      minutes,
      title: session.title,
      icon: session.icon,
      at: session.at,
      freshness: Math.max(0.15, (Date.parse(session.at) - oldest) / span),
      // Hue drifts with the hour the session started — mornings cool, evenings warm —
      // so the garden quietly shows when you tend to focus.
      hue: 190 + ((new Date(session.at).getHours() / 24) * 140) % 140,
    };
  });
}

/** How far the furthest crystal is from the centre, for framing the camera. */
export const gardenRadius = (planted: Planted[]) =>
  planted.reduce((max, p) => Math.max(max, Math.hypot(p.x, p.z) + p.height * 0.4), 2);

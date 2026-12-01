import { animate } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useCalm } from '../../lib/useCalm';

/**
 * A number that counts up to its value when it appears.
 *
 * It writes straight into the text node rather than through React state, so a
 * second of counting is a second of cheap text updates, not sixty renders.
 * The final value is in the markup from the first paint, so screen readers
 * and anyone who has asked for calm motion get the real number at once.
 */
export function CountUp({
  value,
  duration = 1.1,
  delay = 0,
  format = (n: number) => Math.round(n).toLocaleString(),
  play = true,
  className,
}: {
  value: number;
  duration?: number;
  delay?: number;
  format?: (n: number) => string;
  play?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const calm = useCalm();
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (calm || !play || value === 0) {
      el.textContent = formatRef.current(value);
      return;
    }
    el.textContent = formatRef.current(0);
    const controls = animate(0, value, {
      duration,
      delay,
      // Fast at first and settling at the end, like an odometer coming to rest.
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (n) => {
        el.textContent = formatRef.current(n);
      },
    });
    return () => controls.stop();
  }, [value, duration, delay, calm, play]);

  return (
    <span ref={ref} className={className} aria-label={format(value)}>
      {format(value)}
    </span>
  );
}

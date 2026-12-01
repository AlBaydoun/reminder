import { useReducedMotion } from 'framer-motion';
import { useUi } from '../store/ui';

/**
 * Whether to keep motion to a minimum: the system asks for reduced motion, or
 * the person chose "Calm" in Settings. Movement goes; fades stay.
 */
export function useCalm(): boolean {
  const reduced = useReducedMotion();
  const motion = useUi((s) => s.motion);
  return Boolean(reduced) || motion === 'calm';
}

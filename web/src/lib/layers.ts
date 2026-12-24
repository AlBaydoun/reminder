import { useEffect, useRef } from 'react';

/**
 * What is open on top of what.
 *
 * Escape on a keyboard and Back on an Android phone mean the same thing:
 * close the thing in front. With each dialog listening for itself, one press
 * closed all of them — an icon picker and the task behind it together. So
 * there is one stack and one listener, and only the top layer hears it.
 */
interface Layer {
  close(): void;
  /** False for a layer that Back should leave alone, such as a running focus session. */
  back: boolean;
}

const stack: Layer[] = [];

/** Close the front layer. Returns whether there was one that Back may close. */
export function closeTopLayer(): boolean {
  const top = stack[stack.length - 1];
  if (!top?.back) return false;
  top.close();
  return true;
}

export const hasOpenLayer = () => stack.length > 0;

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.defaultPrevented) stack[stack.length - 1]?.close();
  });
}

export function useLayer(active: boolean, close: () => void, options: { back?: boolean } = {}) {
  const latest = useRef(close);
  latest.current = close;
  const back = options.back ?? true;

  useEffect(() => {
    if (!active) return;
    const layer: Layer = { close: () => latest.current(), back };
    stack.push(layer);
    return () => {
      stack.splice(stack.indexOf(layer), 1);
    };
  }, [active, back]);
}

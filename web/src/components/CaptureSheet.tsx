import { useEffect, useState } from 'react';
import { hasOpenLayer } from '../lib/layers';
import { useTranslation, useUi } from '../store/ui';
import { QuickAdd } from './QuickAdd';
import { Modal } from './ui';

/** Text handed over by a link or by another app's Share menu. */
function takeSharedText(): string | null {
  const url = new URL(window.location.href);
  const keys = ['add', 'add_text', 'add_url'].filter((key) => url.searchParams.has(key));
  if (keys.length === 0) return null;
  const text = keys.map((key) => url.searchParams.get(key)!.trim()).filter(Boolean).join(' ');
  for (const key of keys) url.searchParams.delete(key);
  window.history.replaceState(window.history.state, '', url);
  return text;
}

/**
 * Add something from wherever you are.
 *
 * Opened by the + in the phone's tab bar, by N on a keyboard, and by `?add` in
 * the address, which is how the installed app's shortcut and share target
 * arrive. It stays open after adding, because things tend to come in threes.
 */
export function CaptureSheet() {
  const { dict } = useTranslation();
  const open = useUi((s) => s.captureOpen);
  const setOpen = useUi((s) => s.setCapture);
  const [initial, setInitial] = useState('');

  useEffect(() => {
    const shared = takeSharedText();
    if (shared === null) return;
    setInitial(shared);
    setOpen(true);
  }, [setOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'KeyN' || event.metaKey || event.ctrlKey || event.altKey || hasOpenLayer()) return;
      if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
      event.preventDefault();
      setOpen(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [setOpen]);

  return (
    <Modal
      open={open}
      onClose={() => {
        setOpen(false);
        setInitial('');
      }}
      title={dict.item.newItem}
      place="top"
    >
      <QuickAdd key={initial} autoFocus initialText={initial} />
      <p className="capture__hint faint">{dict.item.captureHint}</p>
    </Modal>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ICON_GROUPS, iconsIn, recentIcons, rememberIcon, searchIcons, type IconGroup } from '../lib/icons';
import { useCalm } from '../lib/useCalm';
import { useTranslation } from '../store/ui';

/**
 * Choosing a task's icon: a search that understands all three languages,
 * groups to browse, and the last few used. Picking one closes the picker and
 * the new icon pops into place — the one moment here that moves, because it
 * is the answer to the tap.
 */
export function IconPicker({
  value,
  onPick,
  onClose,
}: {
  value: string;
  onPick(emoji: string): void;
  onClose(): void;
}) {
  const { dict } = useTranslation();
  const t = dict.icons;
  const calm = useCalm();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<IconGroup>('popular');
  const recents = useMemo(() => recentIcons(), []);
  const found = query.trim() ? searchIcons(query) : null;
  const shown = found ?? iconsIn(group);

  const pick = (emoji: string) => {
    if (emoji) rememberIcon(emoji);
    onPick(emoji);
    onClose();
  };

  return (
    <motion.div
      className="icon-picker glass"
      role="dialog"
      aria-label={t.choose}
      initial={calm ? false : { opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="icon-picker__search">
        <Search size={15} />
        <input
          className="input"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.search}
          aria-label={t.search}
        />
        <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label={dict.common.close}>
          <X size={16} />
        </button>
      </div>

      {!found && (
        <div className="icon-picker__groups" role="tablist" aria-label={t.label}>
          {ICON_GROUPS.map((g) => (
            <button
              key={g}
              role="tab"
              aria-selected={group === g}
              className={`chip chip--tiny icon-picker__group ${group === g ? 'is-on' : ''}`}
              onClick={() => setGroup(g)}
            >
              {iconsIn(g)[0]} {t.groups[g]}
            </button>
          ))}
        </div>
      )}

      {!found && recents.length > 0 && group === 'popular' && (
        <>
          <span className="icon-picker__label">{t.recent}</span>
          <div className="icon-picker__grid">
            {recents.map((emoji) => (
              <IconButton key={`r${emoji}`} emoji={emoji} selected={emoji === value} onPick={pick} />
            ))}
          </div>
        </>
      )}

      {found && found.length === 0 ? (
        <p className="faint icon-picker__none">{t.noMatch}</p>
      ) : (
        <div className="icon-picker__grid" role="listbox" aria-label={found ? t.search : t.groups[group]}>
          {shown.map((emoji) => (
            <IconButton key={emoji} emoji={emoji} selected={emoji === value} onPick={pick} />
          ))}
        </div>
      )}

      {value && (
        <button className="btn btn-ghost btn-sm icon-picker__clear" onClick={() => pick('')}>
          {t.none}
        </button>
      )}
    </motion.div>
  );
}

function IconButton({ emoji, selected, onPick }: { emoji: string; selected: boolean; onPick(e: string): void }) {
  return (
    <button
      className={`icon-picker__icon ${selected ? 'is-on' : ''}`}
      role="option"
      aria-selected={selected}
      aria-label={emoji}
      onClick={() => onPick(emoji)}
    >
      {emoji}
    </button>
  );
}

/** The current icon, as a button; a changed icon pops in. */
export function IconWell({ icon, fallback, onClick, label }: { icon: string; fallback: string; onClick(): void; label: string }) {
  const calm = useCalm();
  return (
    <button className="icon-well" onClick={onClick} aria-label={label} title={label}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={icon || 'none'}
          className="icon-well__glyph"
          initial={calm ? { opacity: 0 } : { scale: 0.4, opacity: 0, rotate: -20 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.1 } }}
          transition={calm ? { duration: 0.15 } : { type: 'spring', stiffness: 520, damping: 18 }}
        >
          {icon || fallback}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
